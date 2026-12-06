#include "../main.h"
#include <queue>

#ifdef _WIN32
#ifdef SLANG_WEBVIEW2
#include <WebView2.h>
#define SLANG_GUI_BACKEND
#endif
#endif

namespace gui
{
namespace
{
struct Command
{
    enum Kind { OPEN, CLOSE, RENDER, CLOSE_ALL } kind;
    int id = 0;
    std::string title;
};

std::mutex g_mtx;
std::unordered_map<int, std::string> g_docs;
std::queue<Command> g_cmds;
bool g_started = false;
bool g_headless = false;
int g_next_id = 1;

bool env_headless()
{
    static const bool value = []
    {
        const char* env = std::getenv("SLANG_GUI_HEADLESS");
        return env != nullptr && *env != 0;
    }();
    return value;
}

bool headless_mode()
{
    return g_headless || env_headless();
}
std::atomic<int> g_loaded{0};

std::wstring utf8_to_wide_impl(const std::string& s)
{
    std::wstring out;
    out.reserve(s.size());
    size_t i = 0;
    while (i < s.size())
    {
        const unsigned char c = static_cast<unsigned char>(s[i]);
        unsigned cp = 0;
        int extra = 0;
        if (c < 0x80) { cp = c; extra = 0; }
        else if ((c & 0xE0) == 0xC0) { cp = c & 0x1Fu; extra = 1; }
        else if ((c & 0xF0) == 0xE0) { cp = c & 0x0Fu; extra = 2; }
        else if ((c & 0xF8) == 0xF0) { cp = c & 0x07u; extra = 3; }
        else { out.push_back(static_cast<wchar_t>(0xFFFD)); i++; continue; }
        i++;
        bool bad = false;
        for (int k = 0; k < extra; k++)
        {
            if (i >= s.size() || (static_cast<unsigned char>(s[i]) & 0xC0) != 0x80)
            {
                bad = true;
                break;
            }
            cp = (cp << 6) | (static_cast<unsigned char>(s[i]) & 0x3Fu);
            i++;
        }
        if (bad || cp > 0x10FFFF)
        {
            out.push_back(static_cast<wchar_t>(0xFFFD));
            continue;
        }
        if (sizeof(wchar_t) == 2)
        {
            if (cp <= 0xFFFF) out.push_back(static_cast<wchar_t>(cp));
            else
            {
                cp -= 0x10000;
                out.push_back(static_cast<wchar_t>(0xD800 + (cp >> 10)));
                out.push_back(static_cast<wchar_t>(0xDC00 + (cp & 0x3FF)));
            }
        }
        else out.push_back(static_cast<wchar_t>(cp));
    }
    return out;
}

#ifdef SLANG_GUI_BACKEND
constexpr int kLoaderResource = 101;

using CreateEnvFn = HRESULT(__stdcall*)(PCWSTR, PCWSTR, ICoreWebView2EnvironmentOptions*,
    ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler*);
using VersionFn = HRESULT(__stdcall*)(PCWSTR, LPWSTR*);

std::wstring extract_loader()
{
    HRSRC res = FindResourceW(nullptr, MAKEINTRESOURCEW(kLoaderResource), MAKEINTRESOURCEW(10));
    if (res == nullptr) return L"WebView2Loader.dll";
    const DWORD size = SizeofResource(nullptr, res);
    HGLOBAL handle = LoadResource(nullptr, res);
    void* data = handle ? LockResource(handle) : nullptr;
    if (data == nullptr || size == 0) return L"WebView2Loader.dll";
    wchar_t temp[MAX_PATH + 1]{};
    const DWORD len = GetTempPathW(MAX_PATH, temp);
    if (len == 0) return L"WebView2Loader.dll";
    wchar_t path[MAX_PATH + 1]{};
    swprintf(path, MAX_PATH, L"%lsslang-webview2-loader-%lu.dll", temp,
        static_cast<unsigned long>(GetCurrentProcessId()));
    HANDLE file = CreateFileW(path, GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS,
        FILE_ATTRIBUTE_TEMPORARY, nullptr);
    if (file == INVALID_HANDLE_VALUE) return L"WebView2Loader.dll";
    DWORD written = 0;
    const bool ok = WriteFile(file, data, size, &written, nullptr) && written == size;
    CloseHandle(file);
    if (!ok) return L"WebView2Loader.dll";
    return path;
}

HMODULE loader_module()
{
    static HMODULE module = []
    {
        const std::wstring path = extract_loader();
        HMODULE m = LoadLibraryExW(path.c_str(), nullptr, LOAD_WITH_ALTERED_SEARCH_PATH);
        if (m == nullptr && path != L"WebView2Loader.dll")
            m = LoadLibraryW(L"WebView2Loader.dll");
        return m;
    }();
    return module;
}

CreateEnvFn create_env_function()
{
    static CreateEnvFn fn = []
    {
        HMODULE m = loader_module();
        return m ? reinterpret_cast<CreateEnvFn>(
            GetProcAddress(m, "CreateCoreWebView2EnvironmentWithOptions")) : nullptr;
    }();
    return fn;
}

VersionFn version_function()
{
    static VersionFn fn = []
    {
        HMODULE m = loader_module();
        return m ? reinterpret_cast<VersionFn>(
            GetProcAddress(m, "GetAvailableCoreWebView2BrowserVersionString")) : nullptr;
    }();
    return fn;
}

bool runtime_installed()
{
    VersionFn fn = version_function();
    if (fn == nullptr) return false;
    LPWSTR version = nullptr;
    const bool ok = SUCCEEDED(fn(nullptr, &version)) && version != nullptr;
    if (version) CoTaskMemFree(version);
    return ok;
}

bool backend_available()
{
    return loader_module() != nullptr && create_env_function() != nullptr && runtime_installed();
}

std::string current_html(int id)
{
    std::lock_guard<std::mutex> lock(g_mtx);
    auto it = g_docs.find(id);
    return it == g_docs.end() ? std::string{} : it->second;
}

struct Window
{
    int id = 0;
    HWND hwnd = nullptr;
    ICoreWebView2Controller* controller = nullptr;
    ICoreWebView2* webview = nullptr;
    ICoreWebView2Environment* environment = nullptr;
};

std::map<int, std::unique_ptr<Window>> g_native;

void navigate(Window& window, const std::string& html)
{
    if (window.webview == nullptr) return;
    const std::wstring wide = utf8_to_wide_impl(html);
    if (SUCCEEDED(window.webview->NavigateToString(wide.c_str()))) ++g_loaded;
}

void close_window(int id)
{
    auto it = g_native.find(id);
    if (it != g_native.end())
    {
        //MinGW 下显式 Close/Release WebView2 会崩溃;销毁宿主窗口,COM 对象交给进程退出回收
        DestroyWindow(it->second->hwnd);
        g_native.erase(it);
    }
    std::lock_guard<std::mutex> lock(g_mtx);
    g_docs.erase(id);
}

void navigate_id(int id)
{
    auto it = g_native.find(id);
    if (it != g_native.end()) navigate(*it->second, current_html(id));
}

class TitleHandler final : public ICoreWebView2DocumentTitleChangedEventHandler
{
public:
    explicit TitleHandler(HWND hwnd) : hwnd_(hwnd) {}
    STDMETHODIMP QueryInterface(REFIID riid, void** ppv) override
    {
        static const IID unknown = {0, 0, 0, {0xC0, 0, 0, 0, 0, 0, 0, 0x46}};
        static const IID handler = {0xF5F2B923, 0x953E, 0x4042, {0x9F, 0x95, 0xF3, 0xA1, 0x18, 0xE1, 0xAF, 0xD4}};
        if (ppv == nullptr) return E_POINTER;
        if (riid == unknown || riid == handler)
        {
            *ppv = static_cast<ICoreWebView2DocumentTitleChangedEventHandler*>(this);
            AddRef();
            return S_OK;
        }
        *ppv = nullptr;
        return E_NOINTERFACE;
    }
    STDMETHODIMP_(ULONG) AddRef() override { return ++refs_; }
    STDMETHODIMP_(ULONG) Release() override
    {
        const ULONG now = --refs_;
        if (now == 0) delete this;
        return now;
    }
    STDMETHODIMP Invoke(ICoreWebView2* sender, IUnknown*) override
    {
        if (sender == nullptr || !IsWindow(hwnd_)) return S_OK;
        LPWSTR title = nullptr;
        if (SUCCEEDED(sender->get_DocumentTitle(&title)) && title != nullptr)
        {
            SetWindowTextW(hwnd_, title);
            CoTaskMemFree(title);
        }
        return S_OK;
    }
private:
    HWND hwnd_;
    std::atomic<ULONG> refs_{1};
};

class EnvHandler final : public ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler
{
public:
    EnvHandler(int id, HWND hwnd) : id_(id), hwnd_(hwnd) {}
    STDMETHODIMP QueryInterface(REFIID riid, void** ppv) override
    {
        static const IID unknown = {0, 0, 0, {0xC0, 0, 0, 0, 0, 0, 0, 0x46}};
        static const IID handler = {0x4E8A3389, 0xC9D8, 0x4BD2, {0xB6, 0xB5, 0x12, 0x4F, 0xEE, 0x6C, 0xC1, 0x4D}};
        if (ppv == nullptr) return E_POINTER;
        if (riid == unknown || riid == handler)
        {
            *ppv = static_cast<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler*>(this);
            AddRef();
            return S_OK;
        }
        *ppv = nullptr;
        return E_NOINTERFACE;
    }
    STDMETHODIMP_(ULONG) AddRef() override { return ++refs_; }
    STDMETHODIMP_(ULONG) Release() override
    {
        const ULONG now = --refs_;
        if (now == 0) delete this;
        return now;
    }
    STDMETHODIMP Invoke(HRESULT result, ICoreWebView2Environment* env) override
    {
        if (SUCCEEDED(result) && env != nullptr)
        {
            auto it = g_native.find(id_);
            if (it != g_native.end())
            {
                env->AddRef();
                it->second->environment = env;
                env->CreateCoreWebView2Controller(hwnd_, new ControllerHandler(id_, hwnd_));
            }
        }
        //环境对象保持在 WebView2 内部,显式 Release 会导致运行时崩溃
        return S_OK;
    }
private:
    class ControllerHandler final : public ICoreWebView2CreateCoreWebView2ControllerCompletedHandler
    {
    public:
        ControllerHandler(int id, HWND hwnd) : id_(id), hwnd_(hwnd) {}
        STDMETHODIMP QueryInterface(REFIID riid, void** ppv) override
        {
            static const IID unknown = {0, 0, 0, {0xC0, 0, 0, 0, 0, 0, 0, 0x46}};
            static const IID handler = {0x6C4819F3, 0xC9B7, 0x4260, {0x81, 0x27, 0xC9, 0xF5, 0xBD, 0xE7, 0xF6, 0x8C}};
            if (ppv == nullptr) return E_POINTER;
            if (riid == unknown || riid == handler)
            {
                *ppv = static_cast<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler*>(this);
                AddRef();
                return S_OK;
            }
            *ppv = nullptr;
            return E_NOINTERFACE;
        }
        STDMETHODIMP_(ULONG) AddRef() override { return ++refs_; }
        STDMETHODIMP_(ULONG) Release() override
        {
            const ULONG now = --refs_;
            if (now == 0) delete this;
            return now;
        }
        STDMETHODIMP Invoke(HRESULT result, ICoreWebView2Controller* controller) override
        {
            if (FAILED(result) || controller == nullptr)
            {
                if (controller) controller->Release();
                return S_OK;
            }
            ICoreWebView2* webview = nullptr;
            const HRESULT hr = controller->get_CoreWebView2(&webview);
            auto it = g_native.find(id_);
            if (FAILED(hr) || webview == nullptr || it == g_native.end() || it->second->hwnd != hwnd_)
                return S_OK;
            Window& window = *it->second;
            controller->AddRef();
            window.controller = controller;
            window.webview = webview;
            EventRegistrationToken token{};
            auto* title_handler = new TitleHandler(hwnd_);
            webview->add_DocumentTitleChanged(title_handler, &token);
            title_handler->Release();
            navigate(window, current_html(id_));
            return S_OK;
        }
    private:
        int id_;
        HWND hwnd_;
        std::atomic<ULONG> refs_{1};
    };
private:
    int id_;
    HWND hwnd_;
    std::atomic<ULONG> refs_{1};
};

LRESULT CALLBACK window_proc(HWND hwnd, UINT msg, WPARAM wparam, LPARAM lparam)
{
    if (msg == WM_CLOSE)
    {
        auto* window = reinterpret_cast<Window*>(GetWindowLongPtrW(hwnd, GWLP_USERDATA));
        if (window != nullptr) { const int id = window->id; close_window(id); }
        else DestroyWindow(hwnd);
        return 0;
    }
    return DefWindowProcW(hwnd, msg, wparam, lparam);
}

void register_window_class()
{
    static bool registered = false;
    if (registered) return;
    WNDCLASSEXW wc{};
    wc.cbSize = sizeof(wc);
    wc.lpfnWndProc = window_proc;
    wc.hInstance = GetModuleHandleW(nullptr);
    wc.lpszClassName = L"SlangGuiWindow";
    RegisterClassExW(&wc);
    registered = true;
}

bool backend_init()
{
    const HRESULT hr = CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    if (FAILED(hr) && hr != RPC_E_CHANGED_MODE) return false;
    register_window_class();
    return true;
}

void create_window(const Command& cmd)
{
    HWND hwnd = CreateWindowExW(0, L"SlangGuiWindow", utf8_to_wide_impl(cmd.title).c_str(),
        WS_OVERLAPPEDWINDOW, CW_USEDEFAULT, CW_USEDEFAULT, 960, 640,
        nullptr, nullptr, GetModuleHandleW(nullptr), nullptr);
    if (hwnd == nullptr)
    {
        std::lock_guard<std::mutex> lock(g_mtx);
        g_docs.erase(cmd.id);
        return;
    }
    auto window = std::make_unique<Window>();
    window->id = cmd.id;
    window->hwnd = hwnd;
    SetWindowLongPtrW(hwnd, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(window.get()));
    g_native[cmd.id] = std::move(window);
    ShowWindow(hwnd, SW_SHOW);
    UpdateWindow(hwnd);
    CreateEnvFn create = create_env_function();
    if (create != nullptr) create(nullptr, nullptr, nullptr, new EnvHandler(cmd.id, hwnd));
}

void pump_messages()
{
    MSG msg;
    while (PeekMessageW(&msg, nullptr, 0, 0, PM_REMOVE))
    {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
}

void fail_all()
{
    {
        std::lock_guard<std::mutex> lock(g_mtx);
        g_docs.clear();
        g_started = false;
    }
    g_native.clear();
}

void gui_thread_main()
{
    if (!backend_init())
    {
        fail_all();
        return;
    }
    for (;;)
    {
        std::vector<Command> batch;
        {
            std::lock_guard<std::mutex> lock(g_mtx);
            while (!g_cmds.empty())
            {
                batch.push_back(std::move(g_cmds.front()));
                g_cmds.pop();
            }
        }
        for (const Command& cmd : batch)
        {
            switch (cmd.kind)
            {
            case Command::OPEN: create_window(cmd); break;
            case Command::CLOSE: close_window(cmd.id); break;
            case Command::RENDER: navigate_id(cmd.id); break;
            case Command::CLOSE_ALL:
            {
                std::vector<int> ids;
                for (const auto& item : g_native) ids.push_back(item.first);
                for (int id : ids) close_window(id);
                break;
            }
            }
        }
        pump_messages();
        bool idle = false;
        {
            std::lock_guard<std::mutex> lock(g_mtx);
            idle = g_docs.empty() && g_cmds.empty();
            if (idle) g_started = false;
        }
        if (idle) return;
        std::this_thread::sleep_for(std::chrono::milliseconds(8));
    }
}
#endif  // SLANG_GUI_BACKEND

void start_thread_locked()
{
#ifdef SLANG_GUI_BACKEND
    if (headless_mode() || g_started) return;
    g_started = true;
    std::thread(gui_thread_main).detach();
#endif
}
}  // namespace

bool available()
{
    if (headless_mode()) return true;
#ifdef SLANG_GUI_BACKEND
    return backend_available();
#else
    return false;
#endif
}

int open(const std::string& title, const std::string& html)
{
    if (!available()) return 0;
    std::lock_guard<std::mutex> lock(g_mtx);
    const int id = g_next_id++;
    g_docs[id] = html;
    if (!headless_mode())
    {
        Command cmd;
        cmd.kind = Command::OPEN;
        cmd.id = id;
        cmd.title = title;
        g_cmds.push(std::move(cmd));
        start_thread_locked();
    }
    return id;
}

bool close(int id)
{
    std::lock_guard<std::mutex> lock(g_mtx);
    if (g_docs.erase(id) == 0) return false;
    if (!headless_mode())
    {
        Command cmd;
        cmd.kind = Command::CLOSE;
        cmd.id = id;
        g_cmds.push(std::move(cmd));
        start_thread_locked();
    }
    return true;
}

bool render(int id, const std::string& html)
{
    std::lock_guard<std::mutex> lock(g_mtx);
    auto it = g_docs.find(id);
    if (it == g_docs.end()) return false;
    it->second = html;
    if (!headless_mode())
    {
        Command cmd;
        cmd.kind = Command::RENDER;
        cmd.id = id;
        g_cmds.push(std::move(cmd));
        start_thread_locked();
    }
    return true;
}

int window_count()
{
    std::lock_guard<std::mutex> lock(g_mtx);
    return static_cast<int>(g_docs.size());
}

void close_all()
{
    std::lock_guard<std::mutex> lock(g_mtx);
    const bool had = !g_docs.empty();
    g_docs.clear();
    if (!headless_mode() && had)
    {
        Command cmd;
        cmd.kind = Command::CLOSE_ALL;
        g_cmds.push(std::move(cmd));
        start_thread_locked();
    }
}

int loaded_count()
{
    return g_loaded.load();
}

void set_headless(bool enabled)
{
    std::lock_guard<std::mutex> lock(g_mtx);
    if (enabled)
    {
        g_docs.clear();
        g_headless = true;
    }
    else
    {
        g_headless = false;
    }
}

std::wstring utf8_to_wide(const std::string& s)
{
    return utf8_to_wide_impl(s);
}
}  // namespace gui

