#include "instruction.h"
INSTRUCTION_TWO_PARAM(mov, {
    deep_copy(rt,reg_data(p1),reg_data(p2));
})
INSTRUCTION_TWO_PARAM(ref,{
    deep_copy(rt,reg_data(p1),reg_data(reg_data(p2).value));
})
INSTRUCTION_TWO_PARAM(alloc,{
    reg_data(p1).value=rt->father->memory.malloc(reg_data(p2).value);
})
INSTRUCTION_ONE_PARAM(thread_only,{
    for (auto& [id,runtime]:rt->father->runtime)
    {
        runtime.thread_only[p1]=rt->father->memory.malloc(1);
    }
})
INSTRUCTION_TWO_PARAM(delete,{
    rt->father->memory.free(reg_data(p1).value,reg_data(p1).value+reg_data(p2).value);
})
INSTRUCTION_ONE_PARAM(push,{
    rt->stack.push(reg_data(p1));
})
INSTRUCTION_ONE_PARAM(pop,{
    deep_copy(rt,reg_data(p1),rt->stack.top());
})
INSTRUCTION_THREE_PARAM(offset_set,{
    if (!reg_data(p1).offset.contains(reg_data(p2).value))
        reg_data(p1).offset[reg_data(p2).value]=rt->father->memory.malloc(1);
    deep_copy(rt,reg_data(reg_data(p1).offset[reg_data(p2).value]),reg_data(p3))    ;
})
INSTRUCTION_THREE_PARAM(offset_get,{
    if (reg_data(p1).offset.contains(reg_data(p2).value))
        deep_copy(rt,reg_data(p3),reg_data(reg_data(p1).offset[reg_data(p2).value]));
})
void init_data()
{
}