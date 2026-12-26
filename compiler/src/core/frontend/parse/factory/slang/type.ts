import {MatchResult, SlangASTFactory} from '../../model'
import {location} from '../../utils/location'
import {
    AnyType,
    ArrayType, AutoType,
    BooleanType, CustomType,
    LambdaType,
    NumberType,
    PointerType,
    RefType,
    VoidType
} from '../../../ast/slang/type'
import {Type} from '../../../ast/decl'
import {Token} from '../../../lex/tokenizer/model'
import {SlangFactory} from '../../utils/factory'

const NumberTypeFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    return new NumberType(location(data))
}
const BooleanTypeFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    return new BooleanType(location(data))
}
const VoidTypeFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    return new VoidType(location(data))
}
const PointerTypeFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const type=build(data.index[0] as MatchResult) as Type
    return new PointerType(location(data),type)
}
const RefTypeFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const type=build(data.index[0] as MatchResult) as Type
    return new RefType(location(data),type)
}
const ArrayTypeFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const type=build(data.index[0] as MatchResult) as Type
    return new ArrayType(location(data),type)
}
const LambdaTypeFactory:SlangASTFactory=(data, logger, build)=>{
    if(data==null)return null
    const generic_list=data.key.get('generic')?.key.get('generic_list') as MatchResult
    const param_list=data.key.get('param')?.key.get('param_list') as MatchResult
    const ret=build(data.index[3] as MatchResult) as Type
    const generic:Map<string,Type>=new Map()
    const param:Map<string,Type>=new Map()
    for(const generic_item of generic_list!.index as MatchResult[]){
        const name=(generic_item?.index[0] as Token).value
        const type=build(generic_item?.key.get('extends')?.key.get('type') as MatchResult) as Type|null
        generic.set(name,type||new AnyType(location(generic_item)))
    }
    for(const param_item of param_list!.index as MatchResult[]){
        const name=(param_item?.index[0] as Token).value
        const type=build(param_item?.key.get('type') as MatchResult) as Type
        param.set(name,type)
    }
    return new LambdaType(location(data),generic,param,ret)
}
const CustomTypeFactory:SlangASTFactory=(data, logger, build)=>{
    if(data==null)return null
    const name_chain=data.key.get('custom_name') as MatchResult
    const generic_list=data.key.get('generic')?.key.get('generic_list') as MatchResult
    const generic:Map<string,Type>=new Map()
    let name:string=''
    for(const name_item of name_chain!.index as MatchResult[])
        name+=(name_item?.index[0] as Token).value
    for(const generic_item of (generic_list?.index ?? []) as MatchResult[]){
        const name=(generic_item?.index[0] as Token).value
        const type=build(generic_item?.key.get('type') as MatchResult) as Type|null
        generic.set(name,type||new AnyType(location(generic_item)))
    }
    return new CustomType(location(data),name,generic)
}
const AutoTypeFactory:SlangASTFactory=(data, logger, build)=>{
    if(data==null)return null
    return new AutoType(location(data))
}
export function TypeFactory(factory:SlangFactory){
    return factory.Register('number_type',NumberTypeFactory)
        .Register('boolean_type',BooleanTypeFactory)
        .Register('void_type',VoidTypeFactory)
        .Register('pointer_type',PointerTypeFactory)
        .Register('ref_type',RefTypeFactory)
        .Register('array_type',ArrayTypeFactory)
        .Register('lambda_type',LambdaTypeFactory)
        .Register('auto_type',AutoTypeFactory)
        .Register('custom_type',CustomTypeFactory)
}