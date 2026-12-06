import {expr_set, left_addr, slang_ir_factory, store_lvalue, to_v, VMMap, vm_operand_mode} from './tool'
import {
    CALL,
    CZ,
    DELETE,
    HAssign,
    HAwait,
    HDelete,
    HGoto,
    HIfStatement,
    HLabel,
    HListCommand,
    HReturn,
    HThrow,
    HTryStatement,
    HVM,
    INT,
    INT_GET,
    INT_REGISTER,
    IRArgs,
    JMP,
    NOT,
    PUSH,
    RET,
    THREAD
} from '../utils'

const I_Assign:slang_ir_factory=(data:HAssign,tool,call)=>{
    const value=IRArgs.reg(tool.temp_alloc())
    expr_set(value,data.value,tool,call)
    store_lvalue(data.data,value,tool,call)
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
    const slots=[tool.temp_alloc(),tool.temp_alloc(),tool.temp_alloc()]
    data.param.forEach((param,index)=>{
        if(vm_operand_mode(data.data,index)=='target')return
        expr_set(IRArgs.reg(slots[index]),param,tool,call)
    })
    tool.push(VMMap.get(data.data)(IRArgs.reg(slots[0]),IRArgs.reg(slots[1]),IRArgs.reg(slots[2])))
    data.param.forEach((param,index)=>{
        if(vm_operand_mode(data.data,index)!='target')return
        store_lvalue(param,IRArgs.reg(slots[index]),tool,call)
    })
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
