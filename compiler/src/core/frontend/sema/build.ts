/*
构造全局符号表
要求输入必须是public static
 */
import {Sema, SemaFactory} from './model'
import {Cast, Class, Enum, Function, Interface, Operation, Variable} from '../ast/slang/block'
import {ASTNode} from '../ast/decl'
import {AnyType} from '../ast/type'
function global_name(name:string,tool:Sema){
    return tool.scope.path.join('.')+'.'+name
}
const FunctionFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Function))return node
    const name=global_name(node.name,tool)
    tool.scope.insert(global_name(node.name,tool),node)
    return node
}
const ClassInterfaceFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Class||node instanceof Interface))return node
    tool.scope.insert(global_name(node.name,tool),node)
    tool.scope.state.set('in_class',true)
    tool.scope.path.push(node.name)
    node.children=node.children.map(item=>tool.global_build(item,tool)) as any as (Cast|Function|Operation|Variable)[]
    tool.scope.state.set('in_class',false)
    tool.scope.path.pop()
    return node
}
const VariableFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Variable))return node
    if(node.modifier.public_&&node.modifier.static_)
        tool.scope.insert(global_name(node.name,tool),node)
    return node
}
const EnumFactory:SemaFactory=(node:ASTNode, tool):ASTNode=>{
    if(!(node instanceof Enum))return node
    if(node.modifier.public_)
        tool.scope.insert(global_name(node.name,tool),node)
    return node
}