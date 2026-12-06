import {BinaryDict, expr_set, is_lvalue, left_addr, slang_ir_factory, to_v} from './tool'
import {
    ALLOC,
    BINARY,
    BIT_NOT,
    CALL,
    CZ,
    HAddressExpr,
    HArgumentsExpr,
    HArrayExpr,
    HBinaryExpr,
    HBitNotExpr,
    HIdentifierExpr,
    HIndexExpr,
    HLambdaExpr,
    HNotExpr,
    HNullLiteral,
    HNumberLiteral,
    HPostDecrementExpr,
    HPostIncrementExpr,
    HPreDecrementExpr,
    HPreIncrementExpr,
    HReferenceExpr,
    HTernaryExpr,
    IRArgs,
    MOV,
    NOT,
    OFFSET_GET,
    OFFSET_SET,
    POP,
    PUSH,
    REF,
    ReferenceType,
    THREAD_ONLY
} from '../utils'

const G_Number:slang_ir_factory=(data:HNumberLiteral,tool,call)=>{
    tool.push(new MOV(tool.set_arg,IRArgs.reg(data.value)))
}
const G_Null:slang_ir_factory=(data:HNullLiteral,tool,call)=>{
    //null就是寄存器号为0的寄存器
    tool.push(new MOV(tool.set_arg,IRArgs.value(0)))
}
const G_IdentifierExpr:slang_ir_factory=(data:HIdentifierExpr,tool,call)=>{
    if(data.offset){
        const temp=tool.temp_alloc()
        tool.push(new BINARY('add',IRArgs.reg(temp),IRArgs.reg(data.name),IRArgs.value(tool.offset.get(tool.block_id))))
        tool.push(new REF(tool.set_arg,IRArgs.value(temp)))
        if(data.type instanceof ReferenceType&&data.type.t instanceof ReferenceType)
            tool.push(new REF(tool.set_arg,to_v(tool.set_arg)))
        return
    }
    if(data.catch_){
        const base=tool.temp_alloc()
        const address=tool.temp_alloc()
        tool.push(new BINARY('add',IRArgs.reg(base),
            IRArgs.value(tool.offset.get(tool.block_id)),IRArgs.reg(tool.catches.get(data.alloc_offset))))
        tool.push(new REF(IRArgs.reg(base),IRArgs.value(base)))
        tool.push(new BINARY('add',IRArgs.reg(address),IRArgs.value(base),IRArgs.reg(data.name)))
        tool.push(new REF(tool.set_arg,IRArgs.value(address)))
        if(data.type instanceof ReferenceType&&data.type.t instanceof ReferenceType)
            tool.push(new REF(tool.set_arg,to_v(tool.set_arg)))
        return
    }
    tool.push(new MOV(tool.set_arg,IRArgs.value(data.name)))
}
const G_ArrayExpr:slang_ir_factory=(data:HArrayExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const value_arg=IRArgs.reg(tool.temp_alloc())
    for(const [index,value] of data.elements.entries()){
        expr_set(value_arg,value,tool,call)
        tool.push(new OFFSET_SET(set_arg,IRArgs.reg(index),value_arg))
    }
}
const G_HLambdaExpr:slang_ir_factory=(data:HLambdaExpr,tool,call)=>{
    const param=tool.params
    const catches=tool.catches
    //在初始化把alloc的指针注册成线程唯一防止多线程乱飞
    tool.code.get(0).push(new THREAD_ONLY(IRArgs.reg(data.offset)))
    const id=tool.create()
    const now=tool.block_id
    tool.params=data.params
    tool.push(new MOV(tool.set_arg,IRArgs.reg(id)))
    tool.replace(id)
    tool.offset.set(tool.block_id,data.offset)
    tool.push(new ALLOC(IRArgs.reg(data.offset),IRArgs.reg(data.offset_max+data.catch_list.length)))
    const temp=tool.temp_alloc()
    const catch_map=new Map<number,number>()
    for(const [index,id] of data.catch_list.entries())
        catch_map.set(id, data.offset_max + index)
    tool.catches=catch_map
    //俘获捕获的内存
    for(const [index,id] of data.catch_list.entries()){
        tool.push(new BINARY('add',IRArgs.reg(temp),IRArgs.value(data.offset),IRArgs.reg(data.offset_max+index)))
        tool.push(new MOV(IRArgs.value(temp),IRArgs.value(id)))
    }
    //把参数都pop出来
    for(const i of [...data.params].reverse()){
        tool.push(new BINARY('add',IRArgs.reg(temp),IRArgs.reg(i),IRArgs.value(data.offset)))
        tool.push(new POP(IRArgs.value(temp)))
    }
    call(data.commands)
    tool.replace(now)
    tool.params=param
    tool.catches=catches
}
const G_IndexExpr:slang_ir_factory=(data:HIndexExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const offset=IRArgs.reg(tool.temp_alloc())
    const index=IRArgs.reg(tool.temp_alloc())
    expr_set(offset,data.target,tool,call)
    expr_set(index,data.index,tool,call)
    tool.push(new OFFSET_GET(set_arg,offset,to_v(index)))
}
const G_PostInc:slang_ir_factory=(data:HPostIncrementExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const old=IRArgs.reg(tool.temp_alloc())
    expr_set(old,data.target,tool,call)
    tool.push(new MOV(set_arg,to_v(old)))
    if(data.target instanceof HIndexExpr){
        const addr=IRArgs.reg(tool.temp_alloc())
        const index=IRArgs.reg(tool.temp_alloc())
        const next=IRArgs.reg(tool.temp_alloc())
        left_addr(addr,data.target.target,tool,call)
        expr_set(index,data.target.index,tool,call)
        tool.push(new BINARY('add',next,to_v(old),IRArgs.reg(1)))
        const target=data.target.target instanceof HIndexExpr?addr:to_v(addr)
        tool.push(new OFFSET_SET(target,to_v(index),next))
        return
    }
    const left_address=IRArgs.reg(tool.temp_alloc())
    left_addr(left_address,data.target,tool,call)
    tool.push(new BINARY('add',to_v(left_address),to_v(old),IRArgs.reg(1)))
}
const G_PostDec:slang_ir_factory=(data:HPostDecrementExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const expr=IRArgs.reg(tool.temp_alloc())
    expr_set(expr,data.target,tool,call)
    tool.push(new MOV(set_arg,to_v(expr)))
    const left_address=IRArgs.reg(tool.temp_alloc())
    left_addr(left_address,data.target,tool,call)
    tool.push(new BINARY('sub',to_v(left_address),to_v(expr),IRArgs.reg(1)))
}
const G_PreInc:slang_ir_factory=(data:HPreIncrementExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const old=IRArgs.reg(tool.temp_alloc())
    expr_set(old,data.target,tool,call)
    if(data.target instanceof HIndexExpr){
        const addr=IRArgs.reg(tool.temp_alloc())
        const index=IRArgs.reg(tool.temp_alloc())
        const next=IRArgs.reg(tool.temp_alloc())
        left_addr(addr,data.target.target,tool,call)
        expr_set(index,data.target.index,tool,call)
        tool.push(new BINARY('add',to_v(next),to_v(old),IRArgs.reg(1)))
        const target=data.target.target instanceof HIndexExpr?addr:to_v(addr)
        tool.push(new OFFSET_SET(target,to_v(index),next))
        tool.push(new MOV(set_arg,to_v(next)))
        return
    }
    const left_address=IRArgs.reg(tool.temp_alloc())
    left_addr(left_address,data.target,tool,call)
    tool.push(new BINARY('add',to_v(left_address),to_v(old),IRArgs.reg(1)))
    tool.push(new MOV(set_arg,to_v(old)))
}
const G_PreDec:slang_ir_factory=(data:HPreDecrementExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const expr=IRArgs.reg(tool.temp_alloc())
    expr_set(expr,data.target,tool,call)
    const left_address=IRArgs.reg(tool.temp_alloc())
    left_addr(left_address,data.target,tool,call)
    tool.push(new BINARY('sub',to_v(left_address),to_v(expr),IRArgs.reg(1)))
    tool.push(new MOV(set_arg,to_v(expr)))
}
const G_Arguments:slang_ir_factory=(data:HArgumentsExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const refs=data.args.length==data.refs.length?data.refs:[]
    tool.push(new PUSH(IRArgs.value(tool.offset.get(tool.block_id))))
    data.args.forEach((arg,index)=>{
        const temp=IRArgs.reg(tool.temp_alloc())
        if(refs[index]){
            if(is_lvalue(arg))left_addr(temp,arg,tool,call)
            else{
                const value=IRArgs.reg(tool.temp_alloc())
                expr_set(value,arg,tool,call)
                const holder=IRArgs.reg(tool.temp_alloc())
                tool.push(new ALLOC(holder,IRArgs.reg(1)))
                tool.push(new MOV(to_v(holder),to_v(value)))
                tool.push(new MOV(temp,to_v(holder)))
            }
        }else expr_set(temp,arg,tool,call)
        tool.push(new PUSH(IRArgs.value(temp.data as number)))
    })
    const target=IRArgs.reg(tool.temp_alloc())
    expr_set(target,data.target,tool,call)
    tool.push(new CALL(to_v(target),IRArgs.reg(1)))
    if(!data.void_ret)
        tool.push(new POP(set_arg))
    tool.push(new POP(IRArgs.reg(tool.offset.get(tool.block_id))))
}

