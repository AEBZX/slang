import {Operand, Type} from '../decl'
import {SourceLocation} from '../../../infrastructure/logger'
//语义:直接数,比如name,123,'123',true,false
export class LiteralOperand extends Operand{
    constructor(location:SourceLocation,public data:string) {
        super(location)
    }
}
export class NumberLiteralOperand extends LiteralOperand{}
export class StringLiteralOperand extends LiteralOperand{}
export class BooleanLiteralOperand extends LiteralOperand{}
export class NullLiteralOperand extends LiteralOperand{}
export class IdentifierOperand extends LiteralOperand{
    constructor(location:SourceLocation,name:string) {
        super(location,name)
    }
}
//命令语义,如add a b
export class CommandOperand extends Operand{
    constructor(location:SourceLocation,public operation:boolean) {
        super(location)
    }
}
export class UnaryOperand extends CommandOperand{
    constructor(location:SourceLocation,public value:LiteralOperand,public operation:boolean) {
        super(location,operation)
    }
}
export class AddrOfOperand extends UnaryOperand{}
export class DerefOfOperand extends UnaryOperand{}
export class MinusOperand extends UnaryOperand{}
export class NotOperand extends UnaryOperand{}
export class PlusOperand extends UnaryOperand{}
export class BitNotOperand extends UnaryOperand{}
export class PostIncOperand extends UnaryOperand{}
export class PostDecOperand extends UnaryOperand{}
export class PreIncOperand extends UnaryOperand{}
export class PreDecOperand extends UnaryOperand{}
export class PopOperand extends CommandOperand{}
export class OutOperand extends CommandOperand{}
export class IntGetOperand extends CommandOperand{}
export class AllocOperand extends CommandOperand{
    constructor(location:SourceLocation,public size:LiteralOperand) {
        super(location,false)
    }
}
export class TypeCastOperand extends CommandOperand{
    constructor(location:SourceLocation,public value:LiteralOperand,public cast_type:Type) {
        super(location,false)
    }
}
export class IndexOperand extends CommandOperand{
    constructor(location:SourceLocation,public value:LiteralOperand,public index:LiteralOperand,operation:boolean) {
        super(location,operation)
    }
}
export class MemberOperand extends CommandOperand{
    constructor(location:SourceLocation,public value:Operand,public name:string) {
        super(location,false)
    }
}
export class CallOperand extends CommandOperand{
    constructor(location:SourceLocation,public value:LiteralOperand,public generic:Type[],public args:LiteralOperand[],operation:boolean) {
        super(location,operation)
    }
}
export class BinaryOperand extends CommandOperand{
    constructor(location:SourceLocation,public left:LiteralOperand,public right:LiteralOperand,public op:string,operation:boolean) {
        super(location,operation)
    }
}