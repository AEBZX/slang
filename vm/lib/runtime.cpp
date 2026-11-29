#include "../main.h"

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

runtime::VMemory::VMemory()=default;
runtime::VMemory::~VMemory()=default;
data::reg& runtime::VMemory::operator[](uint32_t index)
{
    uint32_t page_index=index/SLANG_PAGE_SIZE;
    uint32_t data_index=index%SLANG_PAGE_SIZE;
    if (!pages[page_index].use(data_index))malloc(page_index);
    return pages[page_index][data_index];
}
unsigned long long runtime::VMemory::malloc(uint32_t size)
{
    //分配的页数
    uint32_t page_num=size/SLANG_PAGE_SIZE;
    if (size%SLANG_PAGE_SIZE)page_num++;
}
