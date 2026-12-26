import {describe, expect, test} from 'vitest'
import {StmtGrammar} from '../stmt'
import {TokenType} from '../../../../lex/tokenizer/model'
import {createStream, token} from './helper'

const SYM = TokenType.SYMBOL

describe('slang 语句语法', () => {
    test('var声明语句经语句语法解析为stmt_line分支', () => {
        const {stream} = createStream([token('var'), token('x'), token(':', SYM), token('number'), token(';', SYM)])
        expect(StmtGrammar().match(stream)).toMatchObject({name: 'stmt_line'})
        expect(stream.index).toBe(5)
    })

    test('return语句可无返回值', () => {
        const {stream} = createStream([token('return'), token(';', SYM)])
        expect(StmtGrammar().match(stream)).toMatchObject({name: 'stmt_line'})
        expect(stream.index).toBe(2)
    })

    test('花括号块语句经stmts重复捕获多条语句', () => {
        const {stream} = createStream([
            token('{', SYM),
            token('var'), token('a'), token(':', SYM), token('number'), token(';', SYM),
            token('return'), token(';', SYM),
            token('}', SYM),
        ])
        const result = StmtGrammar().match(stream)
        expect(result).toMatchObject({name: 'list_stmt'})
        expect(result?.key.get('stmts')?.index).toHaveLength(2)
        expect(stream.index).toBe(9)
    })
    test('try语句无catch与finally时仍完整匹配', () => {
        const {stream} = createStream([token('try'), token('return'), token(';', SYM)])
        expect(StmtGrammar().match(stream)).toMatchObject({name: 'try_stmt'})
        expect(stream.index).toBe(3)
    })
})
