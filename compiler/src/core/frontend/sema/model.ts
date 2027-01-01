import {ASTNode, Type} from '../ast/decl'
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
    type_sub(father:Type,child:Type,tool:Sema):boolean
}
export type factory=(name:string,node:ASTNode,tool:Sema)=>ASTNode