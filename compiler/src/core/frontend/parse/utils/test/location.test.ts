import {describe, expect, test} from 'vitest'
import {location} from '../location'
import {MatchResult} from '../../model'
import {Token} from '../../../lex/tokenizer/model'
import {TokenType} from '../../../lex/tokenizer/model'
import {TEST_FILE, token} from './helper'

function matchOf(name: string, ...items: (Token|MatchResult)[]): MatchResult {
    return {name, index: items, key: new Map()}
}

describe('location 计算', () => {
    test('空match返回空location不抛错', () => {
        expect(location(matchOf('empty'))).toMatchObject({file: '', line: [], text: ''})
    })

    test('单token取token行号与文本', () => {
        const data = matchOf('number', token('1', TokenType.NUMBER, 3))
        expect(location(data)).toMatchObject({file: TEST_FILE, line: [3], text: '1'})
    })

    test('多token按行号排序合并文本', () => {
        const data = matchOf('assign', token('a'), token('=', TokenType.SYMBOL, 2), token('1', TokenType.NUMBER, 3))
        const loc = location(data)
        expect(loc.line).toMatchObject([1, 2, 3])
        expect(loc.text).toBe('a\n=\n1')
    })

    test('嵌套match递归合并行号', () => {
        const inner = matchOf('number', token('1', TokenType.NUMBER, 2))
        const outer = matchOf('assign', token('a'), inner)
        const loc = location(outer)
        expect(loc.line).toMatchObject([1, 2])
        expect(loc.text).toBe('a\n1')
    })

    test('嵌套空index的match合并不抛错', () => {
        const emptyRepeat = matchOf('link')
        const outer = matchOf('file', emptyRepeat, matchOf('number', token('1', TokenType.NUMBER, 1)))
        const loc = location(outer)
        expect(loc.line).toMatchObject([1])
        expect(loc.text).toBe('1')
    })
})
