import {describe, expect, test} from 'vitest'
import {FileGrammar} from '../block'
import {TokenType} from '../../../../lex/tokenizer/model'
import {createStream, token} from './helper'

const SYM = TokenType.SYMBOL

describe('slang 块层语法', () => {
    test('link行捕获别名与导入链', () => {
        const {stream} = createStream([token('link'), token('io'), token('as'), token('print')])
        const result = FileGrammar().match(stream)
        expect(result).toMatchObject({name: 'file'})
        expect(result?.key.get('link')?.index).toHaveLength(1)
        expect(stream.index).toBe(4)
    })

    test('空模块解析并捕获为children子项', () => {
        const {stream} = createStream([token('m'), token(':', SYM), token('module'), token('{', SYM), token('}', SYM)])
        const result = FileGrammar().match(stream)
        expect(result).toMatchObject({name: 'file'})
        expect(result?.key.get('children')?.index).toHaveLength(1)
        expect(stream.index).toBe(5)
    })

    test('文件同时捕获link与顶层模块', () => {
        const {stream} = createStream([
            token('link'), token('io'), token('as'), token('print'),
            token('m'), token(':', SYM), token('module'), token('{', SYM), token('}', SYM),
        ])
        const result = FileGrammar().match(stream)
        expect(result).toMatchObject({name: 'file'})
        expect(result?.key.get('link')?.index).toHaveLength(1)
        expect(result?.key.get('children')?.index).toHaveLength(1)
        expect(stream.index).toBe(9)
    })
})
