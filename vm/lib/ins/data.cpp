#include "instruction.h"
INSTRUCTION_TWO_PARAM(mov,{
    if (p2_is_value)
        deep_copy(rt,reg_data(p1),reg_data(param2));
    else
        set_scalar(rt,reg_data(p1),p2);
})
INSTRUCTION_TWO_PARAM(ref,{
    deep_copy(rt,reg_data(p1),reg_data(p2));
})
INSTRUCTION_TWO_PARAM(alloc,{
    set_scalar(rt,reg_data(p1),static_cast<int>(rt->father->memory.malloc(static_cast<uint32_t>(p2))));
})
INSTRUCTION_ONE_PARAM(thread_only,{
    for (auto& [id,runtime]:rt->father->runtime)
        if (!runtime.thread_only.contains(static_cast<uint32_t>(p1)))
            runtime.thread_only[p1]=rt->father->memory.malloc(1);
})
INSTRUCTION_TWO_PARAM(delete,{
    rt->father->memory.free(static_cast<uint32_t>(p1),static_cast<uint32_t>(p1+p2));
})
INSTRUCTION_ONE_PARAM(push,{
    if (p1_is_value)
    {
        data::reg src;
        src.null=false;
        src.value=p1;
        rt->stack.push(src);
    }
    else
        rt->stack.push(reg_data(p1));
})
INSTRUCTION_ONE_PARAM(pop,{
    if (rt->stack.empty())return;
    deep_copy(rt,reg_data(p1),rt->stack.top());
    rt->stack.pop();
})
INSTRUCTION_THREE_PARAM(offset_set,{
    auto& obj=reg_data(p1);
    const uint32_t index=static_cast<uint32_t>(p2);
    if (!obj.offset.contains(index))
        obj.offset[index]=rt->father->memory.malloc(1);
    auto& dst=rt->father->memory[obj.offset[index]];
    if (p3_is_value)
        deep_copy(rt,dst,reg_data(param3));
    else
        set_scalar(rt,dst,p3);
})
INSTRUCTION_THREE_PARAM(offset_get,{
    auto& obj=reg_data(p2);
    const uint32_t index=static_cast<uint32_t>(p3);
    if (!obj.offset.contains(index))return;
    deep_copy(rt,reg_data(p1),rt->father->memory[obj.offset[index]]);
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
}
