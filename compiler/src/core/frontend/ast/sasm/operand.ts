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
    constructor(location:SourceLocation) {
        super(location)
    }
}
export class UnaryOperand extends Operand{
    constructor(location:SourceLocation,public value:Operand) {
        super(location)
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
export class TypeCastOperand extends UnaryOperand{}
export class IndexOperand extends Operand{
    constructor(location:SourceLocation,public value:Operand,public index:LiteralOperand) {
        super(location)
    }
}
export class MemberOperand extends Operand{
    constructor(location:SourceLocation,public value:Operand,public name:string) {
        super(location)
    }
}
export class CallOperand extends Operand{
    constructor(location:SourceLocation,public value:Operand,public generic:Type[],public args:Operand[]) {
        super(location)
    }
}
export class BinaryOperand extends Operand{
    constructor(location:SourceLocation,public left:Operand,public right:Operand,public op:string) {
        super(location)
    }
}