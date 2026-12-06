#ifndef SLANG_MAIN_H
#define SLANG_MAIN_H
#define SLANG_PAGE_SIZE 16
#include <condition_variable>
#include <string>
#include <iostream>
#include <fstream>
#include <filesystem>
#include <functional>
#include <unordered_set>
#include <unordered_map>
#include <map>
#include <vector>
#include <coroutine>
#include <memory>
#include <cstdint>
#include <thread>
#include <atomic>
#include <mutex>
#include <deque>
#include <condition_variable>
#include <stack>
#define WIN32_LEAN_AND_MEAN
#include <bitset>
#include <windows.h>
#include <winsock2.h>
#include <ws2tcpip.h>

#include "main.h"
using SocketHandle = SOCKET;
inline constexpr SocketHandle kInvalidSocket = INVALID_SOCKET;
#if defined(_MSC_VER)
#include <intrin.h>
#define SLANG_SCHED_PAUSE() _mm_pause()
#elif defined(__GNUC__) && (defined(__x86_64__) || defined(__i386__))
#include <immintrin.h>
#define SLANG_SCHED_PAUSE() _mm_pause()
#endif
namespace util
{
    class Net
    {
        SocketHandle fd = kInvalidSocket;
        std::string host;
    public:
        explicit Net(const std::string&);
        ~Net();
        void send(const std::string&);
        std::string recv(const int&);
        void close();
        Net(const Net&) = delete;
        Net& operator=(const Net&) = delete;
        [[nodiscard]] bool connected() const noexcept { return fd != kInvalidSocket; }
        Net(Net&& o) noexcept : fd(o.fd) { o.fd = kInvalidSocket; }

        Net& operator=(Net&& o) noexcept
        {
            if (this != &o)
            {
                close();
                fd = o.fd;
                o.fd = kInvalidSocket;
            }
            return *this;
        }
    };
    class NetPool
    {
    public:
        NetPool();
        ~NetPool();
        int connect(const std::string&);
        void send(int, const std::string&);
        std::string recv(int, int);
        void close(const int&);

    private:
        std::unordered_map<int, std::mutex> mutex;
        std::mutex global_mutex;
        std::unordered_map<int, Net> nets;
    };
    void print(const std::string&);
    std::string input();
    void init(const std::vector<std::string>&);
    bool writeText(const std::string&, const std::string&);
    bool writeBinary(const std::string&, const std::string&);
    std::string readText(const std::string&);
    std::string readBinary(const std::string&);
    bool create(const std::string&);
    bool mkdir(const std::string&);
    bool rmdir(const std::string&);
    bool remove(const std::string&);
    bool exists(const std::string&);
    bool isFile(const std::string&);
    bool isDir(const std::string&);
    void command(const std::string&);
    std::vector<std::string> list(const std::string&);
    std::string cwd();
    std::string homedir();
    void sleep(uint32_t);
    inline std::vector<std::string> args;
}

//宿主 GUI:VM 的 23/24/25 号 in 命令调用
namespace gui
{
    bool available();
    int open(const std::string& title, const std::string& html);
    bool close(int id);
    bool render(int id, const std::string& html);
    int window_count();
    void close_all();
    int loaded_count();
    void set_headless(bool enabled);
    std::wstring utf8_to_wide(const std::string& s);
}

namespace data
{
    using Task = std::coroutine_handle<>;

    class SpinLock
    {
        std::atomic_flag f = ATOMIC_FLAG_INIT;

    public:
        void lock() noexcept;
        void unlock() noexcept;
    };

    struct SpinGuard
    {
        SpinLock& l;

        explicit SpinGuard(SpinLock& x) : l(x)
        {
            l.lock();
        }

        ~SpinGuard()
        {
            l.unlock();
        }

        SpinGuard(const SpinGuard&) = delete;
        SpinGuard& operator=(const SpinGuard&) = delete;
    };

    class WorkQueue
    {
        alignas(64) SpinLock lk;
        std::deque<Task> d;

