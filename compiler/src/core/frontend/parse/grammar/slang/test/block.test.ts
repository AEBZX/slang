import {describe, expect, test} from 'vitest'
import {block_rule_register} from '../block'
import {type_rule_register} from '../../type'
import {stmt_rule_register} from '../stmt'
import {expr_rule_register} from '../expr'
import {TokenType} from '../../../../lex/tokenizer/model'
import {matchWithShared, token} from './helper'

const SYM = TokenType.SYMBOL

function parseFile(tokens: ReturnType<typeof token>[]) {
    return matchWithShared(rule => {
        expr_rule_register(rule)
        type_rule_register(rule)
        stmt_rule_register(rule)
        block_rule_register(rule)
    }, 'file', tokens)
}

describe('slang 块层语法', () => {
    test('link行捕获别名与导入链', () => {
        const {result, stream} = parseFile([token('link'), token('io'), token('as'), token('print')])
        expect(result).toMatchObject({name: 'file'})
        const link_repeat = result?.child.get('link')
        expect(link_repeat?.child.get('0')).toBeDefined()
        expect(stream.index).toBe(4)
    })

    test('嵌套模块解析并捕获为children子项', () => {
        const {result, stream} = parseFile([
            token('m'), token(':', SYM), token('module'), token('{', SYM),
            token('n'), token(':', SYM), token('module'), token('{', SYM), token('}', SYM),
            token('}', SYM),
        ])
        expect(result).toMatchObject({name: 'file'})
        const children_repeat = result?.child.get('children')
        expect(children_repeat?.child.get('0')?.name).toBe('module')
        expect(stream.index).toBe(10)
    })

    test('文件同时捕获link与顶层模块', () => {
        const {result, stream} = parseFile([
            token('link'), token('io'), token('as'), token('print'),
            token('m'), token(':', SYM), token('module'), token('{', SYM), token('}', SYM),
        ])
        expect(result).toMatchObject({name: 'file'})
        expect(result?.child.get('link')?.child.get('0')).toBeDefined()
        expect(result?.child.get('children')?.child.get('0')).toBeDefined()
        expect(stream.index).toBe(9)
    })
})
