import {Command, Operand, Type} from '../decl'
import {SourceLocation} from '../../../infrastructure/logger'
import {LiteralOperand} from './operand'
export class DeclCommand extends Command{
    constructor(location:SourceLocation,public name:string,public type:Type,public operand:LiteralOperand,public operation:boolean) {
        super(location)
    }
}
export class AssignCommand extends Command{
    constructor(location:SourceLocation,public name:Operand,public operand:Operand,public operation:boolean) {
        super(location)
    }
}
export class OperandCommand extends Command{
    constructor(location:SourceLocation,public operand:Operand) {
        super(location)
    }
}
export class RetCommand extends Command{
    constructor(location:SourceLocation,public operand:LiteralOperand) {
        super(location)
    }
}
export class PushCommand extends Command{
    constructor(location:SourceLocation,public operand:LiteralOperand) {
        super(location)
    }
}
export class LockCommand extends Command{
    constructor(location:SourceLocation,public operand:LiteralOperand) {
        super(location)
    }
}
export class UnlockCommand extends Command{}
export class IntCommand extends Command{
    constructor(location:SourceLocation,public operand:LiteralOperand) {
        super(location)
    }
}
//插异常桩
export class IntSetCommand extends Command{
    constructor(location:SourceLocation,public catch_:string) {
        super(location)
    }
}
export class JmpCommand extends Command{
    constructor(location:SourceLocation,public label:string) {
        super(location)
    }
}
export class JzCommand extends Command{
    constructor(location:SourceLocation,public cond:LiteralOperand,public true_goto:string,public false_goto:string) {
        super(location)
    }
}
export class AwaitCommand extends Command{
    constructor(location:SourceLocation,public body:string) {
        super(location)
    }
}
export class DeleteCommand extends Command{
    constructor(location:SourceLocation,public operand:LiteralOperand,public size:LiteralOperand) {
        super(location)
    }
}
export class InCommand extends Command{
    constructor(location:SourceLocation,public operand:LiteralOperand) {
        super(location)
    }
}