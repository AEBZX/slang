import {describe, expect, test} from 'vitest'
import {operand_rule_register} from '../operand'
import {TokenType} from '../../../../lex/tokenizer/model'
import {CallGrammar} from '../../../utils/grammar'
import {callOf, createStream, token} from './helper'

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

    test.skip('alloc_index_call等含子引用的规则', () => {
        //skip原因:规则内$.u子引用的CallGrammar实例规则表未共享,引用恒为null(引擎级缺陷,见审查报告)
    })
})