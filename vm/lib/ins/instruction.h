#ifndef INSTRUCTION_H
#define INSTRUCTION_H
#include "../../main.h"
#define _reg(A,B) int A=B;
#define _value(A) rt->father->memory[A].value
#define _nolock(A) !rt->father->memory.is_lock(A)
#define _lock(A) rt->father->memory.lock(A);
#define _free(A) rt->father->memory.unlock(A);
#define _head (runtime::Runtime* rt,const int param1,const int param2,const int param3)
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
#endif