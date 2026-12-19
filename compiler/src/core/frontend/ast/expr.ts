import {Block, Expr, Stmt, Type} from './decl'
import {SourceLocation} from '../../infrastructure/logger'

export class PrimaryExpr extends Expr{}
export class LiteralExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public value:string='') {
        super(location)
    }
}
export class NumberLiteralExpr extends LiteralExpr{}
export class StringLiteralExpr extends LiteralExpr{}
export class BoolLiteralExpr extends LiteralExpr{}
export class NullLiteralExpr extends LiteralExpr{}
export class IdentifierExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public name:string) {
        super(location)
    }
}
export class ArrayExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public elements:Expr[]) {
        super(location)
    }
}
export class LambdaExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public generic:Map<string,Type>,public params:Map<string,Type>,public ret:Type,public body:Stmt) {
        super(location)
    }
}
export class PostfixExpr extends Expr{
    constructor(location:SourceLocation,public expr:Expr) {
        super(location)
    }
}
export class IncrementPostfixExpr extends PostfixExpr{}
export class DecrementPostfixExpr extends PostfixExpr{}
export class MemberPostfixExpr extends PostfixExpr{
    constructor(location:SourceLocation,expr:Expr,public member:string) {
        super(location,expr)
    }
}
export class IndexPostfixExpr extends PostfixExpr{
    constructor(location:SourceLocation,expr:Expr,public index:Expr) {
        super(location,expr)
    }
}
export class ArgumentsPostfixExpr extends PostfixExpr {
    call_target:string=''
    add_this:string=''
    constructor(location: SourceLocation, expr: Expr,public generic:Type[], public args: Expr[]) {
        super(location, expr)
    }
}
export class PrefixExpr extends Expr{
    constructor(location:SourceLocation,public expr:Expr) {
        super(location)
    }
}
export class IncrementPrefixExpr extends PrefixExpr{}
export class DecrementPrefixExpr extends PrefixExpr{}
export class CastPrefixExpr extends PrefixExpr{
    constructor(location:SourceLocation,expr:Expr,public cast_type:Type) {
        super(location,expr)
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
    constructor(location:SourceLocation,public left:Expr,public right:Expr,public op:string) {
        super(location)
    }
}
export class TernaryExpr extends Expr{
    constructor(location:SourceLocation,public cond:Expr,public left:Expr,public right:Expr) {
        super(location)
    }
}