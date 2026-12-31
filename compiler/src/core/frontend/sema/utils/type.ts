import {Type} from '../../ast/decl'
import {Sema} from '../model'
import {
    AnyType,
    ArrayType,
    BooleanType, ClassType, EnumType,
    FixType,
    LambdaType,
    NumberType,
    PointerType,
    RefType,
    VoidType
} from '../../ast/type'
import {Enum} from '../../ast/slang/block'

function type_is(a:Type,b:Type,tool:Sema){
    const _a=tool.real_type(a,tool)
    const _b=tool.real_type(b,tool)
    if(_a instanceof AnyType||_b instanceof AnyType)
        return true
    if(_a instanceof NumberType&&_b instanceof NumberType)
        return true
    if(_a instanceof VoidType&&_b instanceof VoidType)
        return true
    if(_a instanceof BooleanType&&_b instanceof BooleanType)
        return true
    if(_a instanceof RefType)
        return type_is(_a.element,_b,tool)
    if(_b instanceof RefType)
        return type_is(_a,_b.element,tool)
    if(_a instanceof FixType&&_b instanceof FixType){
        if(!(
            (_a instanceof ArrayType&&_b instanceof ArrayType)||
            (_a instanceof PointerType&&_b instanceof PointerType)||
            (_a instanceof RefType&&_b instanceof RefType)
        ))
            return false
        return type_is(_a.element,_b.element,tool)
    }
    if(_a instanceof LambdaType&&_b instanceof LambdaType){
        if(_a.generic.size!=_b.generic.size)
            return false
        for(const [key,value] of _a.generic)
            if(!_b.generic.has(key)||!type_is(value,_b.generic.get(key)!,tool))
                return false
        if(_a.params.size!=_b.params.size)
            return false
        for(const [key,value] of _a.params)
            if(!_b.params.has(key)||!type_is(value,_b.params.get(key)!,tool))
                return false
        return type_is(_a.ret,_b.ret,tool)
    }
    if(_a instanceof ClassType&&_b instanceof ClassType)
        //a或者b互为子类型即可
        return tool.type_sub(_a,_b,tool)||tool.type_sub(_b,_a,tool)
    if(_a instanceof EnumType&&_b instanceof EnumType)
        return _a.name==_b.name
    return false
}
function type_sub(a:Type,b:Type,tool:Sema){
    const child=tool.real_type(a,tool)
    const father=tool.real_type(b,tool)
    //输入不是lambda,class,退化为type_is
    if(!(child instanceof LambdaType))return type_is(child,father,tool)
    if(!(father instanceof LambdaType))return type_is(child,father,tool)
    if(!(child instanceof ClassType))return type_is(child,father,tool)
    if(!(father instanceof ClassType))return type_is(child,father,tool)
    if(child instanceof LambdaType&&father instanceof LambdaType){
        //当且仅当child的param,generic,ret_type都是father的子类型
        if(child.generic.size!=father.generic.size)
            return false
        for(const [key,value] of child.generic)
            if(!father.generic.has(key)||!type_sub(value,father.generic.get(key)!,tool))
                return false
        if(child.params.size!=father.params.size)
            return false
        for(const [key,value] of child.params)
            if(!father.params.has(key)||!type_sub(value,father.params.get(key)!,tool))
                return false
        return type_sub(child.ret,father.ret,tool)
    }
    if(child instanceof ClassType&&father instanceof ClassType){
    }
    return false
}