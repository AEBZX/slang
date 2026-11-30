#ifndef INSTRUCTION_H
#define INSTRUCTION_H
#include "../../main.h"
#define reg_data(A) rt->father->memory[A]
#define _reg(A,B) int A=rt->real_index(B);
#define _value(A) rt->father->memory[rt->real_index(A)].value
#define _nolock(A) !rt->father->memory.is_lock(rt->real_index(A))
#define _lock(A) rt->father->memory.lock(rt->real_index(A));
#define _free(A) rt->father->memory.unlock(rt->real_index(A));
#define _head (runtime::Runtime* rt,int param1,int param2,int param3)
#define register(A,B,C) {\
    instruction::run_table[B]=A##_##C;\
    instruction::lock_table[B]=A##_lock_##C;\
    instruction::cond_table[B]=A##_cond_##C;\
    instruction::free_table[B]=A##_free_##C;\
}
#define register_no_param(A,B) {\
    register(A,B,)\
}
#define register_one_param(A,B){\
    register(A,B,reg)\
    register(A,B+1,value)\
}
#define register_two_param(A,B){\
    register(A,B,reg_reg)\
    register(A,B+1,reg_value)\
    register(A,B+2,value_reg)\
    register(A,B+3,value_value)\
}
#define register_three_param(A,B){\
    register(A,B,reg_reg_reg)\
    register(A,B+1,reg_reg_value)\
    register(A,B+2,reg_value_reg)\
    register(A,B+3,reg_value_value)\
    register(A,B+4,value_reg_reg)\
    register(A,B+5,value_reg_value)\
    register(A,B+6,value_value_reg)\
    register(A,B+7,value_value_value)\
}
inline uint32_t offset_num(runtime::Runtime* rt,data::reg& dst)
{
    if (dst.offset.empty())return 0;
    uint32_t ret=dst.offset.size();
    for (auto& [key,value]:dst.offset)
        ret+=offset_num(rt,reg_data(rt->real_index(value)));
    return ret;
}
inline void copy_offset(runtime::Runtime* rt,data::reg& src,data::reg& dst,uint32_t& index)
{
    src.value=dst.value;
    if (dst.offset.empty())return;
    for (auto& [key,value]:dst.offset)
    {
        src.offset[key]=index;
        copy_offset(rt,reg_data(index),reg_data(value),index);
        index++;
    }
}
void deep_copy(runtime::Runtime* rt,data::reg& src,data::reg& dst)
{
    //free掉之前src绑定的offset
    for (auto& [key,value]:src.offset)
        rt->father->memory.free(value);
    if (dst.null)
    {
        src.null=true;
    }
    uint32_t need_memory=offset_num(rt,dst);
    if (need_memory==0)
    {
        src.value=dst.value;
        return;
    }
    uint32_t start=rt->father->memory.malloc(need_memory);
    copy_offset(rt,src,dst,start);
}
bool deep_cmp(runtime::Runtime* rt,data::reg& left,data::reg& right)
{
    if (left.null!=right.null)return false;
    if (left.null&&right.null)return true;
    if (left.offset.size()!=right.offset.size())return false;
    if (left.offset.size()==right.offset.size()==0&&left.value==right.value)return true;
    for (auto& [key,value]:left.offset)
    {
        if (right.offset.find(key)==right.offset.end())return false;
        if (!deep_cmp(rt,reg_data(value),reg_data(right.offset[key])))return false;
    }
    return true;
}
#define INSTRUCTION_NO_PARAM(A,...) void A##_ _head\
    {\
        __VA_ARGS__\
    }\
    bool A##_cond _head{\
        return true;\
    }\
    void A##_lock _head\
    {\
    }\
    void A##_free _head\
    {\
    }
#define INSTRUCTION_ONE_PARAM(A,...) void A##_reg _head\
    {\
        _reg(p1,param1)\
        __VA_ARGS__\
    }\
    void A##_value _head\
    {\
        int p1=_value(param1);\
        __VA_ARGS__\
    }\
    bool A##_cond_reg _head{\
        return _nolock(param1);\
    }\
    void A##_lock_reg _head\
    {\
        _lock(param1)\
    }\
    void A##_free_reg _head\
    {\
        _free(param1)\
    }\
    bool A##_cond_value _head{\
        return _nolock(param1)&&_nolock(_value(param1));\
    }\
    void A##_lock_value _head\
    {\
        _lock(param1)\
        _lock(_value(param1))\
    }\
    void A##_free_value _head\
    {\
        _free(param1)\
        _free(_value(param1))\
    }
