import {Expr, SlangASTNode, Stmt, Type} from '../decl'
import {SourceLocation} from '../../../infrastructure/logger'
export class VarDeclStmt extends Stmt{
    constructor(location:SourceLocation,public name:string,public type:Type,public value:Expr,public operation:boolean) {
        super(location)
    }
}
export class AssignStmt extends Stmt{
    constructor(location:SourceLocation,public left:Expr,public right:Expr,public op:string,public operation:boolean) {
        super(location)
    }
}
export class ExprStmt extends Stmt{
    constructor(location:SourceLocation,public expr:Expr) {
        super(location)
    }
}
export class AwaitStmt extends Stmt{
    constructor(location:SourceLocation,public stmt:Stmt) {
        super(location)
    }
}
export class ReturnStmt extends Stmt{
    constructor(location:SourceLocation,public value:Expr) {
        super(location)
    }
}
export class ThrowStmt extends Stmt{
    constructor(location:SourceLocation,public value:Expr) {
        super(location)
    }
}
export class BreakStmt extends Stmt{
    constructor(location:SourceLocation) {
        super(location)
    }
}
export class ContinueStmt extends Stmt{
    constructor(location:SourceLocation) {
        super(location)
    }
}
export class LabelStmt extends Stmt{
    constructor(location:SourceLocation,public label:string) {
        super(location)
    }
}
export class GotoStmt extends Stmt{
    constructor(location:SourceLocation,public label:string) {
        super(location)
    }
}
export class DeleteStmt extends Stmt{
    constructor(location:SourceLocation,public expr:Expr) {
        super(location)
    }
}
export class IfStmt extends Stmt{
    constructor(location:SourceLocation,public cond:Expr,public then:Stmt,public otherwise:Stmt) {
        super(location)
    }
}
export class SwitchStmt extends Stmt{
    constructor(location:SourceLocation,public cond:Expr,public case_:SwitchCaseStmt[],public default_:Stmt) {
        super(location)
    }
}
export class SwitchCaseStmt extends Stmt{
    constructor(location:SourceLocation,public cond:Expr,public stmt:Stmt) {
        super(location)
    }
}
export class WhileStmt extends Stmt {
    constructor(location: SourceLocation, public cond: Expr, public body: Stmt) {
        super(location)
    }
}
export class ForStmt extends Stmt{
    constructor(location:SourceLocation,public init:VarDeclStmt,public cond:Expr,public step:Stmt,public body:Stmt) {
        super(location)
    }
}
export class TryStmt extends Stmt{
    constructor(location:SourceLocation,public try_body:Stmt,public catch_name:string,public catch_type:Type,public catch_body:Stmt,public finally_body:Stmt) {
        super(location)
    }
}
export class LockStmt extends Stmt{
    constructor(location:SourceLocation,public expr:Expr,public body:Stmt) {
        super(location)
    }
}
export class ListStmt extends Stmt{
    constructor(location:SourceLocation,public stmts:Stmt[]) {
        super(location)
    }
}