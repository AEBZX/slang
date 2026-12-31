import {ASTFactory, Factory, MatchResult} from '../model'
import {location} from '../utils/location'
import {
    ArrayType,
    AutoType,
    BooleanType,
    CustomType,
    LambdaType,
    NumberType,
    PointerType,
    RefType,
    VoidType
} from '../../ast/type'
import {Type} from '../../ast/decl'
import {child_get, each_child, generate, has_child} from './util'
import {DoGenericIden, DoParamIden} from './shared'

const NumberTypeFactory:ASTFactory=(data, logger, build)=>{
    return new NumberType(location(data))
}
const BooleanTypeFactory:ASTFactory=(data, logger, build)=>{
    return new BooleanType(location(data))
}
const VoidTypeFactory:ASTFactory=(data, logger, build)=>{
    return new VoidType(location(data))
}
const ArrayTypeFactory:ASTFactory=(data, logger, build)=>{
    const element=generate<Type>(data,'type',build)
    if(element==null)return null
    return new ArrayType(location(data),element)
}
const PointerTypeFactory:ASTFactory=(data, logger, build)=>{
    const element=generate<Type>(data,'type',build)
    if(element==null)return null
    return new PointerType(location(data),element)
}
const RefTypeFactory:ASTFactory=(data, logger, build)=>{
    const element=generate<Type>(data,'type',build)
    if(element==null)return null
    return new RefType(location(data),element)
}
const LambdaTypeFactory:ASTFactory=(data, logger, build)=>{
    const generic=DoGenericIden(data,build)
    const param=DoParamIden(data,build)
    const ret=generate<Type>(data,'ret_type',build)
    if(ret==null)return null
    return new LambdaType(location(data),generic,param,ret)
}
const CustomTypeFactory:ASTFactory=(data, logger, build)=>{
    let name=''
    each_child(child_get<MatchResult>(data,'custom_name'),(index,item)=>{
        name+=item?.data?.value??''
    })
    const generic=new Map<string,Type>()
    if(has_child(data,'generic')){
        const generic_list=child_get<MatchResult>(child_get(data,'generic'),'generic_list')
        each_child(generic_list,(index,item)=>{
            const type=build(item) as Type
            if(type!=null)generic.set(type instanceof CustomType?type.name:'',type)
        })
    }
    return new CustomType(location(data),name,generic)
}
const AutoTypeFactory:ASTFactory=(data, logger, build)=>{
    return new AutoType(location(data))
}
export function type_factory_register(factory:Factory){
    return factory.Register('number_type',NumberTypeFactory)
        .Register('boolean_type',BooleanTypeFactory)
        .Register('void_type',VoidTypeFactory)
        .Register('array_type',ArrayTypeFactory)
        .Register('pointer_type',PointerTypeFactory)
        .Register('ref_type',RefTypeFactory)
        .Register('lambda_type',LambdaTypeFactory)
        .Register('custom_type',CustomTypeFactory)
        .Register('auto_type',AutoTypeFactory)
}
