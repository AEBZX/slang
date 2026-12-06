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
    std::string head(std::uint32_t id_space)
    {
        std::string ret;
        ret += "SLANG";
        ret += "bzx-ins1";
        put64(ret,id_space);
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
    std::string close(std::string out)
    {
        out += "CODE_END";
        return out;
    }
}

TEST_CASE("runtime: mov 立即数","[runtime]")
{
    instruction::init();
    std::string bin=head(8);
    block_start(bin,0);
    ins(bin,0,1,42,0);
    block_end(bin);
    uint32_t id_max=0;
    auto code=sbin::decode(close(bin),&id_max);
    runtime::Manage manage(code,id_max);
    manage.start();
    REQUIRE(manage.memory[1].value==42);
}

TEST_CASE("runtime: 二元加","[runtime]")
{
    instruction::init();
    std::string bin=head(12);
    block_start(bin,0);
    ins(bin,0,1,40,0);
    ins(bin,0,2,2,0);
    ins(bin,187,3,1,2);
    block_end(bin);
    uint32_t id_max=0;
    auto code=sbin::decode(close(bin),&id_max);
    runtime::Manage manage(code,id_max);
    manage.start();
    REQUIRE(manage.memory[1].value==40);
    REQUIRE(manage.memory[3].value==42);
}

TEST_CASE("runtime: push/pop","[runtime]")
{
    instruction::init();
    std::string bin=head(8);
    block_start(bin,0);
    ins(bin,0,1,7,0);
    ins(bin,92,1,0,0);
    ins(bin,96,2,0,0);
    block_end(bin);
    uint32_t id_max=0;
    auto code=sbin::decode(close(bin),&id_max);
    runtime::Manage manage(code,id_max);
    manage.start();
    REQUIRE(manage.memory[2].value==7);
}

TEST_CASE("runtime: jmp 换块","[runtime]")
{
    instruction::init();
    std::string bin=head(12);
    block_start(bin,0);
    ins(bin,56,2,0,0);
    ins(bin,0,5,99,0);
    block_end(bin);
    block_start(bin,2);
    ins(bin,0,4,9,0);
    block_end(bin);
    uint32_t id_max=0;
    auto code=sbin::decode(close(bin),&id_max);
    runtime::Manage manage(code,id_max);
    manage.start();
    REQUIRE(manage.memory[4].value==9);
    REQUIRE(manage.memory[5].value==0);
}

TEST_CASE("runtime: call/ret","[runtime]")
{
    instruction::init();
    std::string bin=head(12);
    block_start(bin,0);
    ins(bin,64,5,1,0);
    ins(bin,0,7,22,0);
    block_end(bin);
    block_start(bin,5);
    ins(bin,0,6,11,0);
    ins(bin,80,1,0,0);
    block_end(bin);
    uint32_t id_max=0;
    auto code=sbin::decode(close(bin),&id_max);
    runtime::Manage manage(code,id_max);
    manage.start();
    REQUIRE(manage.memory[6].value==11);
    REQUIRE(manage.memory[7].value==22);
}
