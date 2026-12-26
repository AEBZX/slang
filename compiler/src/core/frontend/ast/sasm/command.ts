import {Command, Operand} from '../decl'
import {SourceLocation} from '../../../infrastructure/logger'
export class MOV extends Command{
    constructor(location:SourceLocation,public left:Operand,public right:Operand) {
        super(location)
    }
}
export class BINARY extends Command{
    constructor(location:SourceLocation,public operation:string,public left:Operand,public right:Operand) {
        super(location)
    }
}
export class CALL extends Command{
}