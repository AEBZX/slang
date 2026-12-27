import {describe, expect, test} from 'vitest'
import {MatchResult} from '../../../model'
import {Type} from '../../../../ast/decl'
import {
    AnyType, ArrayType, AutoType, BooleanType, CustomType,
    LambdaType, NumberType, PointerType, RefType, VoidType
} from '../../../../ast/type'
import {aliasOf, buildDirect, nodeOf, numberType, repeatOf, token, tokNode} from './helper'

function entry(data: MatchResult) {
    return buildDirect(data)
}

describe('slang type 工厂', () => {
    test('基础类型工厂构建对应类型', () => {
        expect(entry(nodeOf('number_type', []))).toBeInstanceOf(NumberType)
        expect(entry(nodeOf('boolean_type', []))).toBeInstanceOf(BooleanType)
        expect(entry(nodeOf('void_type', []))).toBeInstanceOf(VoidType)
        expect(entry(nodeOf('auto_type', []))).toBeInstanceOf(AutoType)
    })

    test('pointer_ref_array类型包裹内层类型', () => {
        const pointer = entry(nodeOf('pointer_type', [aliasOf(numberType(), 'type')])) as PointerType
        expect(pointer).toBeInstanceOf(PointerType)
        expect(pointer.element).toBeInstanceOf(NumberType)
        const ref = entry(nodeOf('ref_type', [aliasOf(numberType(), 'type')])) as RefType
        expect(ref.element).toBeInstanceOf(NumberType)
        const array = entry(nodeOf('array_type', [aliasOf(numberType(), 'type')])) as ArrayType
        expect(array.element).toBeInstanceOf(NumberType)
    })

    test('lambda_type工厂构建参数映射与返回类型', () => {
        const generic = nodeOf('generic', [
            repeatOf('generic', [nodeOf('generic_item', [tokNode('name', token('T'))])])
        ])
        const param = nodeOf('param', [
            repeatOf('param_list', [nodeOf('param_item', [
                tokNode('name', token('a')),
                aliasOf(numberType(), 'type')
            ])])
        ])
        const data = nodeOf('lambda_type', [
            aliasOf(generic, 'generic'),
            aliasOf(param, 'param'),
            aliasOf(numberType(), 'ret_type')
        ])
        const result = entry(data) as LambdaType
        expect(result).toBeInstanceOf(LambdaType)
        expect(result.params.get('a')).toBeInstanceOf(NumberType)
        expect(result.ret).toBeInstanceOf(NumberType)
        expect(result.generic.get('T')).toBeInstanceOf(AnyType)
    })

    test('lambda_type泛型约束取自extends捕获', () => {
        const generic = nodeOf('generic', [
            repeatOf('generic', [nodeOf('generic_item', [
                tokNode('name', token('T')),
                nodeOf('extends', [aliasOf(numberType(), 'type')])
            ])])
        ])
        const param = nodeOf('param', [repeatOf('param_list', [])])
        const data = nodeOf('lambda_type', [
            aliasOf(generic, 'generic'),
            aliasOf(param, 'param'),
            aliasOf(numberType(), 'ret_type')
        ])
        const result = entry(data) as LambdaType
        expect(result.generic.get('T')).toBeInstanceOf(NumberType)
    })

    test('custom_type无泛型时应构建空泛型映射', () => {
        const data = nodeOf('custom_type', [
            repeatOf('custom_name', [tokNode('chain', token('Foo'))]),
            nodeOf('generic', [])
        ])
        const result = entry(data) as CustomType
        expect(result).toBeInstanceOf(CustomType)
        expect(result.name).toBe('Foo')
        expect(result.generic.size).toBe(0)
    })
})
