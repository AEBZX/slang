import {SourceLocation} from '../../infrastructure/logger'

export interface ASTNode{
    readonly location:SourceLocation
    type:Type|null
}
export class Expr implements ASTNode{
    operation:string=''
    cast:string=''
    constructor(public location:SourceLocation) {
    }
    type: Type|null=null
}
export class Stmt implements ASTNode{
    constructor(public location:SourceLocation) {}
    type: Type|null=null
}
export class Block implements ASTNode{
    constructor(public location:SourceLocation) {
    }
    type: Type|null=null
}
export class Type implements ASTNode{
    constructor(public location:SourceLocation) {
    }
    type: Type|null=null
}