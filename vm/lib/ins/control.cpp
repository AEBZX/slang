#include "instruction.h"
INSTRUCTION_TWO_PARAM(jmp,{
    rt->frame.block=p1;
    rt->frame.frame=p2;
    rt->frame.pc=0;
})
INSTRUCTION_TWO_PARAM(call,{
    rt->frame_stack.push(rt->frame);
    rt->frame.block=p1;
    rt->frame.frame=p2;
    rt->frame.pc=0;
})
INSTRUCTION_TWO_PARAM(thread,{
    rt->father->malloc(static_cast<uint32_t>(p1),static_cast<uint32_t>(p2),rt);
})
INSTRUCTION_THREE_PARAM(jz,{
    if (reg_data(_slot_i(p3)).value==1)
    {
        rt->frame.block=p1;
        rt->frame.frame=p2;
        rt->frame.pc=0;
    }
})
INSTRUCTION_THREE_PARAM(cz,{
    if (reg_data(_slot_i(p3)).value==1)
    {
        //frame=0 是块级跳转,frame=1 才当调用压栈
        if (p2!=0)rt->frame_stack.push(rt->frame);
        rt->frame.block=p1;
        rt->frame.frame=p2;
        rt->frame.pc=0;
    }
})
INSTRUCTION_THREE_PARAM(tz,{
    if (reg_data(_slot_i(p3)).value==1)
        rt->father->malloc(static_cast<uint32_t>(p1),static_cast<uint32_t>(p2),rt);
})
INSTRUCTION_ONE_PARAM(ret,{
    if (rt->frame_stack.empty())
    {
        rt->stop();
        return;
    }
    rt->frame=rt->frame_stack.top();
    rt->frame_stack.pop();
    if (rt->int_register&&rt->frame_stack.size()<rt->halt.frame_stack.size())
        rt->int_register=false;
})
INSTRUCTION_ONE_PARAM(int_register,{
    rt->halt.frame_stack=rt->frame_stack;
    rt->halt.frame=rt->frame;
    rt->halt.block=p1;
    rt->int_register=true;
})
INSTRUCTION_ONE_PARAM(int,{
    if (!rt->int_register)rt->stop();
    deep_copy(rt,rt->throw_data,reg_data(_slot_i(p1)));
    rt->frame_stack=rt->halt.frame_stack;
    rt->frame=rt->halt.frame;
    rt->frame_stack.push(rt->frame);
    rt->frame.block=rt->halt.block;
    rt->frame.frame=0;
    rt->frame.pc=0;
})
INSTRUCTION_ONE_PARAM(int_get,{
    deep_copy(rt,reg_data(_slot_i(p1)),rt->throw_data);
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
