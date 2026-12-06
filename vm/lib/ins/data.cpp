#include "instruction.h"
INSTRUCTION_TWO_PARAM(mov,{
    if (p2_is_value)
        deep_copy(rt,reg_data(_slot_i(p1)),reg_data(p2_at));
    else
        set_scalar(rt,reg_data(_slot_i(p1)),p2);
})
INSTRUCTION_TWO_PARAM(ref,{
    reg_data(_slot_i(p1))=reg_data(_slot_i(p2));
})
INSTRUCTION_TWO_PARAM(alloc,{
    set_scalar(rt,reg_data(_slot_i(p1)),static_cast<int>(rt->father->memory.malloc(static_cast<uint32_t>(p2))));
})
INSTRUCTION_ONE_PARAM(thread_only,{
    for (auto& [id,runtime]:rt->father->runtime)
        if (!runtime.thread_only.contains(static_cast<uint32_t>(p1)))
        {
            const uint32_t fresh=rt->father->memory.malloc(1);
            rt->father->memory[fresh]=rt->father->memory[rt->real_index(p1)];
            runtime.thread_only[p1]=fresh;
        }
})
INSTRUCTION_TWO_PARAM(delete,{
    rt->father->memory.free(static_cast<uint32_t>(p1),static_cast<uint32_t>(p1+p2));
})
INSTRUCTION_ONE_PARAM(push,{
    if (p1_is_value)
        rt->stack.push(reg_data(p1_at));
    else
        rt->stack.push(reg_data(_slot_i(p1)));
})
INSTRUCTION_ONE_PARAM(pop,{
    if (rt->stack.empty())return;
    reg_data(_slot_i(p1))=rt->stack.top();
    rt->stack.pop();
})
INSTRUCTION_THREE_PARAM(offset_set,{
    auto& obj=reg_data(_slot_i(p1));
    const uint32_t index=static_cast<uint32_t>(p2);
    obj.null=false;
    if (!obj.offset.contains(index))
        obj.offset[index]=rt->father->memory.malloc(1);
    deep_copy(rt,rt->father->memory[obj.offset[index]],reg_data(_slot_i(p3)));
})
INSTRUCTION_THREE_PARAM(offset_get,{
    auto& obj=reg_data(_slot_i(p2));
    const uint32_t index=static_cast<uint32_t>(p3);
    if (!obj.offset.contains(index))
    {
        set_null(reg_data(_slot_i(p1)));
        return;
    }
    auto& stored=rt->father->memory[obj.offset[index]];
    if(stored.offset.table==nullptr)stored.offset.ensure();
    reg_data(_slot_i(p1))=stored;
})
INSTRUCTION_THREE_PARAM(offset_addr,{
    auto& obj=reg_data(_slot_i(p2));
    const uint32_t index=static_cast<uint32_t>(p3);
    obj.null=false;
    if (!obj.offset.contains(index))
        obj.offset[index]=rt->father->memory.malloc(1);
    set_scalar(rt,reg_data(_slot_i(p1)),obj.offset[index]);
})
void init_data()
{
    register_two_param(mov,COMMAND_ID_OFFSET(0))
    register_two_param(ref,COMMAND_ID_OFFSET(1))
    register_two_param(alloc,COMMAND_ID_OFFSET(2))
    register_one_param(thread_only,COMMAND_ID_OFFSET(3))
    register_two_param(delete,COMMAND_ID_OFFSET(17))
    register_one_param(push,COMMAND_ID_OFFSET(11))
    register_one_param(pop,COMMAND_ID_OFFSET(12))
    register_three_param(offset_set,COMMAND_ID_OFFSET(13))
    register_three_param(offset_get,COMMAND_ID_OFFSET(14))
    register_three_param(offset_addr,COMMAND_ID_OFFSET(44))
}
