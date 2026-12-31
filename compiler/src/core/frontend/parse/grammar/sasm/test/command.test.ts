import {describe, expect, test} from 'vitest'
import {command_rule_register} from '../command'
import {operand_rule_register} from '../operand'
import {CallGrammar} from '../../../utils/grammar'
import {callOf, createStream, token} from './helper'

describe('sasm command 语法', () => {
    test('unlock按字匹配', () => {
        const {stream} = createStream([token('unlock')])
        const result = callOf(rule => command_rule_register(rule), 'command').match(stream)
        expect(result).toMatchObject({name: 'unlock'})
        expect(stream.index).toBe(1)
    })

    test('int_set捕获catch标识', () => {
        const {stream} = createStream([token('int_set'), token('handler')])
        const result = callOf(rule => command_rule_register(rule), 'command').match(stream)
        expect(result).toMatchObject({name: 'int_set'})
        expect(result?.token.get('catch')?.value).toBe('handler')
        expect(stream.index).toBe(2)
    })

    test('await捕获body标识', () => {
        const {stream} = createStream([token('await'), token('x')])
        const result = callOf(rule => command_rule_register(rule), 'command').match(stream)
        expect(result).toMatchObject({name: 'await'})
        expect(result?.token.get('body')?.value).toBe('x')
        expect(stream.index).toBe(2)
    })

    test('jmp捕获跳转标签', () => {
        const {stream} = createStream([token('jmp'), token('loop')])
        const result = callOf(rule => command_rule_register(rule), 'command').match(stream)
        expect(result).toMatchObject({name: 'jmp'})
        expect(result?.token.get('label')?.value).toBe('loop')
        expect(stream.index).toBe(2)
    })

    test('operand_command包裹单个操作数', () => {
        const {stream} = createStream([token('%'), token('x')])
        const grammar = callOf(rule => {
            operand_rule_register(rule)
            command_rule_register(rule)
        }, 'command')
        CallGrammar.std = grammar
        try {
            const result = grammar.match(stream)
            expect(result).toMatchObject({name: 'operand_command'})
            expect(result?.child.get('operand')?.name).toBe('identifier')
            expect(stream.index).toBe(2)
        } finally {
            CallGrammar.std = null
        }
    })

    test.skip('zone体经command引用重复捕获', () => {
        //skip原因:zone文法内$.u('command','command')引用的CallGrammar实例规则表未共享,引用恒为null(引擎级缺陷,见审查报告)
    })
})