import {
    ALLOC,
    BINARY,
    BIT_NOT,
    CALL,
    ClassType,
    CZ,
    DELETE,
    HExpr,
    HIdentifierExpr,
    HIndexExpr,
    HIRTree,
    HReferenceExpr,
    ReferenceType,
    IN,
    IRArgs,
    IRTree,
    JMP,
    JZ,
    MOV,
    NOT,
    OFFSET_ADDR,
    OFFSET_GET,
    OFFSET_SET,
    OUT,
    POP,
    PUSH,
    REF,
    RET,
    THREAD,
    THREAD_ONLY,
    TZ
} from '../utils'
import {PeepholeScope} from '../utils/lib/tool'
export type slang_ir_factory=(data:HIRTree,tool:IRTool,call:(data:HIRTree)=>void)=>void
export const BinaryDict=new Map([
    ['+','add'],
    ['-','sub'],
    ['*','mul'],
    ['/','div'],
    ['%','mod'],
    ['>>','shr'],
    ['<<','shl'],
    ['&','and'],
    ['|','or'],
    ['^','xor'],
    ['==','eq'],
    ['>','grt'],
    ['<','smr']
])
export const VMMap=new Map<string,(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>IRTree>([
    //mov 目标槽,源取槽里的值
    ['mov',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new MOV(p1,to_v(p2))],
    ['alloc',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new ALLOC(p1,to_v(p2))],
    //二元运算 目标槽=左 op 右,两个操作数都取槽里的值
    ['add',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BINARY('add',p1,to_v(p2),to_v(p3))],
    ['sub',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BINARY('sub',p1,to_v(p2),to_v(p3))],
    ['mul',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BINARY('mul',p1,to_v(p2),to_v(p3))],
    ['div',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BINARY('div',p1,to_v(p2),to_v(p3))],
    ['mod',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BINARY('mod',p1,to_v(p2),to_v(p3))],
    ['shr',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BINARY('shr',p1,to_v(p2),to_v(p3))],
    ['shl',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BINARY('shl',p1,to_v(p2),to_v(p3))],
    ['and',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BINARY('and',p1,to_v(p2),to_v(p3))],
    ['or',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BINARY('or',p1,to_v(p2),to_v(p3))],
    ['xor',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BINARY('xor',p1,to_v(p2),to_v(p3))],
    ['not',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new NOT(p1,to_v(p2))],
    ['bit_not',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new BIT_NOT(p1,to_v(p2))],
    ['jmp',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new JMP(to_v(p1),to_v(p2))],
    ['call',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new CALL(to_v(p1),to_v(p2))],
    ['thread',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new THREAD(to_v(p1),to_v(p2))],
    ['jz',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new JZ(to_v(p1),to_v(p2),to_v(p3))],
    ['cz',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new CZ(to_v(p1),to_v(p2),to_v(p3))],
    ['tz',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new TZ(to_v(p1),to_v(p2),to_v(p3))],
    ['ret',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new RET(p1)],
    //push/pop/delete 操作的是槽本身
    ['push',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new PUSH(p1)],
    ['pop',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new POP(p1)],
    //offset_* 目标槽用 reg,对象与键取槽里的值
    ['offset_set',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new OFFSET_SET(to_v(p1),to_v(p2),to_v(p3))],
    ['offset_get',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new OFFSET_GET(p1,to_v(p2),to_v(p3))],
    ['delete',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new DELETE(p1,p2)],
    ['in',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new IN(to_v(p1),p2)],
    ['out',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new OUT(to_v(p1),p2)]
])
//宿主命令参数模式:target 表示该参数是左值目标,宿主结果先写入临时槽,再经统一左值存储写回
export type VMOperandMode='value'|'target'
const VMOperandModes=new Map<string,[VMOperandMode,VMOperandMode,VMOperandMode]>([
    ['out',['value','target','value']]
])
export function vm_operand_mode(command:string,index:number):VMOperandMode{
    const modes=VMOperandModes.get(command)
    if(modes==null)return 'value'
    return modes[index]
}
export class IRTool extends PeepholeScope{
    code:Map<number,IRTree[]>=new Map()
    offset:Map<number,number>=new Map()
    block_id:number=0
    set_arg:IRArgs
    entry_id:number
    params:number[]
    catches:Map<number,number>=new Map()
    replace(id:number){
        this.block_id=id
    }
    push(ir:IRTree){
        this.code.get(this.block_id).push(ir)
    }
    create(id:number=-1){
        const _id=id==-1?this.id():id
        if(!this.code.has(_id))this.code.set(_id,[])
        return _id
    }
    id(){
        return this._id++
    }
    constructor(public _id:number=1) {
        super(null,null)
        this.create(0)
    }
    temp_alloc():number{
        const id=this.id()
        this.code.get(0).push(new THREAD_ONLY(IRArgs.reg(id)))
        return id
    }
}
export function expr_set(arg:IRArgs,data:HExpr,tool:IRTool,call:(data:HIRTree)=>void){
    tool.set_arg=arg
    call(data)
}
export function to_v(arg:IRArgs){
    return IRArgs.value(arg.data)
}
export function is_lvalue(arg:HExpr):boolean{
    return arg instanceof HIdentifierExpr||arg instanceof HReferenceExpr||arg instanceof HIndexExpr
}
//统一左值写入:source 为保存待写值的槽;索引左值经 OFFSET_SET,其余经地址间接写
export function store_lvalue(target:HExpr,source:IRArgs,tool:IRTool,call:(data:HIRTree)=>void){
    const address=IRArgs.reg(tool.temp_alloc())
    left_addr(address,target,tool,call)
    tool.push(new MOV(to_v(address),to_v(source)))
}
export function left_addr(set_arg:IRArgs,target:HExpr,tool:IRTool,call:(data:HIRTree)=>void){
    if(target instanceof HIdentifierExpr){
        if(target.offset){
            tool.push(new BINARY('add',set_arg,IRArgs.value(tool.offset.get(tool.block_id)),IRArgs.reg(target.name)))
            if(target.type instanceof ReferenceType&&target.type.t instanceof ReferenceType)
                tool.push(new REF(set_arg,IRArgs.value(set_arg.data)))
            return
        }
        if(target.catch_){
            const base=tool.temp_alloc()
            tool.push(new BINARY('add',IRArgs.reg(base),
                IRArgs.value(tool.offset.get(tool.block_id)),IRArgs.reg(tool.catches.get(target.alloc_offset))))
            tool.push(new REF(IRArgs.reg(base),IRArgs.value(base)))
            tool.push(new BINARY('add',set_arg,IRArgs.value(base),IRArgs.reg(target.name)))
            if(target.type instanceof ReferenceType&&target.type.t instanceof ReferenceType)
                tool.push(new REF(set_arg,IRArgs.value(set_arg.data)))
            return
        }
        tool.push(new MOV(set_arg,IRArgs.reg(target.name)))
    }
    if(target instanceof HReferenceExpr){
        const address=IRArgs.reg(tool.temp_alloc())
        expr_set(address,target.target,tool,call)
        tool.push(new MOV(set_arg,to_v(address)))
    }
    if(target instanceof HIndexExpr){
        const object=IRArgs.reg(tool.temp_alloc())
        const index=IRArgs.reg(tool.temp_alloc())
        let object_arg:IRArgs
        if(target.target instanceof HIdentifierExpr||target.target instanceof HReferenceExpr){
            left_addr(object,target.target,tool,call)
            object_arg=to_v(object)
        }else{
            expr_set(object,target.target,tool,call)
            object_arg=object
        }
        expr_set(index,target.index,tool,call)
        tool.push(new OFFSET_ADDR(set_arg,object_arg,to_v(index)))
    }
}