#define INSTRUCTION_TWO_PARAM(A,...) void A##_reg_reg _head\
    {\
        _reg(p1,param1)\
        _reg(p2,param2)\
        __VA_ARGS__\
    }\
    void A##_reg_value _head\
    {\
        _reg(p1,param1)\
        int p2=_value(param2);\
        __VA_ARGS__\
    }\
    void A##_value_reg _head\
    {\
        int p1=_value(param1);\
        _reg(p2,param2)\
        __VA_ARGS__\
    }\
    void A##_value_value _head\
    {\
        int p1=_value(param1);\
        int p2=_value(param2);\
        __VA_ARGS__\
    }\
    bool A##_cond_reg_reg _head{\
        return _nolock(param1)&&_nolock(param2);\
    }\
    void A##_lock_reg_reg _head\
    {\
        _lock(param1)\
        _lock(param2)\
    }\
    void A##_free_reg_reg _head\
    {\
        _free(param1)\
        _free(param2)\
    }\
    bool A##_cond_reg_value _head{\
        return _nolock(param1)&&_nolock(param2)&&_nolock(_value(param2));\
    }\
    void A##_lock_reg_value _head\
    {\
        _lock(param1)\
        _lock(param2)\
        _lock(_value(param2))\
    }\
    void A##_free_reg_value _head\
    {\
        _free(param1)\
        _free(param2)\
        _free(_value(param2))\
    }\
    bool A##_cond_value_reg _head{\
        return _nolock(param1)&&_nolock(_value(param1))&&_nolock(param2);\
    }\
    void A##_lock_value_reg _head\
    {\
        _lock(param1)\
        _lock(_value(param1))\
        _lock(param2)\
    }\
    void A##_free_value_reg _head\
    {\
        _free(param1)\
        _free(_value(param1))\
        _free(param2)\
    }\
    bool A##_cond_value_value _head{\
        return _nolock(param1)&&_nolock(_value(param1))&&_nolock(param2)&&_nolock(_value(param2));\
    }\
    void A##_lock_value_value _head\
    {\
        _lock(param1)\
        _lock(_value(param1))\
        _lock(param2)\
        _lock(_value(param2))\
    }\
    void A##_free_value_value _head\
    {\
        _free(param1)\
        _free(_value(param1))\
        _free(param2)\
        _free(_value(param2))\
    }
