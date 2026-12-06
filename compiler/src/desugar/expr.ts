import {char_to_number, de_cast, de_operation, de_ref, slang_desugar_visitor, type_view} from './tool'
import {
    AddressPrefix,
    ArgumentsPostfix,
    ArrayExpression,
    BinaryExpression,
    BitNotPrefix,
    BooleanLiteral,
    BooleanType,
    ClassType,
    Command,
    convert,
    DecrementPostfix,
    DecrementPrefix,
    EqualExpression,
    Expression,
    Function,
    IdentifierExpr,
    IncrementPostfix,
    IncrementPrefix,
    IndexPostfix,
    InequalExpression,
    LambdaExpression,
    MemberPostfix,
    MinusPrefix,
    NewPrefix,
    NotPrefix,
    NullLiteral,
    NumberLiteral,
    PrefixExpression,
    ReferencePrefix,
    StringLiteral,
    TernaryExpression
} from '../utils'

const D_Number:slang_desugar_visitor=(node:NumberLiteral,call)=>{
    if(node.cast!=null)return call(de_cast(node.cast,node))
    const num=convert(node.value)
    if(typeof num=='string'){
        const ret=new NumberLiteral(num)
        ret.type=node.type
        return ret
    }
    const ret=new ArrayExpression(num.map(i=>new ArrayExpression(i.map(j=>new NumberLiteral(j)))))
    ret.type=node.type
    return ret
}
const D_String:slang_desugar_visitor=(node:StringLiteral,call)=>{
    if(node.cast!=null)return call(de_cast(node.cast,node))
    if(node.value.length==1){
        const ret=new NumberLiteral(char_to_number(node.value)+'')
        ret.type=node.type
        return ret
    }
    if(node.value.length==0)return new NullLiteral(null)
    const ret=new ArrayExpression(node.value.split('').map(i=>new NumberLiteral(char_to_number(i)+'')))
    ret.type=node.type
    return ret
}
const D_Boolean:slang_desugar_visitor=(node:BooleanLiteral,call)=>{
    if(node.cast!=null)return call(de_cast(node.cast,node))
    const ret=new NumberLiteral(node.value=='true'?'1':'0')
    ret.type=node.type
    return ret
}
const D_IdentifierExpr:slang_desugar_visitor=(node:IdentifierExpr,call)=>{
    return de_ref(node.cast==null?node:<Expression>call(de_cast(node.cast, node)))
}
const D_Array:slang_desugar_visitor=(node:ArrayExpression,call)=> {
    node.elements = node.elements.map(call) as Expression[]
    return node
}
const D_Lambda:slang_desugar_visitor=(node:LambdaExpression,call)=>{
    node.body=call(node.body) as Command
    return de_ref(node.cast==null?node:<Expression>call(de_cast(node.cast,node)))
}
const D_Inc_Dec:slang_desugar_visitor=(node:IncrementPostfix|DecrementPostfix,call)=>{
    node.expr=call(node.expr) as Expression
    if(node.oper!=null)return de_ref(<Expression>call(de_operation(node,node.expr,node.oper)))
    return de_ref(node.cast==null?node:<Expression>call(de_cast(node.cast,node)))
}
const D_Member:slang_desugar_visitor=(node:MemberPostfix,call)=>{
    node.expr=call(node.expr) as Expression
    return de_ref(node.cast==null?node:<Expression>call(de_cast(node.cast,node)))
}
const D_Index:slang_desugar_visitor=(node:IndexPostfix,call)=>{
    node.expr=call(node.expr) as Expression
    node.index=call(node.index) as Expression
    if(node.oper!=null){
        const ret=de_operation(node,node.expr,'[]',node.index) as ArgumentsPostfix
        if(node.call_target!=null)ret.call_target=node.call_target
        return de_ref(<Expression>call(ret))
    }
    return de_ref(node.cast==null?node:<Expression>call(de_cast(node.cast,node)))
}
const D_Arguments:slang_desugar_visitor=(node:ArgumentsPostfix,call)=>{
    const host=node.expr
    let receiver=host instanceof MemberPostfix&&type_view(host.expr.type) instanceof ClassType
        ?host.expr:null
    const rawTarget=node.expr
    node.expr=call(node.expr) as Expression
    if(receiver!=null&&host instanceof MemberPostfix)receiver=host.expr
    node.args=node.args.map(call) as Expression[]
    if(node.oper!=null)
        return de_ref(node.cast==null?node:<Expression>call(de_cast(node.cast,<Expression>call(de_operation(node,node.expr, node.oper,...node.args)))))
    //call_target检查
    if(node.call_target==null&&rawTarget instanceof MemberPostfix){
        const mhost=type_view((rawTarget as MemberPostfix).expr.type)
        if(mhost instanceof ClassType){
            const member=mhost.field.find(i=>i instanceof Function&&i.name==(rawTarget as MemberPostfix).name)
            if(member instanceof Function){
                if(node.type==null)node.type=member.return_type
                node.call_target=mhost.local.join('.')+'.'+member.name+'@'+member.index
            }
        }
    }
    if(node.call_target!=null)
        //call_target必定是函数调用,node.expr是Identifier/Member,替换为call_target
        node.expr=new IdentifierExpr(node.call_target)
    if(receiver!=null){
        if(node.receiver_first)node.args.unshift(receiver)
        else{
            node.args.push(receiver)
            node.param_refs=[...node.param_refs,node.receiver_ref]
        }
    }
    return node
}
const D_Prefix:slang_desugar_visitor=(node:PrefixExpression,call)=>{
    node.expr=call(node.expr) as Expression
    //内置负号:脱糖为 0 - 操作数(重载负号由 oper 指称,走 de_operation)
    if(node instanceof MinusPrefix&&node.oper==null){
        const ret=new BinaryExpression(new NumberLiteral('0'),node.expr,'-')
        ret.cast=node.cast
        node.cast=null
        return de_ref(ret.cast==null?ret:<Expression>call(de_cast(ret.cast,ret)))
    }
    if(node.oper!=null)return de_ref(<Expression>call(de_operation(node,node.expr,node.oper)))
    if(node instanceof NewPrefix)return call(node.expr) as Expression
    return de_ref(node.cast==null?node:<Expression>call(de_cast(node.cast,node)))
}
const D_Inequal:slang_desugar_visitor=(node:InequalExpression,call)=>{
    const eq=new EqualExpression(node.left,node.right)
    eq.type=new BooleanType()
    const neg=new NotPrefix(eq)
    neg.type=new BooleanType()
    return call(neg)
}
const D_Binary:slang_desugar_visitor=(node:BinaryExpression,call)=>{
    node.left=call(node.left) as Expression
    node.right=call(node.right) as Expression
    if(node.oper!=null)return de_ref(<Expression>call(de_operation(node,node.left,node.oper,node.right)))
    else if(node.op=='!='){
        const eq=new EqualExpression(node.left,node.right)
        eq.type=new BooleanType()
        const neg=new NotPrefix(eq)
        neg.type=new BooleanType()
        return de_ref(<Expression>call(neg))
    }
    return de_ref(node.cast==null?node:<Expression>call(de_cast(node.cast,node)))
}
const D_Ternary:slang_desugar_visitor=(node:TernaryExpression,call)=>{
    node.condition=call(node.condition) as Expression
    node.trueExpr=call(node.trueExpr) as Expression
    node.falseExpr=call(node.falseExpr) as Expression
    return de_ref(node.cast==null?node:<Expression>call(de_cast(node.cast,node)))
}
export default new Map<any,slang_desugar_visitor>([
    [NumberLiteral,D_Number],
    [StringLiteral,D_String],
    [BooleanLiteral,D_Boolean],
    [IdentifierExpr,D_IdentifierExpr],
    [ArrayExpression,D_Array],
    [LambdaExpression,D_Lambda],
    [IncrementPostfix,D_Inc_Dec],
    [DecrementPostfix,D_Inc_Dec],
    [MemberPostfix,D_Member],
    [ArgumentsPostfix,D_Arguments],
    [IndexPostfix,D_Index],
    [IncrementPrefix,D_Prefix],
    [DecrementPrefix,D_Prefix],
    [NotPrefix,D_Prefix],
    [BitNotPrefix,D_Prefix],
    [MinusPrefix,D_Prefix],
    [ReferencePrefix,D_Prefix],
    [AddressPrefix,D_Prefix],
    [NewPrefix,D_Prefix],
    [BinaryExpression,D_Binary],
    [InequalExpression,D_Inequal],
    [TernaryExpression,D_Ternary]
])