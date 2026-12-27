import {describe, expect, test} from 'vitest'
import {location} from '../location'
import {MatchResult} from '../../model'
import {TokenType} from '../../../lex/tokenizer/model'
import {TEST_FILE, token} from './helper'

//单token节点,模拟TokenGrammar产物
function tokNode(value: string, type: TokenType = TokenType.IDENTIFIER, line = 1): MatchResult {
    return {name: 'token', alias: 'token', data: token(value, type, line), token: new Map(), child: new Map()}
}

//空复合节点,模拟Seq/Optional产物
function nodeOf(name: string, children: MatchResult[] = []): MatchResult {
    const child = new Map<string, MatchResult>()
    children.forEach((item, index) => child.set('' + index, item))
    return {name, alias: name, data: null, token: new Map(), child}
}

describe('location 计算', () => {
    test('空match返回空location不抛错', () => {
        expect(location(nodeOf('empty'))).toMatchObject({file: '', line: [], text: ''})
        expect(location(null)).toMatchObject({file: '', line: [], text: ''})
    })

    test('裸token节点取token行号与文本', () => {
        const data = tokNode('1', TokenType.NUMBER, 3)
        expect(location(data)).toMatchObject({file: TEST_FILE, line: [3], text: '1'})
    })

    test('多token按行号排序合并文本', () => {
        const data = nodeOf('assign', [
            tokNode('a', TokenType.IDENTIFIER, 1),
            tokNode('=', TokenType.SYMBOL, 2),
            tokNode('1', TokenType.NUMBER, 3)
        ])
        const loc = location(data)
        expect(loc.line).toMatchObject([1, 2, 3])
        expect(loc.text).toBe('a\n=\n1')
    })

    test('嵌套match递归合并行号', () => {
        const inner = nodeOf('number', [tokNode('1', TokenType.NUMBER, 2)])
        const outer = nodeOf('assign', [tokNode('a'), inner])
        const loc = location(outer)
        expect(loc.line).toMatchObject([1, 2])
        expect(loc.text).toBe('a\n1')
    })

    test('嵌套空子项的match合并不抛错', () => {
        const emptyRepeat = nodeOf('link')
        const outer = nodeOf('file', [emptyRepeat, nodeOf('number', [tokNode('1', TokenType.NUMBER, 1)])])
        const loc = location(outer)
        expect(loc.line).toMatchObject([1])
        expect(loc.text).toBe('1')
    })
})
