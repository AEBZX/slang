import {ASTFactory, Factory, MatchResult, SlangASTFactory} from '../model'
import {location} from '../utils/location'
import {
    AnyType,
    ArrayType, AutoType,
    BooleanType, CustomType,
    LambdaType,
    NumberType,
    PointerType,
    RefType,
    VoidType
} from '../../ast/type'
import {Type} from '../../ast/decl'
import {Token} from '../../lex/tokenizer/model'
import {SlangFactory} from '../utils/factory'
import {child_get, generate} from './util'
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
export function type_factory_register(factory:Factory){
    factory.Register('number_type',NumberTypeFactory)
        .Register('boolean_type',BooleanTypeFactory)
        .Register('void_type',VoidTypeFactory)
        .Register('array_type',ArrayTypeFactory)
        .Register('pointer_type',PointerTypeFactory)
        .Register('ref_type',RefTypeFactory)
}