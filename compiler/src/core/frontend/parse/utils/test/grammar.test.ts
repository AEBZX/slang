import {describe, expect, test} from 'vitest'
import {$} from '../grammar'
import {Grammar} from '../../model'
import {createStream, token} from './helper'
import {TokenType} from '../../../lex/tokenizer/model'

function makeRule(name: string, accept: (value: string) => boolean): Grammar {
    return {
        name,
        rules: [],
        error: true,
        match(stream) {
            const now = stream.now()
            if (now == null || !accept(now.value)) return null
            return {name, alias: name, data: null, token: new Map([[name, stream.next()]]), child: new Map()}
        }
    }
}

describe('语法组合子测试', () => {
    test('SeqGrammar按序匹配并返回命名节点', () => {
        const tokens = [token('var'), token('x'), token('=', TokenType.SYMBOL)]
        const {stream} = createStream(tokens)
        const result = $.s('decl', 'var', TokenType.IDENTIFIER, TokenType.SYMBOL).match(stream)
        expect(result).toMatchObject({name: 'decl', alias: 'decl', data: null})
        expect(stream.index).toBe(3)
    })

    test('SeqGrammar命名token子规则按名收入token映射', () => {
        const {stream} = createStream([token('x')])
        const result = $.s('decl', $.t('name', TokenType.IDENTIFIER)).match(stream)
        expect(result?.token.get('name')?.value).toBe('x')
        expect(result?.alias).toBe('decl')
        expect(stream.index).toBe(1)
    })

    test('SeqGrammar子规则结果按名写入child', () => {
        const {stream} = createStream([token('a'), token('b')])
        const inner = makeRule('inner', value => value === 'b')
        const result = $.s('outer', 'a', inner).match(stream)
        expect(result?.child.get('inner')?.name).toBe('inner')
        expect(result?.child.get('inner')?.token.get('inner')?.value).toBe('b')
        expect(stream.index).toBe(2)
    })

    test('SeqGrammar字面量失配时记录错误并回滚游标', () => {
        const tokens = [token('a'), token('x')]
        const {stream, logger} = createStream(tokens)
        const result = $.s('pair', 'a', 'b').match(stream)
        expect(result).toBeNull()
        expect(stream.index).toBe(0)
        expect(logger.auto).toHaveBeenCalledTimes(1)
    })

    test('OrGrammar在首个分支失配时尝试后续分支', () => {
        const {stream, logger} = createStream([token('b')])
        const grammar = $.o('choice',
            $.s('first', 'a'),
            $.s('second', 'b')
        )
        const result = grammar.match(stream)
        expect(result).toMatchObject({name: 'second'})
        expect(result?.alias).toBe('choice')
        expect(stream.index).toBe(1)
        expect(logger.auto).not.toHaveBeenCalled()
    })

    test('OrGrammar备选分支内嵌套TokenGrammar失配时不记录错误', () => {
        const {stream, logger} = createStream([token('b')])
        const grammar = $.o('choice',
            $.s('first', $.t('op', 'a')),
            $.s('second', 'b')
        )
        const result = grammar.match(stream)
        expect(result).toMatchObject({name: 'second'})
        expect(stream.index).toBe(1)
        expect(logger.auto).not.toHaveBeenCalled()
    })

    test('OptionalGrammar与RepeatGrammar试探失配时不记录错误', () => {
        const optional = createStream([token('b')])
        const optionalResult = $.c('opt', $.s('inner', $.t('tag', 'a'))).match(optional.stream)
        expect(optionalResult?.name).toBe('opt')
        expect(optionalResult?.child.size).toBe(0)
        expect(optional.logger.auto).not.toHaveBeenCalled()
        const repeat = createStream([token('a'), token('b')])
        const repeatResult = $.r('items', $.s('item', $.t('tag', 'a'))).match(repeat.stream)
        expect(repeatResult?.child.get('0')).toBeDefined()
        expect(repeatResult?.child.get('1')).toBeUndefined()
        expect(repeat.stream.index).toBe(1)
        expect(repeat.logger.auto).not.toHaveBeenCalled()
    })

    test('WhileGrammar分隔符失配正常结束时不记录错误', () => {
        const {stream, logger} = createStream([token('a')])
        const grammar = $.w('list', makeRule('item', value => value === 'a'), $.t('split', ','))
        const result = grammar.match(stream)
        expect(result?.child.get('0')).toBeDefined()
        expect(stream.index).toBe(1)
        expect(logger.auto).not.toHaveBeenCalled()
    })

    test('OptionalGrammar失配时应返回空结果', () => {
        const {stream} = createStream([token('x')])
        const result = $.c('opt', $.s('inner', 'a')).match(stream)
        expect(result?.name).toBe('opt')
        expect(result?.child.size).toBe(0)
        expect(result?.token.size).toBe(0)
        expect(result?.data).toBeNull()
    })

    test('WhileGrammar按分隔符重复捕获', () => {
        const {stream} = createStream([token('a'), token(','), token('a'), token(','), token('a')])
        const grammar = $.w('list', makeRule('item', value => value === 'a'), makeRule('split', value => value === ','))
        const result = grammar.match(stream)
        expect(result?.child.get('0')).toBeDefined()
        expect(result?.child.get('2')).toBeDefined()
        expect(stream.index).toBe(5)
    })

    test('RepeatGrammar持续匹配至失配并返回空结果兜底', () => {
        const {stream} = createStream([token('a'), token('a'), token('b')])
        const grammar = $.r('items', $.s('item', 'a'))
        const result = grammar.match(stream)
        expect(result?.name).toBe('items')
        expect(result?.child.get('0')).toBeDefined()
        expect(result?.child.get('1')).toBeDefined()
        const empty = createStream([token('b')])
        const emptyGrammar = $.r('items', $.s('item', 'a'))
        const emptyResult = emptyGrammar.match(empty.stream)
        expect(emptyResult?.name).toBe('items')
        expect(emptyResult?.child.size).toBe(0)
    })

    test('AliasGrammar把别名写入子结果供父级按键捕获', () => {
        const {stream} = createStream([token('b')])
        const result = $.s('pair', $.a('left', makeRule('inner', value => value === 'b'))).match(stream)
        expect(result?.child.get('left')?.name).toBe('inner')
    })
})
