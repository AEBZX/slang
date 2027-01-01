import {describe, expect, test} from 'vitest'
import {stmt_rule_register} from '../stmt'
import {type_rule_register} from '../../type'
import {expr_rule_register} from '../expr'
import {TokenType} from '../../../../lex/tokenizer/model'
import {matchWithShared, token} from './helper'

const SYM = TokenType.SYMBOL

function parseStmt(tokens: ReturnType<typeof token>[]) {
    return matchWithShared(rule => {
        expr_rule_register(rule)
        type_rule_register(rule)
        stmt_rule_register(rule)
    }, 'stmt', tokens)
}

describe('slang 语句语法', () => {
    test('var声明语句经语句语法解析为stmt_line分支', () => {
        const {result, stream} = parseStmt([
            token('var'), token('x'), token(':', SYM), token('number'), token(';', SYM)
        ])
        expect(result).toMatchObject({name: 'stmt_line'})
        expect(stream.index).toBe(5)
    })

    test('var声明语句捕获type子规则结果', () => {
        const {result, stream} = parseStmt([
            token('var'), token('x'), token(':', SYM), token('number'), token(';', SYM)
        ])
        const line = result?.child.get('stmt_data')
        expect(line?.name).toBe('var_decl')
        expect(line?.child.get('type')?.name).toBe('fix_type')
        expect(stream.index).toBe(5)
    })

    test('花括号块语句经list规则捕获单条语句', () => {
        const {result, stream} = parseStmt([
            token('{', SYM),
            token('break'),
            token(';', SYM),
            token('}', SYM),
        ])
        expect(result).toMatchObject({name: 'list'})
        expect(result?.child.get('stmt')).toBeDefined()
        expect(stream.index).toBe(4)
    }, 30000)

    test('try语句缺少catch或finally时整句失配', () => {
        const {result, stream} = parseStmt([token('try'), token('break'), token(';', SYM)])
        expect(result).toBeNull()
        expect(stream.index).toBe(0)
    }, 30000)

    test('try语句完整捕获catch与finally', () => {
        const {result, stream} = parseStmt([
            token('try'), token('break'), token(';', SYM),
            token('catch'), token('(', SYM), token('e'), token(':', SYM), token('number'), token(')', SYM),
            token('break'), token(';', SYM),
            token('finally'), token('break'), token(';', SYM),
        ])
        expect(result).toMatchObject({name: 'try'})
        expect(stream.index).toBe(14)
    }, 30000)

    test('label语句提取标签名', () => {
        const {result, stream} = parseStmt([token('loop'), token(':', SYM)])
        expect(result).toMatchObject({name: 'label'})
        expect(stream.index).toBe(2)
    }, 30000)
})
