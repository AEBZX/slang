/*
构造全局符号表
要求输入必须是public static
 */
import {Sema, SemaFactory} from './model'
import {Cast, Class, Enum, Function, Interface, Module, Operation, Using, Variable} from '../ast/slang/block'
import {ASTNode, SlangFile} from '../ast/decl'
import {AnyType} from '../ast/type'
import {cast_name, function_name, operation_name} from './utils/identifier'
function global_name(name:string,tool:Sema){
    return tool.path.join('.')+'.'+name
}
const FunctionFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Function))return node
    const name=global_name(node.name,tool)
    let index:number=0
    if(tool.overload.lookup(name)!=null){
        index=tool.overload.lookup(name)!
        tool.overload.insert(name,index+1)
        index++
    }else
        tool.overload.insert(name,0)
    if(tool.symbol.lookup(name)!=null)
        tool.logger.auto({message:`${name}已经存在了`,location:node.location,level:'error'})
    tool.symbol.insert(function_name(name,index),node)
    return node
}
const ClassInterfaceFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Class||node instanceof Interface))return node
    const name=global_name(node.name,tool)
    if(tool.symbol.lookup(name)!=null)
        tool.logger.auto({message:`${name}已经存在了`,location:node.location,level:'error'})
    tool.symbol.insert(name,node)
    tool.state.set('in_class',true)
    tool.path.push(node.name)
    node.children=node.children.map(item=>tool.global_build(item,tool)) as any as (Cast|Function|Operation|Variable)[]
    tool.state.set('in_class',false)
    tool.path.pop()
    return node
}
const VariableFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Variable))return node
    const name=global_name(node.name,tool)
    if(tool.symbol.lookup(name)!=null)
        tool.logger.auto({message:`${name}已经存在了`,location:node.location,level:'error'})
    tool.symbol.insert(name,node)
    return node
}
const EnumFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Enum))return node
    const name=global_name(node.name,tool)
    if(tool.symbol.lookup(name)!=null)
        tool.logger.auto({message:`${name}已经存在了`,location:node.location,level:'error'})
    tool.symbol.insert(name,node)
    return node
}
//operation,cast都做成普通函数扔给function
const CastFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Cast))return node
    const data=new Function(node.location,cast_name(tool.static_cast_index++),node.modifier,new Map(),node.param,node.cast,node.body)
    data.lib_ref=node.lib_ref
    return tool.global_build(data,tool)
}
const OperationFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Operation))return node
    const data=new Function(node.location,operation_name(node.op),node.modifier,new Map(),node.param,node.ret,node.body)
    data.lib_ref=node.lib_ref
    return tool.global_build(data,tool)
}
const UsingFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Using))return node
    if(tool.symbol.lookup(node.name)!=null)
        tool.logger.auto({message:`${node.name}已经存在了`,location:node.location,level:'error'})
    tool.symbol.insert(node.name,node)
    return node
}
const ModuleFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Module))return node
    tool.path.push(node.name)
    node.children=node.children.map(item=>tool.global_build(item,tool)) as any as (Cast|Function|Operation|Variable)[]
    tool.path.pop()
    if(tool.symbol.lookup(node.name)==null)
        tool.symbol.insert(node.name,node)
    const module=tool.symbol.lookup(node.name)!
    if(!(module instanceof Module)){
        tool.logger.auto({message:`${node.name}已经存在了`,location:node.location,level:'error'})
        return node
    }
    tool.symbol.insert(node.name,new Module(node.location,node.name,node.modifier,[...module.children,...node.children]))
    return node
}
const FileFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof SlangFile))return node
    node.children=node.children.map(item=>tool.global_build(item,tool)) as any as Module[]
    return node
}
function build(node:ASTNode,tool:Sema){
    if(node instanceof SlangFile)
        return FileFactory(node,tool)
    if(node instanceof Module)
        return ModuleFactory(node,tool)
    if(node instanceof Using)
        return UsingFactory(node,tool)
    if(node instanceof Operation)
        return OperationFactory(node,tool)
    if(node instanceof Cast)
        return CastFactory(node,tool)
    if(node instanceof Enum)
        return EnumFactory(node,tool)
    if(node instanceof Variable)
        return VariableFactory(node,tool)
    if(node instanceof Class||node instanceof Interface)
        return ClassInterfaceFactory(node,tool)
    if(node instanceof Function)
        return FunctionFactory(node,tool)
    return node
}
export function BuildSemaFactory(factory:Sema){
    factory.global_build=build
    return factory
}