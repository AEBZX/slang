import {describe, expect, test} from 'vitest'
import {child_get, each_child, generate, has_child, token_get} from '../util'
import {MatchResult} from '../../model'
import {NumberType} from '../../../ast/type'
import {aliasOf, nodeOf, numberType, repeatOf, token, tokNode} from './helper'

describe('factory util 工具函数', () => {
    test('child_get优先查child再查token并容忍null', () => {
        const nested = nodeOf('inner', [])
        const data = nodeOf('outer', [aliasOf(nested, 'alias_key'), tokNode('name', token('v'))])
        expect(child_get<MatchResult>(data, 'inner')).toBe(nested)
        expect(child_get<MatchResult>(data, 'alias_key')).toBe(nested)
        expect(token_get(data, 'name')).toBe('v')
        expect(child_get<MatchResult>(data, 'missing')).toBeNull()
        expect(child_get<MatchResult>(null, 'name')).toBeNull()
    })

    test('token_get提取命名token值', () => {
        const data = nodeOf('member', [tokNode('name', token('b'))])
        expect(token_get(data, 'name')).toBe('b')
    })

    test('generate按键构建子节点', () => {
        const data = nodeOf('pointer_type', [aliasOf(numberType(), 'type')])
        const result = generate<NumberType>(data, 'type', item => item?.name == 'number_type' ? new NumberType({file: 'test', line: [1], text: 'number'}) : null)
        expect(result).toBeInstanceOf(NumberType)
        expect(generate<NumberType>(nodeOf('pointer_type', []), 'type', () => null)).toBeNull()
    })

    test('has_child区分存在与非空可选', () => {
        expect(has_child(nodeOf('cls', [nodeOf('extends', [aliasOf(numberType(), 'type')])]), 'extends')).toBe(true)
        expect(has_child(nodeOf('cls', [nodeOf('extends', [])]), 'extends')).toBe(false)
        expect(has_child(nodeOf('cls', []), 'extends')).toBe(false)
        expect(has_child(null, 'extends')).toBe(false)
    })

    test('each_child按索引遍历并容忍null', () => {
        const seen: string[] = []
        each_child(repeatOf('case', [nodeOf('a', []), nodeOf('b', [])]), (index, item) => {
            seen.push(index + ':' + item.name)
        })
        expect(seen).toMatchObject(['0:a', '1:b'])
        expect(() => each_child(null, () => {})).not.toThrow()
    })
})
