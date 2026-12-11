import {member_visit, register_label, slang_hir_visitor} from './tool'
import {
    AddressPrefix,
    ArgumentsPostfix,
    ArrayExpression,
    BinaryExpression,
    BitNotPrefix,
    BooleanType,
    ClassType,
    DecrementPostfix,
    DecrementPrefix,
    HAddressExpr,
    HArgumentsExpr,
    HArrayExpr,
    HBinaryExpr,
    HBitNotExpr,
    HExpr,
    HIdentifierExpr,
    HIndexExpr,
    HLambdaExpr,
    HNotExpr,
    HNumberLiteral,
    HPostDecrementExpr,
    HPostIncrementExpr,
    HPreDecrementExpr,
    HPreIncrementExpr,
    HReferenceExpr,
    HTernaryExpr,
    IdentifierExpr,
    IncrementPostfix,
    IncrementPrefix,
    IndexPostfix,
    LambdaExpression,
    MemberPostfix,
    NotPrefix,
    NumberLiteral,
    NumberType,
    ReferencePrefix,
    ReferenceType,
    TernaryExpression,
    Variable,
    VoidType
} from '../utils'

const H_Number:slang_hir_visitor=(node:NumberLiteral,scope,call)=>{
    return new HNumberLiteral(parseInt(node.value))
}
const H_Array:slang_hir_visitor=(node:ArrayExpression,scope,call)=>{
    return new HArrayExpr(node.elements.map(i=>call(i)))
}
const H_Identifier:slang_hir_visitor=(node:IdentifierExpr,scope,call)=>{
    let ret=new HIdentifierExpr(scope.symbol_get(node.name),scope.symbol_func_get(node.name)!=null,node.catch_,0,node.type)
    if(ret.catch_){
        ret.alloc_offset=scope.alloc_get(node.name)
        scope.catch_list.add(scope.alloc_get(node.name))
    }
    return ret
}
const H_Lambda:slang_hir_visitor=(node:LambdaExpression,scope,call)=>{
    scope=scope.enter(true)
    const id=scope.global_id()
    scope.alloc_offset=id
    //把label都注册进来
    register_label(scope,node.body)
    const params=Array.from(node.params.keys()).map(i=>scope.id())
    let index=0
    for(const i of node.params.keys())
        scope.symbol_set(i,params[index++])
    const body=call(node.body,scope)
    const max_offset=scope.id()
    const list=[...scope.catch_list]
    scope=scope.leave()
    return new HLambdaExpr(params,body,id,max_offset,list)
}
const H_PostInc:slang_hir_visitor=(node:IncrementPostfix,scope,call)=>{
    return new HPostIncrementExpr(call(node.expr,scope))
}
const H_PostDec:slang_hir_visitor=(node:DecrementPostfix,scope,call)=>{
    return new HPostDecrementExpr(call(node.expr,scope))
}
const H_Index:slang_hir_visitor=(node:IndexPostfix,scope,call)=>{
    return new HIndexExpr(call(node.expr,scope),call(node.index,scope))
}
const H_Member:slang_hir_visitor=(node:MemberPostfix,scope,call)=>{
    let host=node.expr.type
    while(host instanceof ReferenceType)host=host.t
    if(host instanceof ClassType){
        const member=host.field.find(i=>i.name==node.name)
        if(member instanceof Variable){
            const key=host.field.filter(i=>i instanceof Variable).indexOf(member)
            return new HIndexExpr(call(node.expr,scope),new HNumberLiteral(key))
        }
    }
    if(host instanceof ClassType&&node.name.includes('@')){
        const id=scope.symbol_get(host.local.join('.')+'.'+node.name)
        if(id!=null)return new HIdentifierExpr(id,false,false,0)
    }
    const chain=member_visit(node,call,scope)
    const index=(expr:HExpr,id:number)=>{
        return new HIndexExpr(expr,new HNumberLiteral(id))
    }
    const chain_index=(start:HIdentifierExpr,name:string,chain:string[])=>{
        let ret:HExpr=start
        for(const i of chain){
            name=name+'.'+i
            ret=index(ret,scope.symbol_get(name))
        }
        return ret
    }
    if(chain==null){
        const t=node.expr.type instanceof ReferenceType?node.expr.type.t:node.expr.type
        if(t instanceof ClassType){
            const member=t.field.find(i=>i.name==node.name)
            if(member instanceof Variable){
                const key=t.field.filter(i=>i instanceof Variable).indexOf(member)
                return index(call(node.expr),key)
            }
        }
        let base:string[]=null
        if(t instanceof ClassType)base=t.local
        else if(t instanceof NumberType)base=['number']
        else if(t instanceof BooleanType)base=['boolean']
        const id=base==null?scope.symbol_get(node.name):scope.symbol_get(base.join('.')+'.'+node.name)
        return index(call(node.expr),id)
    }
    //这种情况得研究一下,就是成员链,先把最前面的看一下是不是link
    if(scope.link_get(chain[0])!=null)chain[0]=scope.link_get(chain[0])
    //整条链就是一个block
    {
        const raw=[...chain.chain]
        if(scope.link_get(raw[0])!=null)raw[0]=scope.link_get(raw[0])
        let full=raw.join('.')
        let direct=scope.symbol_get(full)
        if(direct==null&&raw.length>1){
            //别名没查到时的兜底
            const tail=raw.slice(1).join('.')
            const hit=scope.symbol_get(tail)
            if(hit!=null){
                full=tail
                direct=hit
            }
        }
        if(direct!=null)
            return new HIdentifierExpr(direct,scope.symbol_func_get(full)!=null,chain.catch_,chain.alloc_offset,(node.type as any)??undefined)
    }
    //第一个如果是block就继续,否则处理成index链
    if(scope.get_mark(scope.symbol_get(chain[0])))
        return chain_index(new HIdentifierExpr(
                scope.symbol_get(chain[0]),chain.offset,chain.catch_,chain.alloc_offset),chain[0],chain.chain.slice(1))
    //不是block,那么收集尽量长的block,处理成index链
    let end_index=0
    let global_name:string=''
    for(const i of chain.chain){
        const name=global_name==''?i:global_name+'.'+i
        if(!scope.get_mark(scope.symbol_get(name)))
            global_name=name
        else break
        end_index++
    }
    return chain_index(new HIdentifierExpr(
        scope.symbol_get(global_name),chain.offset,chain.catch_,chain.alloc_offset),global_name,chain.chain.slice(end_index))
}
const H_Arguments:slang_hir_visitor=(node:ArgumentsPostfix,scope,call)=>{
    const void_ret=(node.type instanceof ReferenceType?node.type.t:node.type) instanceof VoidType
    const args=node.args.map(arg=>call(arg,scope))
    return new HArgumentsExpr(call(node.expr,scope),args,void_ret,node.param_refs)
}
const H_PreInc:slang_hir_visitor=(node:IncrementPrefix,scope,call)=>{
    return new HPreIncrementExpr(call(node.expr,scope))
}
const H_PreDec:slang_hir_visitor=(node:DecrementPrefix,scope,call)=>{
    return new HPreDecrementExpr(call(node.expr,scope))
}
const H_Not:slang_hir_visitor=(node:NotPrefix,scope,call)=>{
    return new HNotExpr(call(node.expr,scope))
}
const H_BitNot:slang_hir_visitor=(node:BitNotPrefix,scope,call)=>{
    return new HBitNotExpr(call(node.expr,scope))
}
const H_Address:slang_hir_visitor=(node:AddressPrefix,scope,call)=>{
    return new HAddressExpr(call(node.expr,scope))
}
const H_Reference:slang_hir_visitor=(node:ReferencePrefix,scope,call)=>{
    return new HReferenceExpr(call(node.expr,scope))
}
const H_Binary:slang_hir_visitor=(node:BinaryExpression,scope,call)=>{
    return new HBinaryExpr(call(node.left,scope),node.op,call(node.right,scope))
}
const H_Ternary:slang_hir_visitor=(node:TernaryExpression,scope,call)=>{
    return new HTernaryExpr(call(node.condition,scope),call(node.trueExpr,scope),call(node.falseExpr,scope))
}
export default new Map<any,slang_hir_visitor>([
    [IdentifierExpr,H_Identifier],
    [NumberLiteral,H_Number],
    [ArrayExpression,H_Array],
    [LambdaExpression,H_Lambda],
    [IncrementPostfix,H_PostInc],
    [DecrementPostfix,H_PostDec],
    [IndexPostfix,H_Index],
    [MemberPostfix,H_Member],
    [ArgumentsPostfix,H_Arguments],
    [IncrementPrefix,H_PreInc],
    [DecrementPrefix,H_PreDec],
    [NotPrefix,H_Not],
    [BitNotPrefix,H_BitNot],
    [AddressPrefix,H_Address],
    [ReferencePrefix,H_Reference],
    [BinaryExpression,H_Binary],
    [TernaryExpression,H_Ternary]
])