#define INSTRUCTION_THREE_PARAM(A,...) void A##_reg_reg_reg _head\
    {\
        _reg(p1,param1)\
        _reg(p2,param2)\
        _reg(p3,param3)\
        __VA_ARGS__\
    }\
    void A##_reg_reg_value _head\
    {\
        _reg(p1,param1)\
        _reg(p2,param2)\
        int p3=_value(param3);\
        __VA_ARGS__\
    }\
    void A##_reg_value_reg _head\
    {\
        _reg(p1,param1)\
        int p2=_value(param2);\
        _reg(p3,param3)\
        __VA_ARGS__\
    }\
    void A##_reg_value_value _head\
    {\
        _reg(p1,param1)\
        int p2=_value(param2);\
        int p3=_value(param3);\
        __VA_ARGS__\
    }\
    void A##_value_reg_reg _head\
    {\
        int p1=_value(param1);\
        _reg(p2,param2)\
        _reg(p3,param3)\
        __VA_ARGS__\
    }\
    void A##_value_reg_value _head\
    {\
        int p1=_value(param1);\
        _reg(p2,param2)\
        int p3=_value(param3);\
        __VA_ARGS__\
    }\
    void A##_value_value_reg _head\
    {\
        int p1=_value(param1);\
        int p2=_value(param2);\
        _reg(p3,param3)\
        __VA_ARGS__\
    }\
    void A##_value_value_value _head\
    {\
        int p1=_value(param1);\
        int p2=_value(param2);\
        int p3=_value(param3);\
        __VA_ARGS__\
    }\
    bool A##_cond_reg_reg_reg _head{\
        return _nolock(param1)&&_nolock(param2)&&_nolock(param3);\
    }\
    void A##_lock_reg_reg_reg _head\
    {\
        _lock(param1)\
        _lock(param2)\
        _lock(param3)\
    }\
    void A##_free_reg_reg_reg _head\
    {\
        _free(param1)\
        _free(param2)\
        _free(param3)\
    }\
    bool A##_cond_reg_reg_value _head{\
        return _nolock(param1)&&_nolock(param2)&&_nolock(param3)&&_nolock(_value(param3));\
    }\
    void A##_lock_reg_reg_value _head\
    {\
        _lock(param1)\
        _lock(param2)\
        _lock(param3)\
        _lock(_value(param3))\
    }\
    void A##_free_reg_reg_value _head\
    {\
        _free(param1)\
        _free(param2)\
        _free(param3)\
        _free(_value(param3))\
    }\
    bool A##_cond_reg_value_reg _head{\
        return _nolock(param1)&&_nolock(param2)&&_nolock(_value(param2))&&_nolock(param3);\
    }\
    void A##_lock_reg_value_reg _head\
    {\
        _lock(param1)\
        _lock(param2)\
        _lock(_value(param2))\
        _lock(param3)\
    }\
    void A##_free_reg_value_reg _head\
    {\
        _free(param1)\
        _free(param2)\
        _free(_value(param2))\
        _free(param3)\
    }\
    bool A##_cond_reg_value_value _head{\
        return _nolock(param1)&&_nolock(param2)&&_nolock(_value(param2))&&_nolock(param3)&&_nolock(_value(param3));\
    }\
    void A##_lock_reg_value_value _head\
    {\
        _lock(param1)\
        _lock(param2)\
        _lock(_value(param2))\
        _lock(param3)\
        _lock(_value(param3))\
    }\
    void A##_free_reg_value_value _head\
    {\
        _free(param1)\
        _free(param2)\
        _free(_value(param2))\
        _free(param3)\
        _free(_value(param3))\
    }\
    bool A##_cond_value_reg_reg _head{\
        return _nolock(param1)&&_nolock(_value(param1))&&_nolock(param2)&&_nolock(param3);\
    }\
    void A##_lock_value_reg_reg _head\
    {\
        _lock(param1)\
        _lock(_value(param1))\
        _lock(param2)\
        _lock(param3)\
    }\
    void A##_free_value_reg_reg _head\
    {\
        _free(param1)\
        _free(_value(param1))\
        _free(param2)\
        _free(param3)\
    }\
    bool A##_cond_value_reg_value _head{\
        return _nolock(param1)&&_nolock(_value(param1))&&_nolock(param2)&&_nolock(param3)&&_nolock(_value(param3));\
    }\
    void A##_lock_value_reg_value _head\
    {\
        _lock(param1)\
        _lock(_value(param1))\
        _lock(param2)\
        _lock(param3)\
        _lock(_value(param3))\
    }\
    void A##_free_value_reg_value _head\
    {\
        _free(param1)\
        _free(_value(param1))\
        _free(param2)\
        _free(param3)\
        _free(_value(param3))\
    }\
    bool A##_cond_value_value_reg _head{\
        return _nolock(param1)&&_nolock(_value(param1))&&_nolock(param2)&&_nolock(_value(param2))&&_nolock(param3);\
    }\
    void A##_lock_value_value_reg _head\
    {\
        _lock(param1)\
        _lock(_value(param1))\
        _lock(param2)\
        _lock(_value(param2))\
        _lock(param3)\
    }\
    void A##_free_value_value_reg _head\
    {\
        _free(param1)\
        _free(_value(param1))\
        _free(param2)\
        _free(_value(param2))\
        _free(param3)\
    }\
    bool A##_cond_value_value_value _head{\
        return _nolock(param1)&&_nolock(_value(param1))&&_nolock(param2)&&_nolock(_value(param2))&&_nolock(param3)&&_nolock(_value(param3));\
    }\
    void A##_lock_value_value_value _head\
    {\
        _lock(param1)\
        _lock(_value(param1))\
        _lock(param2)\
        _lock(_value(param2))\
        _lock(param3)\
        _lock(_value(param3))\
    }\
    void A##_free_value_value_value _head\
    {\
        _free(param1)\
        _free(_value(param1))\
        _free(param2)\
        _free(_value(param2))\
        _free(param3)\
        _free(_value(param3))\
    }
#define COMMAND_ID_OFFSET(ID) ID*8
void init_data();
void init_control();
void init_calculate();
inline void instruction::init()
{
    init_data();
    init_control();
    init_calculate();
}
#endif