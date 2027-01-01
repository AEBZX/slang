import {ASTNode, SAsmFile, SlangFile, Type} from '../ast/decl'
import {Logger} from '../../infrastructure/logger'
export type SymbolTable=Map<string,ASTNode>
export interface Scope{
    lookup(name:string):ASTNode|null
    insert(name:string,node:ASTNode):void
    implement_set(child:string,father:string):void
    implement(child:string,father:string):boolean
    enter(func?:boolean,no_func?:boolean):void
    leave():void
}
export interface Sema{
    scope:Scope
    logger:Logger
    real_type(type:Type,tool:Sema,generic?:Map<string,Type>):Type
    type_is(a:Type,b:Type,tool:Sema):boolean
    type_sub(child:Type,father:Type,tool:Sema):boolean
    //标记slib的声明信息的lib_ref=true
    slib_mark(ast:SlangFile[]):SlangFile[]
    decl_check(ast:ASTNode):void
    expr_check(ast:ASTNode):ASTNode
    goto_check(ast:ASTNode):void
}
export type SemaFactory=(node:ASTNode,tool:Sema)=>ASTNode