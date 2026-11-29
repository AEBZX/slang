import {
    ALLOC,
    BINARY,
    BIT_NOT,
    CALL,
    CZ, DELETE, HExpr, HIdentifierExpr, HIndexExpr,
    HIRTree, HReferenceExpr, IdentifierExpr, IN,
    IRArgs, IRTree,
    JMP,
    JZ,
    MOV,
    NOT, OFFSET_GET, OFFSET_SET, OUT,
    POP,
    PUSH, REF,
    RET,
    THREAD, THREAD_ONLY,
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
    ['in',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new IN(to_v(p1),to_v(p2))],
    ['out',(p1:IRArgs,p2:IRArgs,p3:IRArgs)=>new OUT(to_v(p1),to_v(p2))]
])
export class IRTool extends PeepholeScope{
    code:Map<number,IRTree[]>=new Map()
    offset:Map<number,number>=new Map()
    block_id:number=0
    set_arg:IRArgs
    entry_id:number
    params:number[]
    //捕获的偏移量
    catches:Map<number,number>
    //临时变量槽
    temp:number[]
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
    constructor(public _id:number=0) {
        super(null,null)
        this.create(0)
        //把临时变量注册为全局唯一
        const temp1=this.id()
        const temp2=this.id()
        const temp3=this.id()
        this.code.get(0).push(new THREAD_ONLY(IRArgs.reg(temp1)))
        this.code.get(0).push(new THREAD_ONLY(IRArgs.reg(temp2)))
        this.code.get(0).push(new THREAD_ONLY(IRArgs.reg(temp3)))
        this.temp=[temp1,temp2,temp3]
    }
}
export function expr_set(arg:IRArgs,data:HExpr,tool:IRTool,call:(data:HIRTree)=>void){
    tool.set_arg=arg
    call(data)
}
export function to_v(arg:IRArgs){
    return IRArgs.value(arg.data)
}
export function left_addr(set_arg:IRArgs,target:HExpr,tool:IRTool,call:(data:HIRTree)=>void){
    if(target instanceof HIdentifierExpr){
        if(target.offset){
            tool.push(new BINARY('add',set_arg,IRArgs.value(tool.offset.get(tool.block_id)),IRArgs.reg(target.name)))
            return
        }
        if(target.catch_){
            const temp=tool.temp[0]
            tool.push(new BINARY('add',IRArgs.value(temp),
                IRArgs.reg(tool.offset.get(tool.block_id)),IRArgs.reg(tool.catches.get(target.alloc_offset))))
            tool.push(new BINARY('add',IRArgs.reg(temp),IRArgs.reg(temp),IRArgs.reg(target.name)))
            tool.push(new MOV(set_arg,IRArgs.value(temp)))
        }
        tool.push(new MOV(set_arg,IRArgs.reg(target.name)))
    }
    if(target instanceof HReferenceExpr){
        const address=IRArgs.reg(tool.id())
        expr_set(address,target.target,tool,call)
        tool.push(new MOV(set_arg,address))
    }
    if(target instanceof HIndexExpr){
        const offset=IRArgs.reg(tool.id())
        const index=IRArgs.reg(tool.id())
        expr_set(offset,target.target,tool,call)
        expr_set(index,target.index,tool,call)
        tool.push(new OFFSET_GET(set_arg,offset,index))
    }
}