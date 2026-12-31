import {ASTNode} from '../ast/decl'

export type SymbolTable=Map<string,ASTNode>
export interface Scope{
    lookup(name:string):ASTNode|null
    insert(name:string,node:ASTNode):void
    enter():void
    leave():void
}