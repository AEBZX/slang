import {Operand} from '../decl'
import {SourceLocation} from '../../../infrastructure/logger'

export class LiteralOperand extends Operand{
    constructor(location:SourceLocation,public data:string) {
        super(location)
    }
}
export class NumberLiteralOperand extends LiteralOperand{}
export class StringLiteralOperand extends LiteralOperand{}
export class BooleanLiteralOperand extends LiteralOperand{}
export class NullLiteralOperand extends LiteralOperand{}
export class IdentifierOperand extends Operand{
    constructor(location:SourceLocation,public name:string) {
        super(location)
    }
}
export class AddrOfOperand extends Operand{
    constructor(location:SourceLocation,public value:LiteralOperand) {
        super(location)
    }
}
export class DerefOfOperand extends Operand{
    constructor(location:SourceLocation,public value:IdentifierOperand) {
        super(location)
    }
}
export class IndexOperand extends Operand{
    constructor(location:SourceLocation,public value:Operand,public index:LiteralOperand) {
        super(location)
    }
}