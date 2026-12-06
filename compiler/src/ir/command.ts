import {expr_set, left_addr, slang_ir_factory, to_v, VMMap} from './tool'
import {
    CALL,
    CZ, DELETE,
    HAssign, HAwait, HDelete,
    HGoto,
    HIdentifierExpr, HIfStatement,
    HIndexExpr,
    HLabel, HListCommand,
    HReferenceExpr, HReturn, HThrow, HTryStatement, HVM, IfStatement, INT, INT_GET, INT_REGISTER,
    IRArgs,
    JMP, ListCommand,
    MOV, NOT, OFFSET_GET,
    OFFSET_SET, PUSH, RET, THREAD, TryStatement
} from '../utils'
const I_Assign:slang_ir_factory=(data:HAssign,tool,call)=>{
    if(data.data instanceof HIndexExpr){
        const addr=IRArgs.reg(tool.temp_alloc())
        const index=IRArgs.reg(tool.temp_alloc())
        const value=IRArgs.reg(tool.temp_alloc())
        left_addr(addr,data.data.target,tool,call)
        expr_set(index,data.data.index,tool,call)
        expr_set(value,data.value,tool,call)
        const target=data.data.target instanceof HIndexExpr?addr:to_v(addr)
        tool.push(new OFFSET_SET(target,to_v(index),value))
        return
    }
    const left=tool.temp_alloc()
    const right=tool.temp_alloc()
    left_addr(IRArgs.reg(left),data.data,tool,call)
    expr_set(IRArgs.reg(right),data.value,tool,call)
    tool.push(new MOV(IRArgs.value(left),IRArgs.value(right)))
}
const I_Label:slang_ir_factory=(data:HLabel,tool,call)=>{
    tool.offset.set(data.name,tool.offset.get(tool.block_id))
    tool.push(new JMP(IRArgs.reg(data.name),IRArgs.reg(0)))
    tool.create(data.name)
    tool.block_id=data.name
}
const I_Goto:slang_ir_factory=(data:HGoto,tool,call)=>{
    tool.push(new JMP(IRArgs.reg(data.label),IRArgs.reg(0)))
}
const I_VM:slang_ir_factory=(data:HVM,tool,call)=>{
    const param1=tool.temp_alloc()
    const param2=tool.temp_alloc()
    const param3=tool.temp_alloc()
    expr_set(IRArgs.reg(param1),data.param[0],tool,call)
    expr_set(IRArgs.reg(param2),data.param[1],tool,call)
    expr_set(IRArgs.reg(param3),data.param[2],tool,call)
    tool.push(VMMap.get(data.data)(IRArgs.reg(param1),IRArgs.reg(param2),IRArgs.reg(param3)))
}
const I_Return:slang_ir_factory=(data:HReturn,tool,call)=>{
    const temp=tool.temp_alloc()
    expr_set(IRArgs.reg(temp),data.data,tool,call)
    tool.push(new PUSH(IRArgs.value(temp)))
    tool.push(new RET(IRArgs.reg(1)))
}
const I_If:slang_ir_factory=(data:HIfStatement,tool,call)=>{
    const block_id=tool.block_id
    const cond=tool.temp_alloc()
    const true_block=tool.create()
    const false_block=tool.create()
    const after_block=tool.create()
    tool.offset.set(true_block,tool.offset.get(tool.block_id))
    tool.offset.set(false_block,tool.offset.get(tool.block_id))
    tool.offset.set(after_block,tool.offset.get(tool.block_id))
    expr_set(IRArgs.reg(cond),data.condition,tool,call)
    tool.push(new CZ(IRArgs.reg(true_block),IRArgs.reg(0),IRArgs.reg(cond)))
    tool.push(new NOT(IRArgs.reg(cond),IRArgs.value(cond)))
    tool.push(new CZ(IRArgs.reg(false_block),IRArgs.reg(0),IRArgs.reg(cond)))
    tool.block_id=true_block
    call(data.commands)
    tool.push(new JMP(IRArgs.reg(after_block),IRArgs.reg(0)))
    tool.block_id=false_block
    call(data.else_)
    tool.push(new JMP(IRArgs.reg(after_block),IRArgs.reg(0)))
    tool.block_id=after_block
}
const I_Await:slang_ir_factory=(data:HAwait,tool,call)=>{
    const block_id=tool.block_id
    const block=tool.create()
    tool.offset.set(block,tool.offset.get(tool.block_id))
    tool.push(new THREAD(IRArgs.reg(block),IRArgs.reg(0)))
    tool.block_id=block
    call(data.command)
    tool.block_id=block_id
}
const I_Try:slang_ir_factory=(data:HTryStatement,tool,call)=>{
    const block=tool.block_id
    const try_block=tool.create()
    const catch_block=tool.create()
    const finally_block=tool.create()
    tool.offset.set(try_block,tool.offset.get(tool.block_id))
    tool.offset.set(catch_block,tool.offset.get(tool.block_id))
    tool.offset.set(finally_block,tool.offset.get(tool.block_id))
    tool.push(new INT_REGISTER(IRArgs.reg(catch_block)))
    tool.push(new CALL(IRArgs.reg(try_block),IRArgs.reg(0)))
    tool.block_id=try_block
    call(data.try_)
    tool.push(new CALL(IRArgs.reg(finally_block),IRArgs.reg(0)))
    tool.block_id=catch_block
    tool.push(new INT_GET(IRArgs.reg(data.iden)))
    call(data.catch_)
    tool.push(new CALL(IRArgs.reg(finally_block),IRArgs.reg(0)))
    tool.block_id=finally_block
    call(data.finally_)
    tool.block_id=block
}
const I_Throw:slang_ir_factory=(data:HThrow,tool,call)=>{
    const temp=tool.temp_alloc()
    expr_set(IRArgs.reg(temp),data.data,tool,call)
    tool.push(new INT(IRArgs.reg(temp)))
}
const I_Delete:slang_ir_factory=(data:HDelete,tool,call)=>{
    const temp=tool.temp_alloc()
    left_addr(IRArgs.reg(temp),data.expr,tool,call)
    tool.push(new DELETE(IRArgs.value(temp),IRArgs.value(0)))
}
const I_ListCommand:slang_ir_factory=(data:HListCommand,tool,call)=>{
    for(const command of data.commands)
        call(command)
}
export default new Map<any,slang_ir_factory>([
    [HAssign,I_Assign],
    [HLabel,I_Label],
    [HGoto,I_Goto],
    [HVM,I_VM],
    [HReturn,I_Return],
    [HIfStatement,I_If],
    [HAwait,I_Await],
    [HTryStatement,I_Try],
    [HThrow,I_Throw],
    [HDelete,I_Delete],
    [HListCommand,I_ListCommand],
])