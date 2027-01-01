import {Type} from '../../ast/decl'
import {Sema} from '../model'
import {
    AnyType,
    ArrayType,
    BooleanType, ClassType, CustomType, EnumType,
    FixType,
    LambdaType,
    NumberType,
    PointerType,
    RefType,
    VoidType
} from '../../ast/type'
import {Cast, Class, Enum, Function, Operation, Using, Variable} from '../../ast/slang/block'
import {read} from 'node:fs'
import {map, merge} from '../../../infrastructure/map'
import {location} from '../../parse/utils/location'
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
        if(!tool.implement.lookup(child.name)?.includes(father.name))return false
        //child的泛型都是father的子类型
        for(const [key,value] of child.generic)
            if(!father.generic.has(key)||!type_sub(value,father.generic.get(key)!,tool))
                return false
        return true
    }
    return false
}
function real_type(type:Type,tool:Sema,generic:Map<string,Type>=new Map()):Type{
    if(!(type instanceof CustomType)){
        if(type instanceof ArrayType)
            return new ArrayType(type.location,real_type(type.element,tool,generic))
        if(type instanceof PointerType)
            return new PointerType(type.location,real_type(type.element,tool,generic))
        if(type instanceof RefType)
            return new RefType(type.location,real_type(type.element,tool,generic),type.real)
        if(type instanceof LambdaType)
            return new LambdaType(type.location,map(type.generic,(key,value)=>real_type(value,tool,generic)),map(type.params,(key,value)=>real_type(value,tool,generic)),real_type(type.ret,tool,generic))
        return type
    }
    const generic_=map(type.generic,(key,value)=>real_type(value,tool,generic))
    if(generic_.has(type.name))return generic_.get(type.name)!
    const list_real_type=(list:Map<string,Type>,_generic:Map<string,Type>=new Map())=>
        map(list,(key,value)=>real_type(value,tool,merge(generic_,_generic)))
    const block=tool.symbol.lookup(type.name)
    if(block==null){
        tool.logger.auto({level:'error',message:`无法名称为${type.name}的泛型/类/接口/枚举/类型别名,编译器无法占卜真实类型`,location:type.location})
        return new AnyType(type.location)
    }
    //此时是泛型
    if(block instanceof Type)
        return block
    if(block instanceof Enum){
        if(type.generic.size!=0)
            tool.logger.auto({level:'error',message:`枚举${type.name}不能写泛型`,location:type.location})
        return new EnumType(type.location,type.name,type.generic)
    }
    if(block instanceof Using)
        return real_type(block.using,tool,merge(generic_,list_real_type(block.generic)))
    if(block instanceof Class){
        const generic_data=list_real_type(block.generic)
        //fields的泛型推导
        const fields=
            block.children.map(item=>{
                if(item instanceof Cast)
                    return new Cast(item.location,item.name,item.modifier,list_real_type(item.param,generic_data),real_type(item.cast,tool,merge(generic_,generic_data)),item.body)
                if(item instanceof Operation)
                    return new Operation(item.location,item.name,item.modifier,item.op,list_real_type(item.param,generic_data),real_type(item.ret,tool,merge(generic_,generic_data)),item.body)
                if(item instanceof Function)
                    return new Function(item.location,item.name,item.modifier,list_real_type(item.generic,generic_data),list_real_type(item.param,generic_data),real_type(item.ret,tool,generic),item.body)
                if(item instanceof Variable)
                    return new Variable(item.location,item.name,item.modifier,real_type(item.type,tool,generic),item.value)
                return item
            })!
        return new ClassType(type.location,type.name,type.generic,fields)
    }
    return type
}
export function UtilTypeSemaFactory(factory:Sema){
    factory.type_is=type_is
    factory.type_sub=type_sub
    factory.real_type=real_type
    return factory
}