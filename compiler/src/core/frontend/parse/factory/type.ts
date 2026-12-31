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
const FixTypeFactory:ASTFactory=(data, logger, build)=>{
    const base=build(child_get(data,'type'))
    if(base==null)return null
    let type=base as Type
    const fix_list=child_get<MatchResult>(data,'fix_list')
    each_child(fix_list,(index,item)=>{
        if(item.name=='reference')
            type=new RefType(location(data),type)
        if(item.name=='pointer')
            type=new PointerType(location(data),type)
        if(item.name=='array')
            type=new ArrayType(location(data),type)
    })
    return type
}
const AutoTypeFactory:ASTFactory=(data, logger, build)=>{
    return new AutoType(location(data))
}
export function type_factory_register(factory:Factory){
    return factory.Register('number_type',NumberTypeFactory)
        .Register('boolean_type',BooleanTypeFactory)
        .Register('void_type',VoidTypeFactory)
        .Register('fix_type',FixTypeFactory)
        .Register('lambda_type',LambdaTypeFactory)
        .Register('custom_type',CustomTypeFactory)
        .Register('auto_type',AutoTypeFactory)
}
