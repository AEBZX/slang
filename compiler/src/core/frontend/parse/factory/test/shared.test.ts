import {describe, expect, test} from 'vitest'
import {DoGenericData, DoGenericIden, DoParamIden} from '../shared'
import {DoParamData} from '../slang/shared'
import {AnyType, NumberType} from '../../../ast/type'
import {aliasOf, buildNumber, nodeOf, numberType, repeatOf, token, tokNode} from './helper'

function genericIden(items: ReturnType<typeof nodeOf>[]): ReturnType<typeof nodeOf> {
    return nodeOf('generic', [repeatOf('generic', items)])
}

function paramIden(items: ReturnType<typeof nodeOf>[]): ReturnType<typeof nodeOf> {
    return nodeOf('param', [repeatOf('param_list', items)])
}

describe('factory shared 提取函数', () => {
    test('DoGenericIden从generic捕获名字与约束', () => {
        const data = nodeOf('class', [
            aliasOf(genericIden([
                nodeOf('generic_item', [tokNode('name', token('T'))]),
                nodeOf('generic_item', [
                    tokNode('name', token('U')),
                    nodeOf('extends', [aliasOf(numberType(), 'type')])
                ])
            ]), 'generic')
        ])
        const generic = DoGenericIden(data, buildNumber)
        expect(generic.get('T')).toBeInstanceOf(AnyType)
        expect(generic.get('U')).toBeInstanceOf(NumberType)
    })

    test('DoGenericIden无generic时返回空映射', () => {
        expect(DoGenericIden(nodeOf('class', []), buildNumber).size).toBe(0)
    })

    test('DoParamIden提取参数名与类型', () => {
        const data = nodeOf('function', [
            aliasOf(paramIden([
                nodeOf('param_item', [tokNode('name', token('a')), aliasOf(numberType(), 'type')])
            ]), 'param')
        ])
        const param = DoParamIden(data, buildNumber)
        expect(param.get('a')).toBeInstanceOf(NumberType)
    })

    test('DoGenericData从generic剥层收集类型实参', () => {
        const data = nodeOf('arg', [
            aliasOf(nodeOf('generic', [
                repeatOf('generic_list', [aliasOf(numberType(), 'type'), aliasOf(numberType(), 'type')])
            ]), 'generic')
        ])
        expect(DoGenericData(data, buildNumber)).toHaveLength(2)
    })

    test('DoGenericData无generic时返回空数组', () => {
        expect(DoGenericData(nodeOf('arg', []), buildNumber)).toHaveLength(0)
    })

    test('DoParamData从param剥层收集实参表达式', () => {
        const data = nodeOf('arg', [
            aliasOf(nodeOf('param', [
                repeatOf('param_list', [
                    aliasOf(nodeOf('identifier', [tokNode('name', token('x'))]), 'param_item')
                ])
            ]), 'param')
        ])
        const args = DoParamData(data, item => item?.name == 'identifier'
            ? ({location: {file: 'test', line: [1], text: 'x'}, type: null} as never)
            : null)
        expect(args).toHaveLength(1)
    })

    test('DoParamData无param时返回空数组', () => {
        expect(DoParamData(nodeOf('arg', []), buildNumber)).toHaveLength(0)
    })
})
