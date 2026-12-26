import {describe, expect, test} from 'vitest'
import {MatchResult} from '../../../model'
import {SlangASTNode, Type} from '../../../../ast/decl'
import {
    AnyType,
    ArrayType,
    AutoType,
    BooleanType,
    CustomType,
    LambdaType,
    NumberType,
    PointerType,
    RefType,
    VoidType
} from '../../../../ast/slang/type'
import {makeFactory, matchOf, token} from './helper'

function entry(data:MatchResult){
    const factory=makeFactory()
    factory.EntrySet((_data,_logger,build)=>build(data))
    return factory.Build(data)
}
const numberType=matchOf('number_type',[token('number')])

describe('slang type 工厂',()=>{
    test('基础类型工厂构建对应类型',()=>{
        expect(entry(matchOf('number_type',[token('number')]))).toBeInstanceOf(NumberType)
        expect(entry(matchOf('boolean_type',[token('boolean')]))).toBeInstanceOf(BooleanType)
        expect(entry(matchOf('void_type',[token('void')]))).toBeInstanceOf(VoidType)
        expect(entry(matchOf('auto_type',[token('auto')]))).toBeInstanceOf(AutoType)
    })

    test('pointer_ref_array类型包裹内层类型',()=>{
        const pointer=entry(matchOf('pointer_type',[numberType,token('*')])) as PointerType
        expect(pointer).toBeInstanceOf(PointerType)
        expect(pointer.element).toBeInstanceOf(NumberType)
        const ref=entry(matchOf('ref_type',[numberType,token('&')])) as RefType
        expect(ref.element).toBeInstanceOf(NumberType)
        const array=entry(matchOf('array_type',[numberType,token('[]')])) as ArrayType
        expect(array.element).toBeInstanceOf(NumberType)
    })

    test('lambda_type工厂构建参数映射与返回类型',()=>{
        const paramData=matchOf('param_data',[token('a'),token(':'),numberType],[['type',numberType]])
        const paramList=matchOf('param_list',[paramData])
        const paramSeq=matchOf('param',[token('('),paramList,token(')')],[['param_list',paramList]])
        const genericList=matchOf('generic_list',[])
        const genericSeq=matchOf('generic',[token('<'),genericList,token('>')],[['generic_list',genericList]])
        const data=matchOf('lambda_type',[genericSeq,paramSeq,token('=>'),numberType],
            [['generic',genericSeq],['param',paramSeq]])
        const result=entry(data) as LambdaType
        expect(result).toBeInstanceOf(LambdaType)
        expect(result.params.get('a')).toBeInstanceOf(NumberType)
        expect(result.ret).toBeInstanceOf(NumberType)
    })

    test('lambda_type泛型约束取自extends捕获',()=>{
        const extendsOpt=matchOf('extends',[token('extends'),numberType],[['type',numberType]])
        const genericData=matchOf('generic_data',[token('T'),extendsOpt],[['extends',extendsOpt]])
        const genericList=matchOf('generic_list',[genericData])
        const genericSeq=matchOf('generic',[token('<'),genericList,token('>')],[['generic_list',genericList]])
        const paramSeq=matchOf('param',[token('('),matchOf('param_list',[]),token(')')],[['param_list',matchOf('param_list',[])]])
        const data=matchOf('lambda_type',[genericSeq,paramSeq,token('=>'),numberType],
            [['generic',genericSeq],['param',paramSeq]])
        const result=entry(data) as LambdaType
        expect(result.generic.get('T')).toBeInstanceOf(NumberType)
    })

    test('custom_type无泛型时应构建空泛型映射',()=>{
        const chains=[matchOf('chain',[token('Foo')])]
        const data=matchOf('custom_type',[matchOf('custom_name',chains)],[['custom_name',matchOf('custom_name',chains)]])
        const result=entry(data) as CustomType
        expect(result).toBeInstanceOf(CustomType)
        expect(result.name).toBe('Foo')
        expect(result.generic.size).toBe(0)
    })
})