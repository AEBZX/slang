#include "instruction.h"
INSTRUCTION_TWO_PARAM(jmp,{
    rt->frame.block=reg_data(p1).value;
    rt->frame.frame=reg_data(p2).value;
})
INSTRUCTION_TWO_PARAM(call,{
    rt->frame_stack.push(rt->frame);
    rt->frame.block=reg_data(p1).value;
    rt->frame.frame=reg_data(p2).value;
})
INSTRUCTION_TWO_PARAM(thread,{
    rt->father->malloc(reg_data(p1).value,reg_data(p1).value,rt);
})
INSTRUCTION_THREE_PARAM(jz,{
    if (reg_data(p3).value==1)
    {
        rt->frame.block=reg_data(p1).value;
        rt->frame.frame=reg_data(p2).value;
    }
})
INSTRUCTION_THREE_PARAM(cz,{
    if (reg_data(p3).value==0)
    {
        rt->frame_stack.push(rt->frame);
        rt->frame.block=reg_data(p1).value;
        rt->frame.frame=reg_data(p2).value;
    }
})
INSTRUCTION_THREE_PARAM(tz,{
    if (reg_data(p3).value==0)
        rt->father->malloc(reg_data(p1).value,reg_data(p1).value,rt);
})
INSTRUCTION_ONE_PARAM(ret,{
    bool next_int_kill=false;
    while (true)
    {
        if (next_int_kill)
        {
            rt->int_register=false;
        }
        if (rt->frame_stack.empty())
        {
            rt->stop();
            return;
        }
        data::runtime_data tmp=rt->frame_stack.top();
        rt->frame_stack.pop();
        if (rt->frame_stack.size()==rt->halt.frame_stack.size())
        {
            next_int_kill=true;
        }
        if (tmp.frame==reg_data(p1).value)
            break;
    }
})
INSTRUCTION_ONE_PARAM(int_register,{
    rt->halt.frame_stack=rt->frame_stack;
    rt->halt.frame=rt->frame;
    rt->halt.block=reg_data(p1).value;
    rt->int_register=true;
})
INSTRUCTION_ONE_PARAM(int,{
    if (!rt->int_register)rt->stop();
    rt->throw_data=reg_data(p1);
    rt->frame_stack=rt->halt.frame_stack;
    rt->frame=rt->halt.frame;
    rt->frame_stack.push(rt->frame);
    rt->frame.block=rt->halt.block;
    rt->frame.frame=0;
})
INSTRUCTION_ONE_PARAM(int_get,{
    deep_copy(rt,reg_data(p1),rt->throw_data);
})
void init_control()
{
    register_three_param(jz,COMMAND_ID_OFFSET(4))
    register_three_param(cz,COMMAND_ID_OFFSET(5))
    register_three_param(tz,COMMAND_ID_OFFSET(6))
    register_two_param(jmp,COMMAND_ID_OFFSET(7))
    register_two_param(call,COMMAND_ID_OFFSET(8))
    register_two_param(thread,COMMAND_ID_OFFSET(9))
    register_one_param(ret,COMMAND_ID_OFFSET(10))
    register_one_param(int,COMMAND_ID_OFFSET(18))
    register_one_param(int_register,COMMAND_ID_OFFSET(19))
    register_one_param(int_get,COMMAND_ID_OFFSET(20))
}