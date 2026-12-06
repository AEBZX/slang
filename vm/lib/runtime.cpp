#include "../main.h"

static uint16_t page_mask(uint8_t index)
{
    return static_cast<uint16_t>(1u<<index);
}
runtime::VMemoryPage::VMemoryPage()
{
    page_use=false;
    _lock=std::make_shared<std::atomic<uint16_t>>(0);
}
runtime::VMemoryPage::VMemoryPage(int use_num)
{
    page_use = true;
    _lock=std::make_shared<std::atomic<uint16_t>>(0);
    for (int i = 0; i < use_num; i++)
        _use[i] = true;
    for (auto& i : data)
        i.null = true;
}

runtime::VMemoryPage::~VMemoryPage() = default;
void runtime::VMemoryPage::free()
{
    page_use = false;
    _use.reset();
    _lock->store(0);
    for (auto& i : data)
        i.null = true;
}

void runtime::VMemoryPage::free(uint8_t index)
{
    _use[index] = false;
    _lock->fetch_and(static_cast<uint16_t>(~page_mask(index)));
}

bool runtime::VMemoryPage::use()
{
    return page_use;
}

bool runtime::VMemoryPage::use(uint8_t index)
{
    return _use[index];
}

bool runtime::VMemoryPage::lock(uint8_t index)
{
    const uint16_t mask=page_mask(index);
    return !(_lock->fetch_or(mask)&mask);
}

bool runtime::VMemoryPage::is_lock(uint8_t index)
{
    return (_lock->load()&page_mask(index))!=0;
}

void runtime::VMemoryPage::unlock(uint8_t index)
{
    _lock->fetch_and(static_cast<uint16_t>(~page_mask(index)));
}

