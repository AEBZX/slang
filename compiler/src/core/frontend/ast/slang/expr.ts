import {Expr, SlangASTNode, Stmt, Type} from '../decl'
import {SourceLocation} from '../../../infrastructure/logger'
export class PrimaryExpr extends Expr{}
export class LiteralExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public value:string='') {
        super(location,false)
    }
}
export class NumberLiteralExpr extends LiteralExpr{}
export class BooleanLiteralExpr extends LiteralExpr{}
export class NullLiteralExpr extends LiteralExpr{}
export class IdentifierExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public name:string) {
        super(location,false)
    }
}
export class ArrayExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public elements:Expr[]) {
        super(location,false)
    }
}
export class LambdaExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public generic:Map<string,Type>,public params:Map<string,Type>,public ret:Type,public body:Stmt) {
        super(location,false)
    }
}
export class PostfixExpr extends Expr{
    constructor(location:SourceLocation,public expr:Expr,operation:boolean) {
        super(location,operation)
    }
}
export class IncPostfixExpr extends PostfixExpr{}
export class DecPostfixExpr extends PostfixExpr{}
export class MemberPostfixExpr extends PostfixExpr{
    constructor(location:SourceLocation,expr:Expr,public member:string) {
        super(location,expr,false)
    }
}
export class IndexPostfixExpr extends PostfixExpr{
    constructor(location:SourceLocation,expr:Expr,public index:Expr,operation:boolean) {
        super(location,expr,operation)
    }
}
export class ArgPostfixExpr extends PostfixExpr {
    constructor(location: SourceLocation, expr: Expr,public generic:Type[], public args: Expr[],operation:boolean) {
        super(location, expr,operation)
    }
}
export class PrefixExpr extends Expr{
    constructor(location:SourceLocation,public expr:Expr,operation:boolean) {
        super(location,operation)
    }
}
export class IncPrefixExpr extends PrefixExpr{}
export class DecPrefixExpr extends PrefixExpr{}
export class CastPrefixExpr extends PrefixExpr{
    constructor(location:SourceLocation,expr:Expr,public cast_type:Type) {
        super(location,expr,false)
    }
}
export class NotPrefixExpr extends PrefixExpr{}
export class MinusPrefixExpr extends PrefixExpr{}
export class BitNotPrefixExpr extends PrefixExpr{}
export class PlusPrefixExpr extends PrefixExpr{}
export class AddrOfPrefixExpr extends PrefixExpr{}
export class DerefPrefixExpr extends PrefixExpr{}
export class NewPrefixExpr extends PrefixExpr{}
export class BinaryExpr extends Expr{
    constructor(location:SourceLocation,public left:Expr,public right:Expr,public op:string,operation:boolean) {
        super(location,operation)
    }
}
export class TernaryExpr extends Expr{
    constructor(location:SourceLocation,public cond:Expr,public left:Expr,public right:Expr) {
        super(location,false)
    }
}