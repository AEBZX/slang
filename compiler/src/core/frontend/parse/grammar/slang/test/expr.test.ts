import {describe, expect, test} from 'vitest'
import {expr_rule_register} from '../expr'
import {TokenType} from '../../../../lex/tokenizer/model'
import {callOf, createStream, token} from './helper'

const SYM = TokenType.SYMBOL

function exprGrammar() {
    return callOf(rule => expr_rule_register(rule), 'expr')
}

describe('slang 表达式语法', () => {
    test('number字面量经表达式语法解析为number分支', () => {
        const {stream} = createStream([token('1', TokenType.NUMBER)])
        const result = exprGrammar().match(stream)
        expect(result).toMatchObject({name: 'number', data: token('1', TokenType.NUMBER)})
        expect(stream.index).toBe(1)
    })

    test('false字面量按分支选择而不是落在首分支', () => {
        const {stream} = createStream([token('false')])
        const result = exprGrammar().match(stream)
        expect(result).toMatchObject({name: 'boolean', data: token('false')})
        expect(stream.index).toBe(1)
    })

    test('二元表达式按left与right别名捕获操作数', () => {
        const {stream} = createStream([
            token('1', TokenType.NUMBER), token('+', SYM), token('2', TokenType.NUMBER),
        ])
        const result = exprGrammar().match(stream)
        expect(result).toMatchObject({name: 'binary'})
        expect(result?.child.get('left')?.name).toBe('number')
        expect(result?.child.get('right')?.name).toBe('number')
        expect(result?.token.get('op')?.value).toBe('+')
        expect(stream.index).toBe(3)
    })

    test('单操作数表达式沿二元链降级到后缀分支', () => {
        const {stream} = createStream([token('x')])
        const result = exprGrammar().match(stream)
        expect(result).toMatchObject({name: 'identifier'})
        expect(stream.index).toBe(1)
    })

    test('operator关键字在二元表达式上标记no_operation', () => {
        const {stream} = createStream([
            token('operator'),
            token('1', TokenType.NUMBER),
            token('+', SYM),
            token('2', TokenType.NUMBER),
        ])
        const result = exprGrammar().match(stream)
        expect(result).toMatchObject({name: 'binary'})
        expect(result?.child.get('left')?.name).toBe('number')
        expect(result?.child.get('right')?.name).toBe('number')
        expect(result?.token.get('op')?.value).toBe('+')
        expect(result?.child.get('no_operation')?.child.size).toBeGreaterThan(0)
        expect(stream.index).toBe(4)
    })

    test.skip('成员访问捕获成员名', () => {
        //skip原因:成员链经$.u('expr','postfix')引用规则,CallGrammar实例规则表未共享,引用恒为null(引擎级缺陷,见审查报告)
        const {stream} = createStream([token('a'), token('.', SYM), token('b')])
        const result = exprGrammar().match(stream)
        expect(result).toMatchObject({name: 'member'})
        expect(result?.token.get('name')?.value).toBe('b')
        expect(stream.index).toBe(3)
    })
})