    public:
        void push_back(Task);
        bool pop_back(Task&);
        bool steal(Task&);
        size_t size();
        bool empty();
    };

    inline thread_local int g_current_worker = -1;

    inline unsigned sched_rand()
    {
        thread_local unsigned x = static_cast<unsigned>(reinterpret_cast<std::uintptr_t>(&x)) ^ 0x9E3779B9u;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        return x;
    }

    class Scheduler;

    struct YieldAwaiter
    {
        Scheduler* s;
        bool await_ready() noexcept { return false; }

        void await_resume() noexcept
        {
        }

        void await_suspend(std::coroutine_handle<> h) const noexcept;
    };
    struct WaitUntilAwaiter
    {
        Scheduler* s;
        std::function<bool()> pred;

        bool await_ready() { return pred(); }
        void await_suspend(std::coroutine_handle<> h);
        void await_resume() noexcept {}
    };
    struct Coro
    {
        struct promise_type
        {
            Coro get_return_object()
            {
                return Coro{std::coroutine_handle<promise_type>::from_promise(*this)};
            }

            std::suspend_always initial_suspend() noexcept
            {
                return {};
            }

            std::suspend_always final_suspend() noexcept
            {
                return {};
            }

            void return_void() noexcept
            {
            }

            void unhandled_exception() noexcept
            {
            }
        };

        std::coroutine_handle<promise_type> h;

        [[nodiscard]] Task handle() const noexcept
        {
            return Task(h);
        }
    };
    template <class F>
    Coro once(F f)
    {
        f();
        co_return;
    }

    class Scheduler
    {
        std::vector<std::unique_ptr<WorkQueue>> qs;
        std::vector<std::thread> ts;
        size_t n = 0;
        std::atomic<bool> running{true};
        std::atomic<int> sleepers{0};
        std::mutex mtx;
        std::condition_variable cv;
        static constexpr int SPIN_LIMIT = 64;
        [[nodiscard]] bool has_any_work() const;
        [[nodiscard]] size_t pick_queue() const;
        bool steal_any(size_t, Task&) const;
        bool take_any(size_t, Task&) const;
        void wake();
        void run(Task);
        void run_one(size_t, Task);
        void worker_loop(size_t);

        struct Waiter
        {
            Task h;
            std::function<bool()> pred;
        };
        SpinLock wait_lk;
        std::vector<Waiter> waiters;

    public:
        explicit Scheduler(size_t = 0);
        ~Scheduler();
        Scheduler(const Scheduler&) = delete;
        Scheduler& operator=(const Scheduler&) = delete;
        void post(Task);
        void submit(Coro);
        YieldAwaiter yield() noexcept;
        void yield_self(Task);
        void shutdown();

        void add_waiter(Task t, std::function<bool()> p)
        {
            bool post_now = false;
            {
                SpinGuard g(wait_lk);
                if (p()) post_now = true;
                else waiters.push_back({ t, p });
            }
            if (post_now)
            {
                post(t);
                return;
            }
            bool ready = false;
            {
                SpinGuard g(wait_lk);
                for (auto it = waiters.begin(); it != waiters.end(); ++it)
                    if (it->h == t)
                    {
                        if (p())
                        {
                            waiters.erase(it);
                            ready = true;
                        }
                        break;
                    }
            }
            if (ready) post(t);
        }

        template <class Pred>
        WaitUntilAwaiter wait_until(Pred p)
        {
            return WaitUntilAwaiter{ this, std::function<bool()>(std::move(p)) };
        }

        void notify_all()
        {
            std::vector<Task> ready;
            {
                SpinGuard g(wait_lk);
                for (auto it = waiters.begin(); it != waiters.end(); )
                {
                    if (it->pred())
                    {
                        ready.push_back(it->h);
                        it = waiters.erase(it);
                    }
                    else ++it;
                }
            }
            for (auto t : ready) post(t);
        }

        template <class Fn>
        void spawn(Fn fn)
        {
            submit(fn);
        }
    };

