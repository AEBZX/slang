#include "../main.h"
#include <stdexcept>
#include <string_view>

namespace
{
    std::uint32_t be32(const char* p)
    {
        const auto* u = reinterpret_cast<const unsigned char*>(p);
        return static_cast<std::uint32_t>(u[0]) << 24 |
            static_cast<std::uint32_t>(u[1]) << 16 |
            static_cast<std::uint32_t>(u[2]) << 8 |
            static_cast<std::uint32_t>(u[3]);
    }
    std::uint64_t be64(const char* p)
    {
        return static_cast<std::uint64_t>(be32(p)) << 32 | be32(p + 4);
    }
    [[noreturn]] void fail(const std::string& why)
    {
        throw std::invalid_argument("非法字节码:" + why);
    }
    runtime::instruction_task to_ins(std::uint32_t id, int param1, int param2, int param3)
    {
        runtime::instruction_task ret;
        ret.cond=instruction::cond_table[id];
        ret.ins=instruction::run_table[id];
        ret.lock=instruction::lock_table[id];
        ret.free=instruction::free_table[id];
        ret.param1=param1;
        ret.param2=param2;
        ret.param3=param3;
        return ret;
    }
}

std::unordered_map<uint32_t,std::vector<runtime::instruction_task>> sbin::decode(std::string src,uint32_t* max_id)
{
    std::string_view buf(src);
    std::size_t p = 0;
    auto take = [&](std::string_view tag)
    {
        if (buf.size() - p < tag.size() || buf.compare(p, tag.size(), tag) != 0)
            fail("缺少" + std::string(tag));
        p += tag.size();
    };
    auto u32 = [&]()
    {
        if (buf.size() - p < 4)
            fail("数据被截断");
        const auto ret = be32(buf.data() + p);
        p += 4;
        return ret;
    };
    take("SLANG");
    take("bzx-ins1");
    if (buf.size() - p < 8)
        fail("缺少 id 空间长度");
    const auto id_max = be64(buf.data() + p);
    p += 8;
    if (max_id!=nullptr)*max_id=static_cast<uint32_t>(id_max);
    take("CODE_START");
    std::unordered_map<uint32_t,std::vector<runtime::instruction_task>> code;
    while (true)
    {
        if (p >= buf.size())
            fail("缺少 CODE_END");
        if (buf.compare(p, 8, "CODE_END") == 0)
        {
            p += 8;
            break;
        }
        take("BLOCK_START");
        const auto id = u32();
        if (id >= id_max)
            fail("块号越界");
        if (!code.try_emplace(id).second)
            fail("块号重复");
        auto& list = code[id];
        while (true)
        {
            if (p >= buf.size())
                fail("缺少 BLOCK_END");
            if (buf.compare(p, 9, "BLOCK_END") == 0)
            {
                p += 9;
                break;
            }
            if (buf.size() - p < 16)
                fail("指令被截断");
            const auto opcode = u32();
            const int param1 = static_cast<int>(u32());
            const int param2 = static_cast<int>(u32());
            const int param3 = static_cast<int>(u32());
            if (!instruction::run_table.contains(opcode))
                fail("未知操作码 " + std::to_string(opcode));
            list.push_back(to_ins(opcode, param1, param2, param3));
        }
    }
    if (p != buf.size())
        fail("CODE_END 后还有数据");
    return code;
}
