import {describe, expect, test} from 'vitest'
import {MatchResult} from '../../../model'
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
} from '../../../../ast/type'
import {aliasOf, buildDirect, nodeOf, numberType, repeatOf, token, tokNode} from './helper'

function entry(data: MatchResult) {
    return buildDirect(data)
}

function fixNode(name: string): MatchResult {
    return nodeOf(name, [])
}

function fixType(fixes: string[]): MatchResult {
    return nodeOf('fix_type', [
        aliasOf(numberType(), 'type'),
        repeatOf('fix_list', fixes.map(name => fixNode(name)))
    ])
}

describe('slang type 工厂', () => {
    test('基础类型工厂构建对应类型', () => {
        expect(entry(nodeOf('number_type', []))).toBeInstanceOf(NumberType)
        expect(entry(nodeOf('boolean_type', []))).toBeInstanceOf(BooleanType)
        expect(entry(nodeOf('void_type', []))).toBeInstanceOf(VoidType)
        expect(entry(nodeOf('auto_type', []))).toBeInstanceOf(AutoType)
    })

    test('fix_type工厂按fix_list顺序包裹基础类型', () => {
        const pointer = entry(fixType(['pointer'])) as PointerType
        expect(pointer).toBeInstanceOf(PointerType)
        expect(pointer.element).toBeInstanceOf(NumberType)
        const ref = entry(fixType(['reference'])) as RefType
        expect(ref).toBeInstanceOf(RefType)
        expect(ref.element).toBeInstanceOf(NumberType)
        const array = entry(fixType(['array'])) as ArrayType
        expect(array).toBeInstanceOf(ArrayType)
        expect(array.element).toBeInstanceOf(NumberType)
        const chain = entry(fixType(['pointer', 'array'])) as ArrayType
        expect(chain).toBeInstanceOf(ArrayType)
        expect(chain.element).toBeInstanceOf(PointerType)
    })

    test('fix_type缺少基础类型时返回null', () => {
        expect(entry(nodeOf('fix_type', [repeatOf('fix_list', [])]))).toBeNull()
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