    inline Scheduler& scheduler()
    {
        static Scheduler inst;
        return inst;
    }
    inline void YieldAwaiter::await_suspend(std::coroutine_handle<> h) const noexcept
    {
        s->yield_self(h);
    }
    inline void WaitUntilAwaiter::await_suspend(std::coroutine_handle<> h)
    {
        s->add_waiter(h, std::move(pred));
    }
    struct runtime_data
    {
        int block;
        int frame;
        int pc;
    };

    struct OffsetTable
    {
        using Map=std::unordered_map<uint32_t,uint32_t>;
        std::shared_ptr<Map> table;
        OffsetTable()=default;
        OffsetTable(const OffsetTable&)=default;
        OffsetTable& operator=(const OffsetTable&)=default;
        Map& ensure(){ if(!table)table=std::make_shared<Map>(); return *table; }
        bool shared()const{ return table&&table.use_count()>1; }
        void detach(){ if(table&&table.use_count()>1)table=std::make_shared<Map>(*table); }
        bool empty()const{ return !table||table->empty(); }
        size_t size()const{ return table?table->size():0; }
        bool contains(uint32_t k)const{ return table&&table->contains(k); }
        Map::iterator find(uint32_t k){ return ensure().find(k); }
        Map::const_iterator find(uint32_t k)const{ static const Map empty_map; return (table?*table:empty_map).find(k); }
        uint32_t& operator[](uint32_t k){ return ensure()[k]; }
        uint32_t at(uint32_t k)const{ return table->at(k); }
        void clear(){ if(table)table->clear(); }
        Map::iterator begin(){ return ensure().begin(); }
        Map::iterator end(){ return ensure().end(); }
        Map::const_iterator begin()const{ static const Map empty_map; return (table?*table:empty_map).begin(); }
        Map::const_iterator end()const{ static const Map empty_map; return (table?*table:empty_map).end(); }
    };
    struct reg
    {
        bool null;
        int value=0;
        OffsetTable offset;
        reg()
        {
            null=true;
        }
    };

    class Bitmap
    {
    private:
        std::vector<uint64_t> bits_;
        size_t size_;
        static constexpr size_t BITS_PER_WORD = 64;
        size_t wordIndex(size_t idx) const noexcept { return idx / BITS_PER_WORD; }
        size_t bitOffset(size_t idx) const noexcept { return idx % BITS_PER_WORD; }
        void ensureCapacity(size_t new_size)
        {
            if (new_size > size_)
            {
                size_t required_words = (new_size + BITS_PER_WORD - 1) / BITS_PER_WORD;
                bits_.resize(required_words, 0ULL);
                size_ = new_size;
            }
        }

    public:
        explicit Bitmap(size_t initial_size = 0)
            : bits_((initial_size + BITS_PER_WORD - 1) / BITS_PER_WORD, 0ULL),
              size_(initial_size)
        {
        }

        void set(size_t idx, bool value = true)
        {
            if (idx >= size_)
            {
                ensureCapacity(idx + 1);
            }
            uint64_t mask = 1ULL << bitOffset(idx);
            if (value)
            {
                bits_[wordIndex(idx)] |= mask;
            }
            else
            {
                bits_[wordIndex(idx)] &= ~mask;
            }
        }

        bool test(size_t idx) const
        {
            if (idx >= size_)
            {
                throw std::out_of_range(
                    "Bitmap::test index " + std::to_string(idx) +
                    " out of range [0, " + std::to_string(size_) + ")");
            }
            return (bits_[wordIndex(idx)] >> bitOffset(idx)) & 1ULL;
        }

        bool testOrFalse(size_t idx) const noexcept
        {
            return idx < size_ && ((bits_[wordIndex(idx)] >> bitOffset(idx)) & 1ULL);
        }

        void reset(size_t idx) { set(idx, false); }
        size_t size() const noexcept { return size_; }

        void clear() noexcept
        {
            std::fill(bits_.begin(), bits_.end(), 0ULL);
        }
    };
}

namespace runtime
{
    class Runtime;
    struct instruction_task;
}

