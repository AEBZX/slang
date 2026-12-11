import {
    ALLOC,
    BINARY,
    BIT_NOT,
    CALL,
    CZ,
    DELETE,
    IN,
    INT,
    INT_GET,
    INT_REGISTER,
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
} from './utils'
import Generate from './utils/lib/generate'
import {OPTTool} from './optimize/tool'
//指令4字节,3参数12字节,共16字节
export type slang_generate_visitor=(data:IRTree)=>Buffer
const CommandOffset=new Map<any,number>([
    [MOV,0],
    [REF,1],
    [ALLOC,2],
    [THREAD_ONLY,3],
    [JZ,4],
    [CZ,5],
    [TZ,6],
    [JMP,7],
    [CALL,8],
    [THREAD,9],
    [RET,10],
    [PUSH,11],
    [POP,12],
    [OFFSET_SET,13],
    [OFFSET_GET,14],
    [IN,15],
    [OUT,16],
    [DELETE,17],
    [INT,18],
    [INT_REGISTER,19],
    [INT_GET,20],
    [NOT,21],
    [BIT_NOT,22],
    [BINARY,23],
    [OFFSET_ADDR,44],
])
const BinaryOffset=new Map<string,number>([
    ['add',0],
    ['sub',1],
    ['mul',2],
    ['div',3],
    ['mod',4],
    ['shl',5],
    ['shr',6],
    ['and',7],
    ['or',8],
    ['xor',9],
    ['eq',10],
    ['grt',11],
    ['smr',12]
])
function offest(v1:IRArgs,v2:IRArgs,v3:IRArgs){
    return (v1.type=='value'?4:0)+(v2.type=='value'?2:0)+(v3.type=='value'?1:0)
}
function ins_id(data:IRTree,v1:IRArgs,v2:IRArgs,v3:IRArgs){
    let ins_offset:number=null
    for(const [key,value] of CommandOffset)
        if(data instanceof key)
            ins_offset=value
    const type_offset=data instanceof BINARY?BinaryOffset.get(data.id):0
    if(ins_offset==null)throw new Error('未定义指令:'+data.constructor.name)
    if(data instanceof BINARY&&type_offset==null)throw new Error('未定义二元运算:'+data.id)
    const v_offset=offest(v1,v2,v3)
    return (ins_offset+type_offset)*8+v_offset
}
function fill(data:IRTree,v1:IRArgs=null,v2:IRArgs=null,v3:IRArgs=null){
    v1=v1??IRArgs.reg(0)
    v2=v2??IRArgs.reg(0)
    v3=v3??IRArgs.reg(0)
    let buffer=Buffer.alloc(16)
    buffer.writeUint32BE(ins_id(data,v1,v2,v3),0)
    buffer.writeUint32BE(v1.data,4)
    buffer.writeUint32BE(v2.data,8)
    buffer.writeUint32BE(v3.data,12)
    return buffer
}
const G_MOV:slang_generate_visitor=(data:MOV)=>fill(data,data.left,data.right)
const G_REF:slang_generate_visitor=(data:REF)=>fill(data,data.left,data.right)
const G_ALLOC:slang_generate_visitor=(data:ALLOC)=>fill(data,data.target,data.size)
const G_THREAD_ONLY:slang_generate_visitor=(data:THREAD_ONLY)=>fill(data,data.ir)
const G_JZ:slang_generate_visitor=(data:JZ)=>fill(data,data.target,data.frame,data.cond)
const G_CZ:slang_generate_visitor=(data:CZ)=>fill(data,data.target,data.frame,data.cond)
const G_TZ:slang_generate_visitor=(data:TZ)=>fill(data,data.target,data.frame,data.cond)
const G_JMP:slang_generate_visitor=(data:JMP)=>fill(data,data.target,data.frame)
const G_CALL:slang_generate_visitor=(data:CALL)=>fill(data,data.target,data.frame)
const G_THREAD:slang_generate_visitor=(data:THREAD)=>fill(data,data.target,data.frame)
const G_RET:slang_generate_visitor=(data:RET)=>fill(data,data.frame)
const G_PUSH:slang_generate_visitor=(data:PUSH)=>fill(data,data.target)
const G_POP:slang_generate_visitor=(data:POP)=>fill(data,data.target)
const G_OFFSET_SET:slang_generate_visitor=(data:OFFSET_SET)=>fill(data,data.target,data.offset,data.value)
const G_OFFSET_GET:slang_generate_visitor=(data:OFFSET_GET)=>fill(data,data.target,data.data,data.offset)
const G_OFFSET_ADDR:slang_generate_visitor=(data:OFFSET_ADDR)=>fill(data,data.target,data.data,data.offset)
const G_IN:slang_generate_visitor=(data:IN)=>fill(data,data.oper,data.target)
const G_OUT:slang_generate_visitor=(data:OUT)=>fill(data,data.oper,data.target)
const G_DELETE:slang_generate_visitor=(data:DELETE)=>fill(data,data.data,data.offset)
const G_INT:slang_generate_visitor=(data:INT)=>fill(data,data.data)
const G_INT_REGISTER:slang_generate_visitor=(data:INT_REGISTER)=>fill(data,data.block)
const G_INT_GET:slang_generate_visitor=(data:INT_GET)=>fill(data,data.left)
const G_NOT:slang_generate_visitor=(data:NOT)=>fill(data,data.left,data.right)
const G_BIT_NOT:slang_generate_visitor=(data:BIT_NOT)=>fill(data,data.left,data.right)
const G_BINARY:slang_generate_visitor=(data:BINARY)=>fill(data,data.result,data.left,data.right)
export default new Generate().use(new Map<any,slang_generate_visitor>([
    [MOV,G_MOV],
    [REF,G_REF],
    [ALLOC,G_ALLOC],
    [THREAD_ONLY,G_THREAD_ONLY],
    [JZ,G_JZ],
    [CZ,G_CZ],
    [TZ,G_TZ],
    [JMP,G_JMP],
    [CALL,G_CALL],
    [THREAD,G_THREAD],
    [RET,G_RET],
    [PUSH,G_PUSH],
    [POP,G_POP],
    [OFFSET_SET,G_OFFSET_SET],
    [OFFSET_GET,G_OFFSET_GET],
    [OFFSET_ADDR,G_OFFSET_ADDR],
    [IN,G_IN],
    [OUT,G_OUT],
    [DELETE,G_DELETE],
    [INT,G_INT],
    [INT_REGISTER,G_INT_REGISTER],
    [INT_GET,G_INT_GET],
    [NOT,G_NOT],
    [BIT_NOT,G_BIT_NOT],
    [BINARY,G_BINARY]
]))
.use((scope:OPTTool,call)=>{
    let head:Buffer[]=[]
    head.push(Buffer.from('SLANG','utf-8'),Buffer.from('bzx-ins1','utf-8'))
    let id_space=Buffer.alloc(8)
    id_space.writeBigUInt64BE(BigInt(scope.index))
    head.push(id_space)
    let code:Buffer[]=[]
    code.push(Buffer.from('CODE_START','utf-8'))
    for(const [number,data] of [...scope.code.entries()].sort((a,b)=>a[0]-b[0])){
        let code_data:Buffer[]=[]
        code_data.push(Buffer.from('BLOCK_START','utf-8'))
        let id=Buffer.alloc(4)
        id.writeUint32BE(number)
        code_data.push(id)
        for(const ins of data)
            code_data.push(call(ins))
        code_data.push(Buffer.from('BLOCK_END','utf-8'))
        code.push(...code_data)
    }
    code.push(Buffer.from('CODE_END','utf-8'))
    return Buffer.concat([...head,...code])
})