import {describe, expect, test} from 'vitest'
import {ExprGrammar} from '../expr'
import {TokenType} from '../../../../lex/tokenizer/model'
import {createStream, token} from './helper'

describe('slang 表达式语法', () => {
    test('number字面量经表达式语法解析为number分支', () => {
        const {stream} = createStream([token('1', TokenType.NUMBER)])
        expect(ExprGrammar().match(stream)).toMatchObject({name: 'number', index: [token('1', TokenType.NUMBER)]})
        expect(stream.index).toBe(1)
    })

    test('false字面量按分支选择而不是落在首分支', () => {
        const {stream} = createStream([token('false')])
        expect(ExprGrammar().match(stream)).toMatchObject({name: 'boolean', index: [token('false')]})
        expect(stream.index).toBe(1)
    })
})
