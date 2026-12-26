import {describe, expect, test} from 'vitest'
import {ParseTool} from '../tool'
import {token} from './helper'

describe('ParseTool 游标', () => {
    test('next返回当前token并前移一位', () => {
        const tool = new ParseTool([token('a'), token('b')])
        expect(tool.next().value).toBe('a')
        expect(tool.now().value).toBe('b')
        expect(tool.index).toBe(1)
    })

    test('backup与restore回退到压栈位置', () => {
        const tool = new ParseTool([token('a'), token('b'), token('c')])
        tool.next()
        tool.backup()
        tool.next()
        expect(tool.index).toBe(2)
        tool.restore()
        expect(tool.now().value).toBe('b')
    })

    test('clean仅弹栈不回退', () => {
        const tool = new ParseTool([token('a'), token('b')])
        tool.backup()
        tool.next()
        tool.clean()
        expect(tool.now().value).toBe('b')
        expect(tool._backup).toHaveLength(0)
    })

    test('now与peek在流末尾返回undefined不崩溃', () => {
        const tool = new ParseTool([token('a')])
        tool.next()
        expect(tool.now()).toBeUndefined()
        expect(tool.peek()).toBeUndefined()
    })
})
