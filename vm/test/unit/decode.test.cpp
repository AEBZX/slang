#include <catch2/catch_test_macros.hpp>
#include "../../lib/ins/instruction.h"

namespace
{
    void put32(std::string& out,std::uint32_t value)
    {
        out.push_back(static_cast<char>(value >> 24));
        out.push_back(static_cast<char>(value >> 16 & 0xFF));
        out.push_back(static_cast<char>(value >> 8 & 0xFF));
        out.push_back(static_cast<char>(value & 0xFF));
    }
    void put64(std::string& out,std::uint64_t value)
    {
        put32(out,static_cast<std::uint32_t>(value >> 32));
        put32(out,static_cast<std::uint32_t>(value));
    }
    void ins(std::string& out,std::uint32_t opcode,int param1,int param2,int param3)
    {
        put32(out,opcode);
        put32(out,static_cast<std::uint32_t>(param1));
        put32(out,static_cast<std::uint32_t>(param2));
        put32(out,static_cast<std::uint32_t>(param3));
    }
    std::string head(std::uint64_t id_max)
    {
        std::string ret;
        ret += "SLANG";
        ret += "bzx-ins1";
        put64(ret,id_max);
        ret += "CODE_START";
        return ret;
    }
    void block_start(std::string& out,std::uint32_t id)
    {
        out += "BLOCK_START";
        put32(out,id);
    }
    void block_end(std::string& out)
    {
        out += "BLOCK_END";
    }
}

TEST_CASE("decode: 空程序","[decode]")
{
    instruction::init();
    const auto code=sbin::decode(head(8) + "CODE_END");
    REQUIRE(code.empty());
}

TEST_CASE("decode: 块与指令","[decode]")
{
    instruction::init();
    std::string bin=head(16);
    block_start(bin,0);
    ins(bin,0,1,2,3);
    block_end(bin);
    block_start(bin,1);
    block_end(bin);
    block_start(bin,2);
    ins(bin,64,4,5,6);
    ins(bin,72,7,8,9);
    block_end(bin);
    bin += "CODE_END";
    const auto code=sbin::decode(bin);
    REQUIRE(code.size()==3);
    REQUIRE(code.at(0).size()==1);
    REQUIRE(code.at(0)[0].param1==1);
    REQUIRE(code.at(0)[0].param2==2);
    REQUIRE(code.at(0)[0].param3==3);
    REQUIRE(static_cast<bool>(code.at(0)[0].ins));
    REQUIRE(static_cast<bool>(code.at(0)[0].cond));
    REQUIRE(static_cast<bool>(code.at(0)[0].lock));
    REQUIRE(static_cast<bool>(code.at(0)[0].free));
    REQUIRE(code.at(1).empty());
    REQUIRE(code.at(2).size()==2);
    REQUIRE(code.at(2)[1].param2==8);
}

TEST_CASE("decode: 参数按有符号保留","[decode]")
{
    instruction::init();
    std::string bin=head(8);
    block_start(bin,0);
    ins(bin,0,-1,-2,-3);
    block_end(bin);
    bin += "CODE_END";
    const auto code=sbin::decode(bin);
    REQUIRE(code.at(0)[0].param1==-1);
    REQUIRE(code.at(0)[0].param2==-2);
    REQUIRE(code.at(0)[0].param3==-3);
}

TEST_CASE("decode: 头部错误","[decode]")
{
    instruction::init();
    const std::string space(8,'\0');
    REQUIRE_THROWS_AS(sbin::decode("SLANGx" + std::string("bzx-ins1") + space + "CODE_START" + "CODE_END"),std::invalid_argument);
    REQUIRE_THROWS_AS(sbin::decode("SLANG" + std::string("bzx-ins2") + space + "CODE_START" + "CODE_END"),std::invalid_argument);
    REQUIRE_THROWS_AS(sbin::decode("SLANG" + std::string("bzx-ins1") + space),std::invalid_argument);
    REQUIRE_THROWS_AS(sbin::decode("SLANG" + std::string("bzx-ins1") + space + "CODE_END"),std::invalid_argument);
}

TEST_CASE("decode: 截断与越界","[decode]")
{
    instruction::init();
    SECTION("缺 CODE_END")
    {
        REQUIRE_THROWS_AS(sbin::decode(head(8)),std::invalid_argument);
    }
    SECTION("指令不足 16 字节")
    {
        std::string bin=head(8);
        block_start(bin,0);
        put32(bin,0);
        block_end(bin);
        bin += "CODE_END";
        REQUIRE_THROWS_AS(sbin::decode(bin),std::invalid_argument);
    }
    SECTION("块号重复")
    {
        std::string bin=head(8);
        block_start(bin,0);
        block_end(bin);
        block_start(bin,0);
        block_end(bin);
        bin += "CODE_END";
        REQUIRE_THROWS_AS(sbin::decode(bin),std::invalid_argument);
    }
    SECTION("块号越界")
    {
        std::string bin=head(2);
        block_start(bin,2);
        block_end(bin);
        bin += "CODE_END";
        REQUIRE_THROWS_AS(sbin::decode(bin),std::invalid_argument);
    }
    SECTION("未知操作码")
    {
        std::string bin=head(8);
        block_start(bin,0);
        ins(bin,100000,0,0,0);
        block_end(bin);
        bin += "CODE_END";
        REQUIRE_THROWS_AS(sbin::decode(bin),std::invalid_argument);
    }
    SECTION("缺 BLOCK_END")
    {
        std::string bin=head(8);
        block_start(bin,0);
        REQUIRE_THROWS_AS(sbin::decode(bin),std::invalid_argument);
    }
    SECTION("CODE_END 后还有数据")
    {
        std::string bin=head(8) + "CODE_END";
        bin += "x";
        REQUIRE_THROWS_AS(sbin::decode(bin),std::invalid_argument);
    }
}
