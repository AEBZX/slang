import { SourceLocation } from '../../../infrastructure/logger'
import {ASTNode, Block, Expr, Modifier, SlangASTNode, Stmt, Type} from '../decl'
import {LambdaExpr} from './expr'

export class Module extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public children:Block[]) {
        super(location,name,modifier)
    }
}
export class Interface extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public generic:Map<string,Type>,public children:(Variable|Function|Operation|Cast)[]) {
        super(location,name,modifier)
    }
}
export class Class extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public generic:Map<string,Type>,public children:(Variable|Function|Operation|Cast)[],public extends_:Type,public implement_:Type) {
        super(location,name,modifier)
    }
}
export class Function extends Block{
    index:number=0
    constructor(location: SourceLocation,name:string,modifier:Modifier,public generic:Map<string,Type>,public param:Map<string,Type>,public ret:Type,public body:Stmt) {
        super(location,name,modifier)
    }
}
export class Enum extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public children:string[]) {
        super(location,name,modifier)
    }
}
export class Variable extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public type:Type,public value:Expr) {
        super(location,name,modifier)
    }
}
export class Operation extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public op:string,public param:Map<string,Type>,public ret:Type,public body:Stmt) {
        super(location,name,modifier)
    }
}
export class Cast extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public param:Map<string,Type>,public cast:Type,public body:Stmt) {
        super(location,name,modifier)
    }
}
export class Using extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public using:Type,public generic:Map<string,Type>) {
        super(location,name,modifier)
    }
}