import {describe, expect, test} from 'vitest'
import {expr_rule_register} from '../expr'
import {type_rule_register} from '../../type'
import {TokenType} from '../../../../lex/tokenizer/model'
import {callOf, createStream, matchWithShared, primaryOf, token} from './helper'

const SYM = TokenType.SYMBOL

function exprGrammar() {
    return callOf(rule => {
        type_rule_register(rule)
        expr_rule_register(rule)
    }, 'expr')
}

describe('slang 表达式语法', () => {
    test('number字面量经表达式语法解析为number分支', () => {
        const {stream} = createStream([token('1', TokenType.NUMBER)])
        const result = exprGrammar().match(stream)
        expect(result).toMatchObject({name: 'prefix'})
        expect(primaryOf(result)).toMatchObject({name: 'number', data: token('1', TokenType.NUMBER)})
        expect(stream.index).toBe(1)
    })

    test('false字面量按分支选择而不是落在首分支', () => {
        const {stream} = createStream([token('false')])
        const result = exprGrammar().match(stream)
        expect(primaryOf(result)).toMatchObject({name: 'boolean', data: token('false')})
        expect(stream.index).toBe(1)
    })

    test('二元表达式按left与right别名捕获操作数', () => {
        const {stream} = createStream([
            token('1', TokenType.NUMBER), token('+', SYM), token('2', TokenType.NUMBER),
        ])
        const result = exprGrammar().match(stream)
        expect(result).toMatchObject({name: 'binary'})
        expect(primaryOf(result?.child.get('left') ?? null)?.name).toBe('number')
        expect(primaryOf(result?.child.get('right') ?? null)?.name).toBe('number')
        expect(result?.token.get('op')?.value).toBe('+')
        expect(stream.index).toBe(3)
    })

    test('前缀减号不被误当作二元减号', () => {
        const {stream} = createStream([
            token('-', SYM), token('1', TokenType.NUMBER),
        ])
        const result = exprGrammar().match(stream)
        expect(result).toMatchObject({name: 'prefix'})
        const fix_list = result?.child.get('fix_list')
        expect(fix_list?.child.get('0')?.name).toBe('minus')
        expect(primaryOf(result)).toMatchObject({name: 'number'})
        expect(stream.index).toBe(2)
    })

    test('前缀fix_list逆序嵌套捕获not与minus', () => {
        const {stream} = createStream([
            token('!', SYM), token('-', SYM), token('x'),
        ])
        const result = exprGrammar().match(stream)
        const fix_list = result?.child.get('fix_list')
        expect(fix_list?.child.get('0')?.name).toBe('not')
        expect(fix_list?.child.get('1')?.name).toBe('minus')
        expect(primaryOf(result)).toMatchObject({name: 'identifier'})
        expect(stream.index).toBe(3)
    })

    test('cast前缀分支捕获类型与to关键字', () => {
        const {result, stream} = matchWithShared(rule => {
            type_rule_register(rule)
            expr_rule_register(rule)
        }, 'expr', [
            token('number'), token('to'), token('x'),
        ])
        const fix_list = result?.child.get('fix_list')
        const cast = fix_list?.child.get('0')
        expect(cast?.name).toBe('cast')
        const cast_type = cast?.child.get('type')
        expect(cast_type?.name).toBe('fix_type')
        expect(cast_type?.child.get('type')?.name).toBe('number_type')
        expect(primaryOf(result)).toMatchObject({name: 'identifier'})
        expect(stream.index).toBe(3)
    })

    test('单操作数表达式沿二元链降级到后缀分支', () => {
        const {stream} = createStream([token('x')])
        const result = exprGrammar().match(stream)
        expect(result).toMatchObject({name: 'prefix'})
        expect(primaryOf(result)).toMatchObject({name: 'identifier'})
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
        expect(primaryOf(result?.child.get('left') ?? null)?.name).toBe('number')
        expect(primaryOf(result?.child.get('right') ?? null)?.name).toBe('number')
        expect(result?.token.get('op')?.value).toBe('+')
        expect(result?.child.get('no_operation')?.child.size).toBeGreaterThan(0)
        expect(stream.index).toBe(4)
    })

    test('后缀自增经fix_list捕获inc', () => {
        const {stream} = createStream([token('x'), token('++', SYM)])
        const result = exprGrammar().match(stream)
        const postfix = result?.child.get('postfix')
        const fix_list = postfix?.child.get('fix_list')
        expect(fix_list?.child.get('0')?.name).toBe('inc')
        expect(primaryOf(result)).toMatchObject({name: 'identifier'})
        expect(stream.index).toBe(2)
    })

    test('成员访问捕获成员名', () => {
        const {stream} = createStream([token('a'), token('.', SYM), token('b')])
        const result = exprGrammar().match(stream)
        const postfix = result?.child.get('postfix')
        const fix_list = postfix?.child.get('fix_list')
        const member = fix_list?.child.get('0')
        expect(member?.name).toBe('member')
        expect(member?.token.get('name')?.value).toBe('b')
        expect(stream.index).toBe(3)
    })
})
