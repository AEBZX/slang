#include "../main.h"
#include <bit>
#include <string_view>

std::uint32_t be32(const char* p)
{
    const auto* u = reinterpret_cast<const unsigned char*>(p);
    return static_cast<std::uint32_t>(u[0]) << 24 |
        static_cast<std::uint32_t>(u[1]) << 16 |
        static_cast<std::uint32_t>(u[2]) << 8 |
        static_cast<std::uint32_t>(u[3]);
}
runtime::instruction_task to_ins(int id,int param1,int param2,int param3)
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
std::unordered_map<uint32_t,std::vector<runtime::instruction_task>> sbin::decode(std::string src){
}