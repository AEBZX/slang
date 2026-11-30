#include "../main.h"

runtime::VMemoryPage::VMemoryPage()
{
    page_use=false;
}
runtime::VMemoryPage::VMemoryPage(int use_num)
{
    page_use = true;
    for (int i = 0; i < use_num; i++)
        _use[i] = true;
    for (int i = 0; i < SLANG_PAGE_SIZE; i++)
        _lock[i] = false;
    for (auto& i : data)
        i.null = true;
}

runtime::VMemoryPage::~VMemoryPage() = default;
void runtime::VMemoryPage::free()
{
    page_use = false;
    _use.reset();
    _lock.reset();
    for (auto& i : data)
        i.null = true;
}

void runtime::VMemoryPage::free(uint8_t index)
{
    _use[index] = false;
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
    if (is_lock(index))return false;
    _lock[index] = true;
    return true;
}

bool runtime::VMemoryPage::is_lock(uint8_t index)
{
    return _lock[index];
}

void runtime::VMemoryPage::unlock(uint8_t index)
{
    _lock[index] = false;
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
    uint32_t page_index=index/SLANG_PAGE_SIZE;
    uint32_t data_index=index%SLANG_PAGE_SIZE;
    if (!pages[page_index].use(data_index))malloc(page_index);
    return pages[page_index][data_index];
}
uint32_t runtime::VMemory::malloc(uint32_t size)
{
    uint32_t ret=-1;
    std::lock_guard lock(malloc_mtx);
    if (size==1)
    {
        uint32_t block_offset=0;
        for (auto& i : pages)
        {
            //优先填充碎片
            if (!i.use())continue;
            if (i.use()&&i.all_use())continue;
            for (uint8_t index=0;index<SLANG_PAGE_SIZE;index++)
                if (!i.use(index))
                {
                    pages[block_offset].malloc(index);
                    ret=block_offset*SLANG_PAGE_SIZE+index;
                    goto ret;
                }
            block_offset++;
        }
    }
    {
        uint32_t need_page_num=size/SLANG_PAGE_SIZE+(size%SLANG_PAGE_SIZE?1:0);
        uint32_t start=-1;
        uint32_t page=0;
        uint32_t index=0;
        //是否有足够的连续空闲页
        for (auto& i:pages)
        {
            if (!i.use())
            {
                if (start==-1)start=index;
                page++;
                if (page==need_page_num)goto malloc;
                goto end;
            }
            if (i.use())
            {
                start=-1;
                page=0;
            }
            end:
            index++;
        }
        //此时page是末尾空闲页且页数不够,申请新页
        start=index+need_page_num-page;
        page=need_page_num;
        malloc:
        for (uint32_t i=start;i<start+page;i++)
        {
            pages[i]=VMemoryPage(i==start+page-1?size%SLANG_PAGE_SIZE:SLANG_PAGE_SIZE);
        }
        ret=start*SLANG_PAGE_SIZE;
    }
    ret:
    return ret;
}
void runtime::VMemory::lock(uint32_t index)
{
    uint32_t page_index=index/SLANG_PAGE_SIZE;
    uint32_t data_index=index%SLANG_PAGE_SIZE;
    pages[page_index].lock(data_index);
}
void runtime::VMemory::unlock(uint32_t index)
{
    uint32_t page_index=index/SLANG_PAGE_SIZE;
    uint32_t data_index=index%SLANG_PAGE_SIZE;
    pages[page_index].unlock(data_index);
}
void runtime::VMemory::free(uint32_t index)
{
    uint32_t page_index=index/SLANG_PAGE_SIZE;
    uint32_t data_index=index%SLANG_PAGE_SIZE;
    pages[page_index].free(data_index);
}
bool runtime::VMemory::is_lock(uint32_t index)
{
    uint32_t page_index=index/SLANG_PAGE_SIZE;
    uint32_t data_index=index%SLANG_PAGE_SIZE;
    return pages[page_index].is_lock(data_index);
}
void runtime::VMemory::free(uint32_t start, uint32_t end)
{
    //分成整页
    uint32_t start_block = start / SLANG_PAGE_SIZE;
    uint32_t end_block = end / SLANG_PAGE_SIZE;
    for (uint32_t i=start_block;i<=end_block;i++)
    {
        pages[i].free();
    }
    //残余的也释放掉
    for (uint32_t i=start;i<start_block*SLANG_PAGE_SIZE;i++)
        free(i);
    for (uint32_t i=end_block*SLANG_PAGE_SIZE;i<=end;i++)
        free(i);
}
runtime::Runtime::Runtime(uint32_t _id,uint32_t _frame,uint32_t _block, Runtime* extends, Manage* _father)
{
    id=_id;
    if (extends!=nullptr)
    {
        stack=extends->stack;
        out=extends->out;
        frame.frame=_frame;
        frame.block=_block;
    }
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
    auto* _ins=rt->father->get(rt->frame.block);
    for (int i=0;i<_ins->size();i++)
    {
        auto& ins=_ins->at(i);
        if (rt->_stop)co_return;
        co_await data::scheduler().wait_until([&]
        {
            return ins.cond(rt,ins.param1,ins.param2,ins.param3);
        });
        ins.lock(rt,ins.param1,ins.param2,ins.param3);
        ins.ins(rt,ins.param1,ins.param2,ins.param3);
        ins.free(rt,ins.param1,ins.param2,ins.param3);
        data::scheduler().notify_all();
    }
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
runtime::Manage::Manage(const std::unordered_map<uint32_t, std::vector<instruction_task>>& ins)
{
    code=ins;
}
runtime::Manage::~Manage()=default;
std::vector<runtime::instruction_task>* runtime::Manage::get(uint32_t id)
{
    if (code.contains(id))return &code[id];
    return nullptr;
}
void runtime::Manage::malloc(uint32_t block,uint32_t frame,Runtime* extends)
{
    runtime[this->runtime_max.load()]=Runtime(this->runtime_max.fetch_add(1),frame,block,extends,this);
    runtime[this->runtime_max.load()-1].start();
}
void runtime::Manage::start()
{
    malloc(0,0,nullptr);
}
void runtime::Manage::stop()
{
    for (auto& i:runtime)
    {
        i.second.stop();
    }
}