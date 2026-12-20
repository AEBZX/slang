import {MatchResult, SlangASTFactory} from '../../model'
import {Token} from '../../../lex/tokenizer/model'
import {Cast, Class, Enum, Function, Interface, Module, Operation, Using, Variable} from '../../../ast/slang/block'
import {location} from '../../utils/location'
import {Block, Expr, Link, Modifier, Stmt, Type,File} from '../../../ast/decl'
import {NullLiteralExpr} from '../../../ast/slang/expr'
import {AutoType} from '../../../ast/slang/type'
import {SlangFactory} from '../../utils/factory'

const LinkFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const alias=(data.index[1] as Token).value
    const as_list=(data.index[3] as MatchResult)?.index as MatchResult[]
    const as=as_list.map(i=>{
        return (i?.key.get('name_chain')?.index[0] as Token).value
    })
    return new Link(location(data),alias,as)
}
const ModifierFactory:SlangASTFactory=(data, logger, build)=>{
    if(data==null)return null
    const modifier_list:string[]=[]
    for(const modifier of data.index as MatchResult[])
        modifier_list.push((modifier?.index[0] as Token).value)
    if(modifier_list.length!=new Set(modifier_list).size)
        logger.auto({
            location:location(data),
            message:'修饰符重复了哥们',
            level:'warn'
        })
    //矛盾修饰符
    if(
        (modifier_list.includes('public')&&modifier_list.includes('private'))||
        (modifier_list.includes('static')&&modifier_list.includes('instance'))
    )
        logger.auto({
            location:location(data),
            message:'修饰符矛盾了,编译器无法占卜出你所希望的修饰符',
            level:'error'
        })
    return new Modifier(location(data),modifier_list.includes('public'),modifier_list.includes('static'))
}
const ModuleFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const modifier=build(data.index[0] as MatchResult) as Modifier
    const name=(data.index[1] as Token).value
    const children=(data.key.get('children') as MatchResult)?.index as MatchResult[]
    return new Module(location(data),name,modifier,children.map(i=>build(i) as Block))
}
const InterfaceFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const modifier=build(data.index[0] as MatchResult) as Modifier
    const name=(data.index[1] as Token).value
    const generic:Map<string,Type>=new Map()
    const children=((data.key.get('children') as MatchResult)?.index as MatchResult[]).map(i=>build(i) as Block)
    const has_generic=data.key.has('generic')
    if(has_generic){
        const generic_list=(data.key.get('generic') as MatchResult)?.index as MatchResult[]
        for(const generic_item of generic_list){
            const name=(generic_item?.index[0] as Token).value
            const type=build(generic_item?.index[2] as MatchResult) as Type
            generic.set(name,type)
        }
    }
    for(const item of children)
        if(item instanceof Module||item instanceof Class||item instanceof Interface||item instanceof Using||item instanceof Enum)
            logger.auto({
                location:item.location,
                message:'接口中出现模块,类,接口,枚举和类型别名你何意味啊',
                level:'error'
            })
    return new Interface(location(data),name,modifier,generic,children as (Variable|Function|Operation|Cast)[])
}
const ClassFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const modifier=build(data.index[0] as MatchResult) as Modifier
    const name=(data.index[1] as Token).value
    const generic:Map<string,Type>=new Map()
    const children=((data.key.get('children') as MatchResult)?.index as MatchResult[]).map(i=>build(i) as Block)
    const has_generic=data.key.has('generic')
    if(has_generic){
        const generic_list=(data.key.get('generic') as MatchResult)?.index as MatchResult[]
        for(const generic_item of generic_list){
            const name=(generic_item?.index[0] as Token).value
            const type=build(generic_item?.index[2] as MatchResult) as Type
            generic.set(name,type)
        }
    }
    for(const item of children)
        if(item instanceof Module||item instanceof Interface||item instanceof Using||item instanceof Enum)
            logger.auto({
                location:item.location,
                message:'类中出现模块,接口,枚举和类型别名你何意味啊',
                level:'error'
            })
    const extends_=build(data.key.get('extends_') as MatchResult) as Type
    const implement_=build(data.key.get('implement_') as MatchResult) as Type
    return new Class(location(data),name,modifier,generic,children as (Variable|Function|Operation|Cast)[],extends_,implement_)
}
const FunctionFactory:SlangASTFactory=(data,logger,build)=> {
    if (data == null) return null
    const modifier = build(data.index[0] as MatchResult) as Modifier
    const name = (data.index[1] as Token).value
    const generic: Map<string, Type> = new Map()
    const param: Map<string, Type> = new Map()
    const ret = build(data.index[5] as MatchResult) as Type
    const body = build(data.index[9] as MatchResult) as Stmt
    const has_generic = data.key.has('generic')
    if (has_generic) {
        const generic_list = (data.key.get('generic') as MatchResult)?.index as MatchResult[]
        for (const generic_item of generic_list) {
            const name = (generic_item?.index[0] as Token).value
            const type = build(generic_item?.index[2] as MatchResult) as Type
            generic.set(name, type)
        }
    }
    const param_list=(data.key.get('param') as MatchResult)?.index as MatchResult[]
    for(const param_item of param_list){
        const name=(param_item?.index[0] as Token).value
        const type=build(param_item?.index[2] as MatchResult) as Type
        param.set(name,type)
    }
    return new Function(location(data),name,modifier,generic,param,ret,body)
}
const UsingFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const modifier=build(data.index[0] as MatchResult) as Modifier
    const name=(data.index[1] as Token).value
    const using=build(data.index[5] as MatchResult) as Type
    const generic:Map<string,Type>=new Map()
    const has_generic=data.key.has('generic')
    if(has_generic){
        const generic_list=(data.key.get('generic') as MatchResult)?.index as MatchResult[]
        for(const generic_item of generic_list){
            const name=(generic_item?.index[0] as Token).value
            const type=build(generic_item?.index[2] as MatchResult) as Type
            generic.set(name,type)
        }
    }
    return new Using(location(data),name,modifier,using,generic)
}
const EnumFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const modifier=build(data.index[0] as MatchResult) as Modifier
    const name=(data.index[1] as Token).value
    const children=(data.key.get('children') as MatchResult)?.index as MatchResult[]
    return new Enum(location(data),name,modifier,children.map(i=>(i?.index[0] as Token).value))
}
const VariableFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const modifier=build(data.index[0] as MatchResult) as Modifier
    const name=(data.index[1] as Token).value
    const type=build(data.index[3] as MatchResult) as Type
    const has_value=data.key.has('value')
    const value=has_value?build(data.key.get('value') as MatchResult) as Expr:new NullLiteralExpr(location(data))
    if(type instanceof AutoType&&!has_value)
        logger.auto({
            location:location(data),
            message:'在此处使用了auto类型,但是没有初始化,编译器无法占卜出你想要的类型',
            level:'error'
        })
    return new Variable(location(data),name,modifier,type,value)
}
const OperationFactory:SlangASTFactory=(data,logger,build)=> {
    if (data == null) return null
    const modifier = build(data.index[0] as MatchResult) as Modifier
    const name = (data.index[1] as Token).value
    const op = ((data.index[4] as MatchResult)!.index[0] as Token).value
    const param: Map<string, Type> = new Map()
    const ret = build(data.index[8] as MatchResult) as Type
    const body = build(data.index[9] as MatchResult) as Stmt
    const param_list = (data.key.get('param') as MatchResult)?.index as MatchResult[]
    for (const param_item of param_list) {
        const name = (param_item?.index[0] as Token).value
        const type = build(param_item?.index[2] as MatchResult) as Type
        param.set(name, type)
    }
    return new Operation(location(data),name,modifier,op,param,ret,body)
}
const CastFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const modifier=build(data.index[0] as MatchResult) as Modifier
    const name=(data.index[1] as Token).value
    const cast=build(data.index[4] as MatchResult) as Type
    const body=build(data.index[8] as MatchResult) as Stmt
    const param_list=(data.key.get('param') as MatchResult)?.index as MatchResult[]
    const param:Map<string,Type>=new Map()
    for(const param_item of param_list){
        const name=(param_item?.index[0] as Token).value
        const type=build(param_item?.index[2] as MatchResult) as Type
        param.set(name,type)
    }
    return new Cast(location(data),name,modifier,param,cast,body)
}
const FileFactory:SlangASTFactory=(data,logger,build)=>{
    const link=(data?.key.get('link')?.index as MatchResult[]).map(i=>build(i) as Link)
    const children=(data?.key.get('children')?.index as MatchResult[]).map(i=>build(i) as Block)
    for(const item of children)
        if(!(item instanceof Module))
            logger.auto({
                location:item.location,
                message:'文件顶层只能有模块',
                level:'error'
            })
    return new File(location(data),'',link,children.filter(i=>i instanceof Module))
}
export function BlockFactory(factory:SlangFactory){
    return factory.Register('link',LinkFactory)
        .Register('modifier',ModifierFactory)
        .Register('module',ModuleFactory)
        .Register('enum',EnumFactory)
        .Register('variable',VariableFactory)
        .Register('operation',OperationFactory)
        .Register('cast',CastFactory)
        .Register('interface',InterfaceFactory)
        .Register('class',ClassFactory)
        .Register('function',FunctionFactory)
        .Register('using',UsingFactory)
        .EntrySet(FileFactory)
}