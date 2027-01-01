import {Sema, SemaFactory} from '../model'
import {Block, SlangFile} from '../../ast/decl'
import {Class, Enum, Interface, Module, Function, Variable, Operation, Cast, Using} from '../../ast/slang/block'
function mark(ast:Block|SlangFile):Block|SlangFile{
    if(ast instanceof SlangFile){
        ast.children=ast.children.map(item=>mark(item)) as Module[]
        return ast
    }
    ast.lib_ref=true
    if(ast instanceof Class||ast instanceof Interface||ast instanceof Module)
        ast.children=ast.children.map(item=>mark(item)) as Block[]
    return ast
}
function slib_mark(ast:SlangFile[]):SlangFile[]{
    return ast.map(item=>mark(item)) as SlangFile[]
}
export function SlibMarkSemaFactory(factory:Sema){
    factory.slib_mark=slib_mark
    return factory
}