const G_Not:slang_ir_factory=(data:HNotExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const expr=IRArgs.reg(tool.temp_alloc())
    expr_set(expr,data.target,tool,call)
    tool.push(new NOT(set_arg,to_v(expr)))
}
const G_BitNot:slang_ir_factory=(data:HBitNotExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const expr=IRArgs.reg(tool.temp_alloc())
    expr_set(expr,data.target,tool,call)
    tool.push(new BIT_NOT(set_arg,to_v(expr)))
}
const G_Address:slang_ir_factory=(data:HAddressExpr,tool,call)=>{
    const set_arg=tool.set_arg
    left_addr(set_arg,data.target,tool,call)
}
const G_Reference:slang_ir_factory=(data:HReferenceExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const address=IRArgs.reg(tool.temp_alloc())
    expr_set(address,data.target,tool,call)
    tool.push(new REF(set_arg,to_v(address)))
}
const G_Binary:slang_ir_factory=(data:HBinaryExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const left=IRArgs.reg(tool.temp_alloc())
    const right=IRArgs.reg(tool.temp_alloc())
    expr_set(left,data.left,tool,call)
    expr_set(right,data.right,tool,call)
    tool.push(new BINARY(BinaryDict.get(data.op),set_arg,to_v(left),to_v(right)))
}
const G_Ternary:slang_ir_factory=(data:HTernaryExpr,tool,call)=>{
    const set_arg=tool.set_arg
    const cond=IRArgs.reg(tool.temp_alloc())
    const left=IRArgs.reg(tool.temp_alloc())
    const right=IRArgs.reg(tool.temp_alloc())
    const true_block=IRArgs.reg(tool.create())
    const false_block=IRArgs.reg(tool.create())
    const now=tool.block_id
    expr_set(cond,data.condition,tool,call)
    expr_set(left,data.trueExpr,tool,call)
    expr_set(right,data.falseExpr,tool,call)
    tool.replace(true_block.data)
    tool.push(new MOV(set_arg,to_v(left)))
    tool.replace(false_block.data)
    tool.push(new MOV(set_arg,to_v(right)))
    tool.replace(now)
    tool.push(new CZ(true_block,IRArgs.reg(1),cond))
    tool.push(new NOT(cond,to_v(cond)))
    tool.push(new CZ(false_block,IRArgs.reg(1),cond))
}
export default new Map<any,slang_ir_factory>([
    [HNumberLiteral,G_Number],
    [HNullLiteral,G_Null],
    [HIdentifierExpr,G_IdentifierExpr],
    [HArrayExpr,G_ArrayExpr],
    [HLambdaExpr,G_HLambdaExpr],
    [HIndexExpr,G_IndexExpr],
    [HPostIncrementExpr,G_PostInc],
    [HPostDecrementExpr,G_PostDec],
    [HPreIncrementExpr,G_PreInc],
    [HPreDecrementExpr,G_PreDec],
    [HArgumentsExpr,G_Arguments],
    [HNotExpr,G_Not],
    [HBitNotExpr,G_BitNot],
    [HAddressExpr,G_Address],
    [HReferenceExpr,G_Reference],
    [HBinaryExpr,G_Binary],
    [HTernaryExpr,G_Ternary]
])