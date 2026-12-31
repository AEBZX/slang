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
const PostfixFactory:SlangASTFactory=(data, logger, build)=>{
    let expr=generate<Expr>(data,'primary',build)!
    const fix_list=child_get<MatchResult>(data,'fix_list')
    const operation=!has_child(data,'no_operation')
    each_child(fix_list,(index,item)=>{
        if(item.name=='inc')
            expr=new IncPostfixExpr(location(data),expr,operation)
        if(item.name=='dec')
            expr=new DecPostfixExpr(location(data),expr,operation)
        if(item.name=='index')
            expr=new IndexPostfixExpr(location(data),expr,generate<Expr>(item,'index',build)!,operation)
        if(item.name=='member')
            expr=new MemberPostfixExpr(location(data),expr,token_get(item,'name')!)
        if(item.name=='arg')
            expr=new ArgPostfixExpr(location(data),expr,DoGenericData(item,build),DoParamData(item,build),operation)
    })
    return expr
}
const PrefixFactory:SlangASTFactory=(data, logger, build)=>{
    let expr=generate<Expr>(data,'primary',build)!
    const fix_list=child_get<MatchResult>(data,'fix_list')
    const operation=!has_child(data,'no_operation')
    const fix_items:NonNullable<MatchResult>[]=[]
    each_child(fix_list,(index,item)=>{
        fix_items.push(item)
    })
    for(const item of fix_items.reverse()){
        if(item.name=='inc')
            expr=new IncPostfixExpr(location(data),expr,operation)
        if(item.name=='dec')
            expr=new DecPostfixExpr(location(data),expr,operation)
        if(item.name=='not')
            expr=new NotPrefixExpr(location(data),expr,operation)
        if(item.name=='plus')
            expr=new PlusPrefixExpr(location(data),expr,operation)
        if(item.name=='minus')
            expr=new MinusPrefixExpr(location(data),expr,operation)
        if(item.name=='bit_not')
            expr=new BitNotPrefixExpr(location(data),expr,operation)
        if(item.name=='new')
            expr=new NewPrefixExpr(location(data),expr,operation)
        if(item.name=='cast')
            expr=new CastPrefixExpr(location(data),expr,generate<Type>(item,'type',build)!)
    }
    if(fix_items.length==0&&!operation)
        expr.operation=false
    return expr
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
        .Register('lambda',LambdaFactory)
        .Register('array',ArrayFactory)
        .Register('parenthesized',ParenthesizedFactory)
        .Register('identifier',IdentifierFactory)
        .Register('number',NumberLiteralFactory)
        .Register('string',StringLiteralFactory)
        .Register('boolean',BooleanLiteralFactory)
        .Register('null',NullLiteralFactory)
        .Register('postfix',PostfixFactory)
        .Register('prefix',PrefixFactory)
}