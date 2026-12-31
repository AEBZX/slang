import {describe, expect, test} from 'vitest'
import {type_rule_register} from '../../type'
import {TokenType} from '../../../../lex/tokenizer/model'
import {callOf, createStream, matchWithShared, token} from './helper'

const SYM = TokenType.SYMBOL

function typeGrammar() {
    return callOf(rule => type_rule_register(rule), 'type')
}

describe('slang 类型语法', () => {
    test('number基础类型经fix_type包裹为number_type', () => {
        const {stream} = createStream([token('number')])
        const result = typeGrammar().match(stream)
        expect(result).toMatchObject({name: 'fix_type'})
        expect(result?.child.get('type')).toMatchObject({name: 'number_type'})
        expect(result?.child.get('fix_list')?.child.size).toBe(0)
        expect(stream.index).toBe(1)
    })

    test('auto类型解析为auto_type分支', () => {
        const {stream} = createStream([token('auto')])
        expect(typeGrammar().match(stream)).toMatchObject({name: 'auto_type'})
        expect(stream.index).toBe(1)
    })

    test('指针类型经fix_list捕获pointer', () => {
        const {stream} = createStream([token('number'), token('*', SYM)])
        const result = typeGrammar().match(stream)
        expect(result).toMatchObject({name: 'fix_type'})
        expect(result?.child.get('fix_list')?.child.get('0')?.name).toBe('pointer')
        expect(stream.index).toBe(2)
    })

    test('数组类型匹配分离的方括号token', () => {
        const {stream} = createStream([token('number'), token('[', SYM), token(']', SYM)])
        const result = typeGrammar().match(stream)
        expect(result).toMatchObject({name: 'fix_type'})
        expect(result?.child.get('fix_list')?.child.get('0')?.name).toBe('array')
        expect(stream.index).toBe(3)
    })

    test('引用与数组后缀按出现顺序收入fix_list', () => {
        const {stream} = createStream([
            token('number'), token('&', SYM), token('[', SYM), token(']', SYM)
        ])
        const result = typeGrammar().match(stream)
        const fix_list = result?.child.get('fix_list')
        expect(fix_list?.child.get('0')?.name).toBe('reference')
        expect(fix_list?.child.get('1')?.name).toBe('array')
        expect(stream.index).toBe(4)
    })

    test('自定义类型携带泛型实参', () => {
        const {result, stream} = matchWithShared(rule => {
            type_rule_register(rule)
        }, 'type', [token('A'), token('<', SYM), token('B'), token('>', SYM)])
        expect(result).toMatchObject({name: 'fix_type'})
        const custom = result?.child.get('type')
        expect(custom).toMatchObject({name: 'custom_type'})
        expect(custom?.child.get('custom_name')).toBeDefined()
        const generic_list = custom?.child.get('generic')?.child.get('generic_list')
        expect(generic_list?.child.get('0')).toBeDefined()
        expect(stream.index).toBe(4)
    })
})
