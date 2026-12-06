#include "../../main.h"
#include <catch2/catch_test_macros.hpp>
#include <chrono>
#include <cstdlib>
#include <thread>

namespace {
bool wait_for(const auto& pred, const int ms)
{
    const auto deadline = std::chrono::steady_clock::now() + std::chrono::milliseconds(ms);
    while (std::chrono::steady_clock::now() < deadline)
    {
        if (pred()) return true;
        std::this_thread::sleep_for(std::chrono::milliseconds(20));
    }
    return pred();
}
bool gui_test_enabled()
{
    const char* env = std::getenv("SLANG_GUI_TEST");
    return env && *env;
}
}

TEST_CASE("gui: utf8 to wide conversion", "[gui]")
{
    REQUIRE(gui::utf8_to_wide("abc") == std::wstring(L"abc"));
    const std::wstring zh = gui::utf8_to_wide("中文标题");
    REQUIRE(zh.size() == 4);
    REQUIRE(static_cast<unsigned>(zh[0]) == 0x4E2Du);
    REQUIRE(static_cast<unsigned>(zh[3]) == 0x9898u);
    const std::wstring emoji = gui::utf8_to_wide("\xF0\x9F\x9A\x80");
#ifdef _WIN32
    REQUIRE(emoji.size() == 2);
    REQUIRE(static_cast<unsigned>(emoji[0]) == 0xD83Du);
    REQUIRE(static_cast<unsigned>(emoji[1]) == 0xDE80u);
#else
    REQUIRE(emoji.size() == 1);
    REQUIRE(static_cast<unsigned>(emoji[0]) == 0x1F680u);
#endif
    const std::wstring bad = gui::utf8_to_wide("a\xFF" "b");
    REQUIRE(bad.size() == 3);
    REQUIRE(bad[0] == L'a');
    REQUIRE(static_cast<unsigned>(bad[1]) == 0xFFFDu);
    REQUIRE(bad[2] == L'b');
    REQUIRE(gui::utf8_to_wide("\xE4\xB8").size() == 1);
}

TEST_CASE("gui: headless window ids and html routing", "[gui]")
{
    gui::set_headless(true);
    REQUIRE(gui::available());
    gui::close_all();
    REQUIRE(gui::window_count() == 0);

    const int a = gui::open("a", "<h1>A</h1>");
    const int b = gui::open("b", "<h1>B</h1>");
    REQUIRE(a > 0);
    REQUIRE(b > 0);
    REQUIRE(a != b);
    REQUIRE(gui::window_count() == 2);
    REQUIRE(gui::render(a, "<h1>C</h1>"));
    REQUIRE_FALSE(gui::render(9999, "<h1>X</h1>"));
    REQUIRE(gui::close(a));
    REQUIRE_FALSE(gui::close(a));
    REQUIRE(gui::window_count() == 1);
    REQUIRE_FALSE(gui::render(a, "<h1>D</h1>"));
    gui::close_all();
    REQUIRE(gui::window_count() == 0);
    gui::set_headless(false);
}

TEST_CASE("gui: real webview renders html", "[gui]")
{
    if (!gui_test_enabled())
        SKIP("GUI 真实窗口测试默认跳过,设 SLANG_GUI_TEST=1 运行");
    gui::set_headless(false);
    if (!gui::available())
        SKIP("WebView2 运行时不可用,跳过真实窗口测试");
    const int id = gui::open("slang-gui-test", "<html><head><title>slang-gui-title</title></head><body><h1>slang gui</h1></body></html>");
    REQUIRE(id > 0);
    REQUIRE(wait_for([&] { return gui::window_count() >= 1; }, 10000));
    REQUIRE(wait_for([&] { return gui::loaded_count() >= 1; }, 20000));
    REQUIRE(wait_for([&] {
        HWND hwnd = FindWindowW(L"SlangGuiWindow", nullptr);
        if (hwnd == nullptr) return false;
        wchar_t title[128]{};
        GetWindowTextW(hwnd, title, 128);
        return std::wstring(title) == L"slang-gui-title";
    }, 10000));
    REQUIRE(gui::render(id, "<html><head><title>slang-gui-updated</title></head><body><h1>updated</h1></body></html>"));
    REQUIRE(wait_for([&] { return gui::loaded_count() >= 2; }, 10000));
    REQUIRE(wait_for([&] {
        HWND hwnd = FindWindowW(L"SlangGuiWindow", nullptr);
        if (hwnd == nullptr) return false;
        wchar_t title[128]{};
        GetWindowTextW(hwnd, title, 128);
        return std::wstring(title) == L"slang-gui-updated";
    }, 10000));
    REQUIRE(gui::close(id));
    REQUIRE(wait_for([&] {
        return gui::window_count() == 0 && FindWindowW(L"SlangGuiWindow", nullptr) == nullptr;
    }, 10000));
}
