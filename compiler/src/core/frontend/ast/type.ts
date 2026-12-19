import {Type} from './decl'
import {SourceLocation} from '../../infrastructure/logger'

export class NumberType extends Type{}
export class BooleanType extends Type{}
export class VoidType extends Type{}
export class FixType extends Type{
    constructor(location:SourceLocation,public element:Type) {
        super(location)
    }
}
export class ArrayType extends FixType{}
export class PointerType extends FixType{}
export class RefType extends FixType{}
export class LambdaType extends Type{
    constructor(location:SourceLocation,public generic:Map<string,Type>,public params:Map<string,Type>,public ret:Type) {
        super(location)
    }
}
export class CustomType extends Type{
    constructor(location:SourceLocation,public name:string) {
        super(location)
    }
}
export class ClassType extends CustomType{
    constructor(location:SourceLocation,name:string,public generic:Map<string,Type>,public fields:Map<string,Type>) {
        super(location,name)
    }
}
export class UsingType extends CustomType{}
export class GenericType extends CustomType{}
export class EnumType extends CustomType{}