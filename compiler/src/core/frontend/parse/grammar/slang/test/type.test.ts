import {describe, expect, test} from 'vitest'
import {TypeGrammar} from '../type'
import {TokenType} from '../../../../lex/tokenizer/model'
import {createStream, token} from './helper'

const SYM = TokenType.SYMBOL

describe('slang 类型语法', () => {
    test('number基础类型解析为number_type分支', () => {
        const {stream} = createStream([token('number')])
        expect(TypeGrammar().match(stream)).toMatchObject({name: 'number_type'})
        expect(stream.index).toBe(1)
    })

    test('指针类型经链式组合子嵌套基础类型', () => {
        const {stream} = createStream([token('number'), token('*', SYM)])
        const result = TypeGrammar().match(stream)
        expect(result).toMatchObject({name: 'pointer_type'})
        expect(result?.index[0]).toMatchObject({name: 'number_type'})
        expect(stream.index).toBe(2)
    })

    test('数组类型匹配分离的方括号token', () => {
        const {stream} = createStream([token('number'), token('[', SYM), token(']', SYM)])
        expect(TypeGrammar().match(stream)).toMatchObject({name: 'array_type'})
        expect(stream.index).toBe(3)
    })

    test('自定义类型携带泛型实参', () => {
        const {stream} = createStream([token('A'), token('<', SYM), token('B'), token('>', SYM)])
        const result = TypeGrammar().match(stream)
        expect(result).toMatchObject({name: 'custom_type'})
        expect(result?.key.get('custom_name')).toBeDefined()
        expect(result?.key.get('generic')).toBeDefined()
        expect(stream.index).toBe(4)
    })
})
