import {ASTNode, SAsmFile, SlangFile, Type} from '../ast/decl'
import {Logger} from '../../infrastructure/logger'
export type SymbolTable=Map<string,ASTNode>
export interface Scope{
    //重载决议需要的
    path:string[]
    state:Map<string,boolean>
    lookup(name:string):ASTNode|null
    insert(name:string,node:ASTNode):void
    implement_set(child:string,father:string):void
    implement(child:string,father:string):boolean
    enter(func?:boolean):void
    leave():void
}
export interface Sema{
    scope:Scope
    logger:Logger
    real_type(type:Type,tool:Sema,generic?:Map<string,Type>):Type
    type_is(a:Type,b:Type,tool:Sema):boolean
    type_sub(child:Type,father:Type,tool:Sema):boolean
    //构建全局符号表,全局operation,cast,function标准化
    global_build(ast:ASTNode,tool:Sema):void
    //标记slib的声明信息的lib_ref=true
    slib_mark(ast:SlangFile[]):SlangFile[]
    //构建局部符号表和检查,operation,cast,function标准化
    decl_check(ast:ASTNode,tool:Sema):void
    expr_check(ast:ASTNode,tool:Sema):ASTNode
    goto_check(ast:ASTNode,tool:Sema):void
}
export type SemaFactory =(node:ASTNode, tool:Sema)=>ASTNode