import {Factory, MatchResult, SlangASTFactory} from '../../model'
import {
    ArgPostfixExpr,
    ArrayExpr,
    BinaryExpr,
    BitNotPrefixExpr,
    BooleanLiteralExpr,
    CastPrefixExpr,
    DecPostfixExpr,
    IdentifierExpr,
    IncPostfixExpr,
    IndexPostfixExpr,
    LambdaExpr,
    MemberPostfixExpr,
    MinusPrefixExpr,
    NewPrefixExpr,
    NotPrefixExpr,
    NullLiteralExpr,
    NumberLiteralExpr,
    PlusPrefixExpr,
    TernaryExpr
} from '../../../ast/slang/expr'
import {location} from '../../utils/location'
import {child_get, each_child, generate, has_child, token_get} from '../util'
import {Expr, Stmt, Type} from '../../../ast/decl'
import {DoGenericData, DoGenericIden, DoParamIden} from '../shared'
import {DoParamData} from './shared'
import convert_string from '../../../../infrastructure/string'
import convert_number from '../../../../infrastructure/number'

const NumberLiteralFactory:SlangASTFactory=(data, logger, build)=>{
    const res=convert_number(data?.data?.value!)
    if(typeof res=='string')
        return new NumberLiteralExpr(location(data),res)
    return new ArrayExpr(location(data),
        res.map(i=>
            new ArrayExpr(location(data),i.map(j=>new NumberLiteralExpr(location(data),j)))
        )
    )
}
const StringLiteralFactory:SlangASTFactory=(data, logger, build)=>{
    //字符串就是字符的集合
    const str=convert_string(JSON.parse(data?.data!.value!) as string)
    return new ArrayExpr(location(data),str.map(i=>new NumberLiteralExpr(location(data),i+'')))
}
const BooleanLiteralFactory:SlangASTFactory=(data, logger, build)=>{
    return new BooleanLiteralExpr(location(data),data?.data!.value)
}
const NullLiteralFactory:SlangASTFactory=(data, logger, build)=>{
    return new NullLiteralExpr(location(data))
}
const IdentifierFactory:SlangASTFactory=(data, logger, build)=>{
    return new IdentifierExpr(location(data),token_get(data, 'name')!)
}
const ParenthesizedFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    expr.location=location(data)
    return expr
}
const ArrayFactory:SlangASTFactory=(data, logger, build)=>{
    const elements=child_get<MatchResult>(data,'array_data')
    let items:Expr[]=[]
    each_child(elements,(index,item)=>{
        const expr=build(item) as Expr
        if(expr!=null)items.push(expr)
    })
    return new ArrayExpr(location(data),items)
}
const LambdaFactory:SlangASTFactory=(data, logger, build)=>{
    const generic=DoGenericIden(data,build)
    const param=DoParamIden(data,build)
    const ret_type=generate<Type>(data,'type',build)!
    const body=generate<Stmt>(data,'stmt',build)!
    return new LambdaExpr(location(data),generic,param,ret_type,body)
}
const PostIncFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const operation=!has_child(data,'no_operation')
    return new IncPostfixExpr(location(data),expr,operation)
}
const PostDecFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const operation=!has_child(data,'no_operation')
    return new DecPostfixExpr(location(data),expr,operation)
}
const IndexFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const index=generate<Expr>(data,'index',build)!
    const operation=!has_child(data,'no_operation')
    return new IndexPostfixExpr(location(data),expr,index,operation)
}
const MemberFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const member=token_get(data,'name')!
    return new MemberPostfixExpr(location(data),expr,member)
}
const ArgFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const generic=DoGenericData(data,build)
    const param=DoParamData(data,build)
    const operation=!has_child(data,'no_operation')
    return new ArgPostfixExpr(location(data),expr,generic,param,operation)
}
const PreIncFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const operation=!has_child(data,'no_operation')
    return new IncPostfixExpr(location(data),expr,operation)
}
const PreDecFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const operation=!has_child(data,'no_operation')
    return new DecPostfixExpr(location(data),expr,operation)
}
const CastFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const type=generate<Type>(data,'type',build)!
    return new CastPrefixExpr(location(data),expr,type)
}
const NotFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const operation=!has_child(data,'no_operation')
    return new NotPrefixExpr(location(data),expr,operation)
}
const BitNotFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const operation=!has_child(data,'no_operation')
    return new BitNotPrefixExpr(location(data),expr,operation)
}
const PlusFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const operation=!has_child(data,'no_operation')
    return new PlusPrefixExpr(location(data),expr,operation)
}
const MinusFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const operation=!has_child(data,'no_operation')
    return new MinusPrefixExpr(location(data),expr,operation)
}
const NewFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const operation=!has_child(data,'no_operation')
    return new NewPrefixExpr(location(data),expr,operation)
}
const BinaryFactory:SlangASTFactory=(data, logger, build)=>{
    const left=generate<Expr>(data,'left',build)!
    const right=generate<Expr>(data,'right',build)!
    const op=token_get(data,'op')!
    const operation=!has_child(data,'no_operation')
    return new BinaryExpr(location(data),left,right,op,operation)
}
const TernaryFactory:SlangASTFactory=(data, logger, build)=>{
    const cond=generate<Expr>(data,'cond',build)!
    const left=generate<Expr>(data,'left',build)!
    const right=generate<Expr>(data,'right',build)!
    return new TernaryExpr(location(data),cond,left,right)
}
export function expr_factory_register(factory:Factory){
    return factory.Register('ternary',TernaryFactory)
        .Register('binary',BinaryFactory)
        .Register('new',NewFactory)
        .Register('minus',MinusFactory)
        .Register('plus',PlusFactory)
        .Register('bit_not',BitNotFactory)
        .Register('not',NotFactory)
        .Register('cast_prefix',CastFactory)
        .Register('arg',ArgFactory)
        .Register('member',MemberFactory)
        .Register('index',IndexFactory)
        .Register('lambda',LambdaFactory)
        .Register('array',ArrayFactory)
        .Register('parenthesized',ParenthesizedFactory)
        .Register('identifier',IdentifierFactory)
        .Register('number',NumberLiteralFactory)
        .Register('string',StringLiteralFactory)
        .Register('boolean',BooleanLiteralFactory)
        .Register('null',NullLiteralFactory)
        .Register('inc_prefix',PreIncFactory)
        .Register('dec_prefix',PreDecFactory)
        .Register('inc_postfix',PostIncFactory)
        .Register('dec_postfix',PostDecFactory)
}