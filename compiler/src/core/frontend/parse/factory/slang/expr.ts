import {MatchResult, SlangASTFactory} from '../../model'
import {
    ArgPostfixExpr,
    ArrayExpr, BinaryExpr, BitNotPrefixExpr,
    BoolLiteralExpr, CastPrefixExpr, DecPostfixExpr,
    IdentifierExpr, IncPostfixExpr, IndexPostfixExpr, LambdaExpr, MemberPostfixExpr, MinusPrefixExpr, NotPrefixExpr,
    NullLiteralExpr,
    NumberLiteralExpr, PlusPrefixExpr, PostfixExpr,
    StringLiteralExpr, TernaryExpr
} from '../../../ast/slang/expr'
import {Token, TokenType} from '../../../lex/tokenizer/model'
import {Expr, Stmt, Type} from '../../../ast/decl'
import {location} from '../../utils/location'
import {SourceLocation} from '../../../../infrastructure/logger'
import {SlangFactory} from '../../utils/factory'
import {AnyType} from '../../../ast/slang/type'

const NumberLiteralFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const number=data.index[0] as Token
    return new NumberLiteralExpr(location(data),number.value)
}
const StringLiteralFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const string=data.index[0] as Token
    return new StringLiteralExpr(location(data),string.value)
}
const BooleanLiteralFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const boolean=data.index[0] as Token
    return new BoolLiteralExpr(location(data),boolean.value)
}
const NullLiteralFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const null_=data.index[0] as Token
    return new NullLiteralExpr(location(data))
}
const IdentifierExprFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const identifier=data.index[0] as Token
    return new IdentifierExpr(location(data),identifier.value)
}
const ParenthesizedExprFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const ret=build(data.key.get('expr')!) as Expr
    ret.location=location(data)
    return ret
}
const ArrayLiteralFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const array_item=data.key.get('array_data')?.index
    if(array_item==undefined)return null
    const expr:Expr[]=array_item.map(item=>build(item as MatchResult) as Expr)
    return new ArrayExpr(location(data),expr)
}
const LambdaExprFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const generic=data.key.get('generic')?.key.get('generic_list')?.index as MatchResult[]|undefined
    const param=data.key.get('param')?.index as MatchResult[]|undefined
    if(generic==undefined||param==undefined)return null
    const Generic:Map<string,Type>=new Map()
    for(const item of generic){
        const data=item?.key.get('generic_data')
        const name=data?.index[0] as Token
        const type=build(data?.key.get('extends')?.index[1] as MatchResult) as Type|null
        Generic.set(name.value,type||new AnyType(name.location))
    }
    const Param:Map<string,Type>=new Map()
    for(const item of param){
        const data=item?.key.get('param_iden')
        const name=data?.index[0] as Token
        const type=build(data?.key.get('type')?.index[0] as MatchResult) as Type
        Param.set(name.value,type)
    }
    const Ret=build(data.index[5] as MatchResult) as Type
    const Body=build(data.index[6] as MatchResult) as Stmt
    return new LambdaExpr(location(data),Generic,Param,Ret,Body)
}
const IncPostfixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[0] as MatchResult) as Expr
    return new IncPostfixExpr(location(data),expr)
}
const DecPostfixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[0] as MatchResult) as Expr
    return new DecPostfixExpr(location(data),expr)
}
const IndexPostfixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[0] as MatchResult) as Expr
    const index=build(data.index[2] as MatchResult) as Expr
    return new IndexPostfixExpr(location(data),expr,index)
}
const MemberPostfixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[0] as MatchResult) as Expr
    const member= (data.index[2] as Token).value
    return new MemberPostfixExpr(location(data),expr,member)
}
const ArgPostfixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[0] as MatchResult) as Expr
    const arg:Expr[]=[]
    const generic:Type[]=[]
    for(const generic_item of (data.key.get('generic') as MatchResult)!.index as MatchResult[])
        generic.push(build(generic_item) as Type)
    for(const arg_item of (data.key.get('param') as MatchResult)!.index as MatchResult[])
        arg.push(build(arg_item) as Expr)
    return new ArgPostfixExpr(location(data),expr,generic,arg)
}
const IncPrefixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[1] as MatchResult) as Expr
    return new IncPostfixExpr(location(data),expr)
}
const DecPrefixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[1] as MatchResult) as Expr
    return new DecPostfixExpr(location(data),expr)
}
const CastPrefixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[1] as MatchResult) as Expr
    const type=build(data.index[0] as MatchResult) as Type
    return new CastPrefixExpr(location(data),expr,type)
}
const NotPrefixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[1] as MatchResult) as Expr
    return new NotPrefixExpr(location(data),expr)
}
const BitNotPrefixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[1] as MatchResult) as Expr
    return new BitNotPrefixExpr(location(data),expr)
}
const PlusPrefixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[1] as MatchResult) as Expr
    return new PlusPrefixExpr(location(data),expr)
}
const MinusPrefixFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[1] as MatchResult) as Expr
    return new MinusPrefixExpr(location(data),expr)
}
const BinaryExprFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const left=build(data.index[0] as MatchResult) as Expr
    const right=build(data.index[2] as MatchResult) as Expr
    const op=(data.index[1] as Token).value
    return new BinaryExpr(location(data),left,right,op)
}
const TernaryExprFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const cond=build(data.index[0] as MatchResult) as Expr
    const left=build(data.index[2] as MatchResult) as Expr
    const right=build(data.index[4] as MatchResult) as Expr
    return new TernaryExpr(location(data),cond,left,right)
}
export function ExprFactory(factory:SlangFactory){
    return factory.Register('ternary',TernaryExprFactory)
        .Register('binary',BinaryExprFactory)
        .Register('minus',MinusPrefixFactory)
        .Register('plus',PlusPrefixFactory)
        .Register('bit_not',BitNotPrefixFactory)
        .Register('not',NotPrefixFactory)
        .Register('cast_prefix',CastPrefixFactory)
        .Register('dec_prefix',DecPrefixFactory)
        .Register('inc_prefix',IncPrefixFactory)
        .Register('arg_postfix',ArgPostfixFactory)
        .Register('member_postfix',MemberPostfixFactory)
        .Register('index_postfix',IndexPostfixFactory)
        .Register('dec_postfix',DecPostfixFactory)
        .Register('inc_postfix',IncPostfixFactory)
        .Register('lambda',LambdaExprFactory)
        .Register('array',ArrayLiteralFactory)
        .Register('parenthesized',ParenthesizedExprFactory)
        .Register('identifier',IdentifierExprFactory)
        .Register('null',NullLiteralFactory)
        .Register('boolean',BooleanLiteralFactory)
        .Register('string',StringLiteralFactory)
        .Register('number',NumberLiteralFactory)
}