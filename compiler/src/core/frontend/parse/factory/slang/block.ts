import {Factory, MatchResult, SlangASTFactory} from '../../model'
import {Token} from '../../../lex/tokenizer/model'
import {Cast, Class, Enum, Function, Interface, Module, Operation, Using, Variable} from '../../../ast/slang/block'
import {location} from '../../utils/location'
import {Block, Expr, Link, Modifier, Stmt, Type,SlangFile} from '../../../ast/decl'
import {NullLiteralExpr} from '../../../ast/slang/expr'
import {AnyType, AutoType} from '../../../ast/type'
import {SFactory} from '../../utils/factory'
import {child_get, each_child, generate, has_child, token_get} from '../util'
import {DoGenericData, DoGenericIden, DoParamIden} from '../shared'

const LinkFactory:SlangASTFactory=(data,logger,build)=>{
    const alias=token_get(data,'name')!
    const name_chain=child_get<MatchResult>(data,'as')
    let name:string[]=[]
    each_child(name_chain,(index,item)=>{
        name.push(token_get(item,'name')!)
    })
    return new Link(location(data),alias,name)
}
const ModifierFactory:SlangASTFactory=(data, logger, build)=>{
    const modifier_list:string[]=[]
    each_child(data,(index,item)=>{
        modifier_list.push(item?.data?.value??'')
    })
    if(modifier_list.length!=new Set(modifier_list).size)
        logger.auto({location:location(data),message:'修饰符重复出现了',level:'warn'})
    if(
        (modifier_list.includes('public')&&modifier_list.includes('private'))||
        (modifier_list.includes('static')&&modifier_list.includes('instance'))
    )
        logger.auto({
            location:location(data),
            message:'有互斥的修饰符,编译器无法占卜出你想要的修饰符',
            level:'error'
        })
    const static_:boolean|null=
        modifier_list.includes('instance')?false:
            modifier_list.includes('static')?true:
                null
    const public_=modifier_list.includes('public')?true:
        modifier_list.includes('private')?false:
            null
    return new Modifier(location(data),public_,static_)
}
const ModuleFactory:SlangASTFactory=(data,logger,build)=>{
    const modifier=generate<Modifier>(data,'modifier',build)!
    const name=token_get(data,'name')!
    let block:Block[]=[]
    each_child(child_get<MatchResult>(data,'children'),(index,item)=>{
        block.push(build(item) as Block)
    })
    return new Module(location(data),name,modifier,block)
}
const InterfaceFactory:SlangASTFactory=(data,logger,build)=>{
    const modifier=generate<Modifier>(data,'modifier',build)!
    const name=token_get(data,'name')!
    const generic=DoGenericIden(data,build)
    let block:Block[]=[]
    each_child(child_get<MatchResult>(data,'children'),(index,item)=>{
        block.push(build(item) as Block)
    })
    for(const i of block)
        if(!(i instanceof Variable||i instanceof Function||i instanceof Operation||i instanceof Cast))
            logger.auto({
                location:location(data),
                message:`接口${name}中包含了编译器不让你包含的成员${i.name}`,
                level:'error'
            })
    return new Interface(location(data),name,modifier,generic,block as (Variable | Function | Operation | Cast)[])
}
const ClassFactory:SlangASTFactory=(data,logger,build)=>{
    const modifier=generate<Modifier>(data,'modifier',build)!
    const name=token_get(data,'name')!
    const generic=DoGenericIden(data,build)
    let block:Block[]=[]
    each_child(child_get<MatchResult>(data,'children'),(index,item)=>{
        block.push(build(item) as Block)
    })
    const has_extends=has_child(data,'extends')
    const has_implements=has_child(data,'implements')
    const extends_=has_extends?generate<Type>(child_get(data,'extends'),'type',build)!:
        new AnyType(location(data))
    const implements_=has_implements?generate<Type>(child_get(data,'implements'),'type',build)!:
        new AnyType(location(data))
    for(const i of block)
        if(!(i instanceof Variable||i instanceof Function||i instanceof Operation||i instanceof Cast))
            logger.auto({
                location:location(data),
                message:`类${name}中包含了编译器不让你包含的成员${i.name}`,
                level:'error'
            })
    return new Class(location(data),name,modifier,generic,block as (Variable | Function | Operation | Cast)[],extends_,implements_)
}
const FunctionFactory:SlangASTFactory=(data,logger,build)=> {
    const name=token_get(data,'name')!
    const modifier=generate<Modifier>(data,'modifier',build)!
    const generic=DoGenericIden(data,build)
    const param=DoParamIden(data,build)
    const ret_type=generate<Type>(data,'type',build)!
    const body=generate<Stmt>(data,'stmt',build)!
    return new Function(location(data),name,modifier,generic,param,ret_type,body)
}
const UsingFactory:SlangASTFactory=(data,logger,build)=>{
    const name=token_get(data,'name')!
    const modifier=generate<Modifier>(data,'modifier',build)!
    const type=generate<Type>(data,'type',build)!
    const generic=DoGenericIden(data,build)
    return new Using(location(data),name,modifier,type,generic)
}
const EnumFactory:SlangASTFactory=(data,logger,build)=>{
    const name=token_get(data,'name')!
    const modifier=generate<Modifier>(data,'modifier',build)!
    const children=child_get<MatchResult>(data,'children')
    let block:string[]=[]
    each_child(children,(index,item)=>{
        block.push(token_get(item,'name')!)
    })
    if(block.length!=new Set(block).size)
        logger.auto({
            location:location(data),
            message:`枚举${name}中包含了重复的成员`,
            level:'error'
        })
    return new Enum(location(data),name,modifier,block)
}
const VariableFactory:SlangASTFactory=(data,logger,build)=>{
    const name=token_get(data,'name')!
    const modifier=generate<Modifier>(data,'modifier',build)!
    const type=generate<Type>(data,'type',build)!
    const has_value=has_child(data,'value')
    const value=has_value?generate<Expr>(child_get(data,'value'),'expr',build)!:
        new NullLiteralExpr(location(data))
    if(type instanceof AutoType&&!has_value)
        logger.auto({
            location:location(data),
            message:`变量${name}使用了auto类型,但是没有初始化,编译器无法占卜出你想要的类型`,
            level:'error'
        })
    return new Variable(location(data),name,modifier,type,value)
}
const OperationFactory:SlangASTFactory=(data,logger,build)=> {
    const name=token_get(data,'name')!
    const modifier=generate<Modifier>(data,'modifier',build)!
    const param=DoParamIden(data,build)
    const ret_type=generate<Type>(data,'type',build)!
    const op=token_get(data,'op')!
    const body=generate<Stmt>(data,'stmt',build)!
    return new Operation(location(data),name,modifier,op,param,ret_type,body)
}
const CastFactory:SlangASTFactory=(data,logger,build)=>{
    const name=token_get(data,'name')!
    const modifier=generate<Modifier>(data,'modifier',build)!
    const ret_type=generate<Type>(data,'type',build)!
    const param=DoParamIden(data,build)!
    const body=generate<Stmt>(data,'stmt',build)!
    return new Cast(location(data),name,modifier,param,ret_type,body)
}
const FileFactory:SlangASTFactory=(data,logger,build)=>{
    const links=child_get<MatchResult>(data,'link')
    let link:Link[]=[]
    each_child(links,(index,item)=>{
        link.push(build(item) as Link)
    })
    const blocks=child_get<MatchResult>(data,'children')
    let block:Block[]=[]
    each_child(blocks,(index,item)=>{
        block.push(build(item) as Block)
    })
    for(const i of block)
        if(!(i instanceof Module||i instanceof Interface||i instanceof Class||i instanceof Function))
            logger.auto({
                location:location(data),
                message:`文件中包含了编译器不让你包含的成员${i.name}`,
                level:'error'
            })
    //文件名让driver着色
    return new SlangFile(location(data),'',link,block.filter(i=>i instanceof Module) as Module[])
}
export function block_factory_register(factory:Factory){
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