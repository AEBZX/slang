import {describe, expect, test} from 'vitest'
import {operand_rule_register} from '../operand'
import {TokenType} from '../../../../lex/tokenizer/model'
import {CallGrammar} from '../../../utils/grammar'
import {callOf, createStream, matchWithShared, token} from './helper'

describe('sasm operand 语法', () => {
    test('literal_operand按值分派字面量分支', () => {
        const cases: [string, TokenType, string][] = [
            ['42', TokenType.NUMBER, 'number'],
            ['"hi"', TokenType.STRING, 'string'],
            ['true', TokenType.IDENTIFIER, 'boolean'],
            ['null', TokenType.IDENTIFIER, 'null'],
        ]
        for (const [value, type, name] of cases) {
            const {stream} = createStream([token(value, type)])
            const result = callOf(rule => operand_rule_register(rule), 'literal_operand').match(stream)
            expect(result).toMatchObject({name})
            expect(stream.index).toBe(1)
        }
    })

    test('identifier字面量需要%前缀并捕获name', () => {
        const {stream} = createStream([token('%'), token('x')])
        const result = callOf(rule => operand_rule_register(rule), 'literal_operand').match(stream)
        expect(result).toMatchObject({name: 'identifier'})
        expect(result?.token.get('name')?.value).toBe('x')
        expect(stream.index).toBe(2)
    })

    test('pop_out_int_get为无操作数操作数分支', () => {
        for (const word of ['pop', 'out', 'int_get']) {
            const {stream} = createStream([token(word)])
            const result = callOf(rule => operand_rule_register(rule), 'operand').match(stream)
            expect(result).toMatchObject({name: word})
            expect(stream.index).toBe(1)
        }
    })

    test('member捕获操作数与成员名', () => {
        const {stream} = createStream([token('member'), token('%'), token('x'), token('field')])
        const grammar = callOf(rule => operand_rule_register(rule), 'operand')
        CallGrammar.std = grammar
        try {
            const result = grammar.match(stream)
            expect(result).toMatchObject({name: 'member'})
            expect(result?.child.get('operand')?.name).toBe('identifier')
            expect(result?.token.get('name')?.value).toBe('field')
            expect(stream.index).toBe(4)
        } finally {
            CallGrammar.std = null
        }
    })

    test('alloc_index_call含子引用时经共享规则表解析', () => {
        const alloc_result = matchWithShared(rule => operand_rule_register(rule), 'operand', [
            token('alloc'),
            token('42', TokenType.NUMBER),
        ])
        expect(alloc_result.result).toMatchObject({name: 'alloc'})
        expect(alloc_result.result?.child.get('size')?.name).toBe('number')
        expect(alloc_result.stream.index).toBe(2)

        const index_result = matchWithShared(rule => operand_rule_register(rule), 'operand', [
            token('index'), token('%'), token('a'), token('%'), token('b'),
        ])
        expect(index_result.result).toMatchObject({name: 'index'})
        expect(index_result.result?.child.get('operand')?.name).toBe('identifier')
        expect(index_result.result?.child.get('index')?.name).toBe('identifier')
        expect(index_result.stream.index).toBe(5)

        const call_result = matchWithShared(rule => operand_rule_register(rule), 'operand', [
            token('call'), token('%'), token('f'), token('('), token(')'),
        ])
        expect(call_result.result).toMatchObject({name: 'call'})
        expect(call_result.result?.child.get('operand')?.name).toBe('identifier')
        expect(call_result.stream.index).toBe(5)
    })
})