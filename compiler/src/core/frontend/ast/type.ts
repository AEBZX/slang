import {Type} from './decl'
import {SourceLocation} from '../../infrastructure/logger'
import {Cast, Function, Operation, Variable} from './slang/block'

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
export class RefType extends FixType{
    constructor(location:SourceLocation,element:Type,public real:boolean=false) {
        super(location,element)
    }
}
export class LambdaType extends Type{
    constructor(location:SourceLocation,public generic:Map<string,Type>,public params:Map<string,Type>,public ret:Type) {
        super(location)
    }
}
export class CustomType extends Type{
    constructor(location:SourceLocation,public name:string,public generic:Map<string,Type>) {
        super(location)
    }
}
export class AutoType extends Type{}
export class ClassType extends CustomType{
    constructor(location:SourceLocation,name:string,generic:Map<string,Type>,public fields:(Variable|Function|Operation|Cast)[],public this_:boolean=false) {
        super(location,name,generic)
    }
}
export class UsingType extends CustomType{
    constructor(location:SourceLocation,name:string,generic:Map<string,Type>,public target:Type) {
        super(location,name,generic)
    }
}
export class EnumType extends CustomType{}
export class AnyType extends Type{}