data::reg& runtime::VMemoryPage::operator[](uint8_t index)
{
    return data[index];
}
bool runtime::VMemoryPage::all_use()
{
    return this->_use.all();
}
void runtime::VMemoryPage::malloc(uint8_t index)
{
    _use[index] = true;
}
runtime::VMemory::VMemory()=default;
runtime::VMemory::~VMemory()=default;
data::reg& runtime::VMemory::operator[](uint32_t index)
{
    std::lock_guard lock(pages_mtx);
    ensure_unlocked(index+1);
    return pages[index/SLANG_PAGE_SIZE][static_cast<uint8_t>(index%SLANG_PAGE_SIZE)];
}
uint32_t runtime::VMemory::malloc(uint32_t size)
{
    std::lock_guard malloc_lock(malloc_mtx);
    std::lock_guard page_lock(pages_mtx);
    if (size==0)size=1;
    uint32_t start=base;
    uint32_t run=0;
    for (uint32_t index=base;;index++)
    {
        if (slot_use(index))
        {
            run=0;
            start=index+1;
            continue;
        }
        if (run==0)start=index;
        if (++run==size)break;
    }
    ensure_unlocked(start+size);
    for (uint32_t index=start;index<start+size;index++)
    {
        const uint32_t page_index=index/SLANG_PAGE_SIZE;
        const uint8_t data_index=static_cast<uint8_t>(index%SLANG_PAGE_SIZE);
        pages[page_index].malloc(data_index);
        pages[page_index][data_index]=data::reg();
    }
    return start;
}
void runtime::VMemory::lock(uint32_t index)
{
    std::lock_guard lock(pages_mtx);
    ensure_unlocked(index+1);
    pages[index/SLANG_PAGE_SIZE].lock(static_cast<uint8_t>(index%SLANG_PAGE_SIZE));
}
void runtime::VMemory::unlock(uint32_t index)
{
    std::lock_guard lock(pages_mtx);
    ensure_unlocked(index+1);
    pages[index/SLANG_PAGE_SIZE].unlock(static_cast<uint8_t>(index%SLANG_PAGE_SIZE));
}
void runtime::VMemory::free(uint32_t index)
{
    std::lock_guard malloc_lock(malloc_mtx);
    std::lock_guard page_lock(pages_mtx);
    if (index/SLANG_PAGE_SIZE>=pages.size())return;
    pages[index/SLANG_PAGE_SIZE].free(static_cast<uint8_t>(index%SLANG_PAGE_SIZE));
}
bool runtime::VMemory::is_lock(uint32_t index)
{
    std::lock_guard lock(pages_mtx);
    if (index/SLANG_PAGE_SIZE>=pages.size())return false;
    return pages[index/SLANG_PAGE_SIZE].is_lock(static_cast<uint8_t>(index%SLANG_PAGE_SIZE));
}
void runtime::VMemory::free(uint32_t start, uint32_t end)
{
    std::lock_guard malloc_lock(malloc_mtx);
    std::lock_guard page_lock(pages_mtx);
    for (uint32_t index=start;index<end;index++)
    {
        if (index/SLANG_PAGE_SIZE>=pages.size())continue;
        pages[index/SLANG_PAGE_SIZE].free(static_cast<uint8_t>(index%SLANG_PAGE_SIZE));
    }
}
bool runtime::VMemory::slot_use(uint32_t index)
{
    const uint32_t page_index=index/SLANG_PAGE_SIZE;
    if (page_index>=pages.size())return false;
    return pages[page_index].use()&&pages[page_index].use(static_cast<uint8_t>(index%SLANG_PAGE_SIZE));
}
void runtime::VMemory::ensure_unlocked(uint32_t slots)
{
    const uint32_t page_num=slots/SLANG_PAGE_SIZE+(slots%SLANG_PAGE_SIZE?1:0);
    while (pages.size()<page_num)
        pages.emplace_back(0);
}
runtime::Runtime::Runtime(uint32_t _id,uint32_t _frame,uint32_t _block, Runtime* extends, Manage* _father)
{
    id=_id;
    frame.frame=_frame;
    frame.block=_block;
    frame.pc=0;
    _stop=false;
    parent=extends;
    father=_father;
}
runtime::Runtime::~Runtime()=default;
uint32_t runtime::Runtime::real_index(uint32_t index)
{
    if (thread_only.contains(index))return thread_only[index];
    if (parent==nullptr)return index;
    return parent->real_index(index);
}
data::Coro worker(runtime::Runtime* rt)
{
    while (!rt->_stop)
    {
        auto* _ins=rt->father->get(rt->frame.block);
        if (_ins==nullptr)break;
        if (rt->frame.pc<0||_ins->size()<=static_cast<std::size_t>(rt->frame.pc))
        {
            if (rt->frame_stack.empty())break;
            rt->frame=rt->frame_stack.top();
            rt->frame_stack.pop();
            continue;
        }
        auto& ins=_ins->at(rt->frame.pc);
        co_await data::scheduler().wait_until([&]
        {
            return ins.cond(rt,ins.param1,ins.param2,ins.param3);
        });
        ++rt->frame.pc;
        ins.lock(rt,ins.param1,ins.param2,ins.param3);
        ins.ins(rt,ins.param1,ins.param2,ins.param3);
        ins.free(rt,ins.param1,ins.param2,ins.param3);
        data::scheduler().notify_all();
    }
    rt->father->finish();
    co_return;
}
void runtime::Runtime::stop()
{
    _stop=true;
}
void runtime::Runtime::start()
{
    data::scheduler().spawn(worker(this));
}
runtime::Manage::Manage(const std::unordered_map<uint32_t, std::vector<instruction_task>>& ins,uint32_t base)
{
    code=ins;
    memory.base=base==0?1:base;
}
runtime::Manage::~Manage()=default;
std::vector<runtime::instruction_task>* runtime::Manage::get(uint32_t id)
{
    if (code.contains(id))return &code[id];
    return nullptr;
}
void runtime::Manage::malloc(uint32_t block,uint32_t frame,Runtime* extends)
{
    std::lock_guard lock(runtime_mtx);
    const uint32_t id=this->runtime_max.fetch_add(1);
    runtime[id]=Runtime(id,frame,block,extends,this);
    if (extends!=nullptr)
        for (auto& [slot,parent_slot]:extends->thread_only)
        {
            const uint32_t fresh=memory.malloc(1);
            memory[fresh]=memory[parent_slot];
            runtime[id].thread_only[slot]=fresh;
        }
    ++live;
    runtime[id].start();
}
void runtime::Manage::start()
{
    malloc(0,0,nullptr);
    std::unique_lock lock(done_mtx);
    done_cv.wait(lock,[&]
    {
        return live.load()==0;
    });
}
void runtime::Manage::finish()
{
    --live;
    done_cv.notify_all();
}
void runtime::Manage::stop()
{
    std::lock_guard lock(runtime_mtx);
    for (auto& i:runtime)
        i.second.stop();
}