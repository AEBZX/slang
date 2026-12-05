#include <catch2/catch_test_macros.hpp>
#include <filesystem>
#include "../../main.h"

namespace
{
    std::filesystem::path temp_dir()
    {
        std::error_code ec;
        auto ret = std::filesystem::current_path(ec) / "slang-vm-test";
        std::filesystem::remove_all(ret, ec);
        return ret;
    }
}

TEST_CASE("utils: 目录操作","[utils]")
{
    const auto dir = temp_dir();
    const auto path = dir.string();
    REQUIRE(util::mkdir(path));
    REQUIRE(util::exists(path));
    REQUIRE(util::isDir(path));
    REQUIRE_FALSE(util::isFile(path));
    REQUIRE(util::rmdir(path));
    REQUIRE_FALSE(util::exists(path));
}

TEST_CASE("utils: 文本读写","[utils]")
{
    const auto dir = temp_dir();
    REQUIRE(util::mkdir(dir.string()));
    const auto path = (dir / "text.txt").string();
    REQUIRE(util::writeText(path, "第一行\n第二行"));
    REQUIRE(util::isFile(path));
    REQUIRE(util::readText(path) == "第一行\n第二行");
    const auto names = util::list(dir.string());
    REQUIRE(names.size() == 1);
    REQUIRE(names[0] == "text.txt");
    REQUIRE(util::remove(path));
    REQUIRE_FALSE(util::isFile(path));
    REQUIRE(util::rmdir(dir.string()));
}

TEST_CASE("utils: 二进制读写","[utils]")
{
    const auto dir = temp_dir();
    REQUIRE(util::mkdir(dir.string()));
    const auto path = (dir / "data.bin").string();
    const std::string data("\0\1\2\xFF", 4);
    REQUIRE(util::writeBinary(path, data));
    REQUIRE(util::readBinary(path) == data);
    REQUIRE(util::remove(path));
    REQUIRE(util::rmdir(dir.string()));
}

TEST_CASE("utils: create 与 cwd","[utils]")
{
    const auto dir = temp_dir();
    REQUIRE(util::mkdir(dir.string()));
    const auto path = (dir / "empty.txt").string();
    REQUIRE(util::create(path));
    REQUIRE(util::exists(path));
    REQUIRE(util::readText(path).empty());
    REQUIRE_FALSE(util::cwd().empty());
    REQUIRE(util::rmdir(dir.string()));
}