namespace instruction
{
    using instruction=std::function<void(runtime::Runtime*,int,int,int)>;
    using lock_func=std::function<void(runtime::Runtime*,int,int,int)>;
    using free_func=std::function<void(runtime::Runtime*,int,int,int)>;
    using cond_func=std::function<bool(runtime::Runtime*,int,int,int)>;
    void init();
    inline std::unordered_map<int,instruction> run_table;
    inline std::unordered_map<int,lock_func> lock_table;
    inline std::unordered_map<int,free_func> free_table;
    inline std::unordered_map<int,cond_func> cond_table;
}

namespace runtime
{
    class VMemoryPage
    {
        bool page_use;
        std::bitset<SLANG_PAGE_SIZE> _use;
        std::shared_ptr<std::atomic<uint16_t>> _lock;
        data::reg data[SLANG_PAGE_SIZE];
    public:
        VMemoryPage();
        VMemoryPage(int);
        ~VMemoryPage();
        void free(uint8_t);
        void free();
        void malloc(uint8_t);
        bool all_use();
        bool use();
        bool use(uint8_t);
        bool lock(uint8_t);
        bool is_lock(uint8_t);
        void unlock(uint8_t);
        data::reg& operator[](uint8_t);
    };

    class VMemory
    {
        data::Bitmap _use;
        data::Bitmap _lock;
        unsigned int page_size = SLANG_PAGE_SIZE;
        std::deque<VMemoryPage> pages;
        std::mutex malloc_mtx;
        std::mutex pages_mtx;
        bool slot_use(uint32_t);
        void ensure_unlocked(uint32_t);
    public:
        VMemory();
        ~VMemory();
        VMemory(const VMemory&) = delete;
        VMemory& operator=(const VMemory&) = delete;
        uint32_t base=1;
        data::reg& operator[](uint32_t);
        uint32_t malloc(uint32_t);
        void lock(uint32_t);
        void unlock(uint32_t);
        bool is_lock(uint32_t);
        void free(uint32_t);
        void free(uint32_t, uint32_t);
    };
    class Manage;
    struct INT
    {
        std::stack<data::runtime_data> frame_stack;
        int block;
        data::runtime_data frame;
    };
    class Runtime
    {
    public:
        uint32_t id;
        Runtime* parent;
        Runtime(uint32_t,uint32_t,uint32_t,Runtime*,Manage*);
        Runtime()=default;
        ~Runtime();
        std::unordered_map<uint32_t,uint32_t> thread_only;
        uint32_t real_index(uint32_t);
        Manage* father;
        std::stack<data::reg> out;
        data::runtime_data frame;
        std::stack<data::reg> stack;
        std::stack<data::runtime_data> frame_stack;
        INT halt;
        bool int_register=false;
        data::reg throw_data;
        bool _stop;
        void stop();
        void start();
    };
    struct instruction_task
    {
        int param1;
        int param2;
        int param3;
        instruction::lock_func lock;
        instruction::instruction ins;
        instruction::free_func free;
        instruction::cond_func cond;
    };
    class Manage
    {
    public:
        std::atomic<uint32_t> runtime_max = 0;
        Manage(const std::unordered_map<uint32_t, std::vector<instruction_task>>&,uint32_t base=0);
        ~Manage();
        Manage(const Manage&) = delete;
        Manage& operator=(const Manage&) = delete;
        VMemory memory;
        std::unordered_map<uint32_t, std::vector<instruction_task>> code;
        //节点稳定,协程持有 Runtime* 时插入新运行时不会失效
        std::map<uint32_t, Runtime> runtime;
        std::mutex runtime_mtx;
        std::atomic<int> live{0};
        std::mutex done_mtx;
        std::condition_variable done_cv;
        void start();
        void finish();
        void malloc(uint32_t, uint32_t,Runtime*);
        std::vector<instruction_task>* get(uint32_t);
        void stop();
        util::NetPool net;
    };
}

namespace sbin
{
    std::unordered_map<uint32_t,std::vector<runtime::instruction_task>> decode(std::string src,uint32_t* id_max=nullptr);
}
#endif
