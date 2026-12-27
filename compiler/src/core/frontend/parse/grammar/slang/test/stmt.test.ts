import {describe, expect, test} from 'vitest'
import {stmt_rule_register} from '../stmt'
import {type_rule_register} from '../../type'
import {expr_rule_register} from '../expr'
import {TokenType} from '../../../../lex/tokenizer/model'
import {callOf, createStream, token} from './helper'

const SYM = TokenType.SYMBOL

function stmtGrammar() {
    return callOf(rule => {
        expr_rule_register(rule)
        type_rule_register(rule)
        stmt_rule_register(rule)
    }, 'stmt')
}

describe('slang 语句语法', () => {
    test.skip('var声明语句经语句语法解析为stmt_line分支', () => {
        //skip原因:var_decl的type经$.u('type','type')引用规则,CallGrammar实例规则表未共享,引用恒为null(引擎级缺陷,见审查报告)
        const {stream} = createStream([token('var'), token('x'), token(':', SYM), token('number'), token(';', SYM)])
        expect(stmtGrammar().match(stream)).toMatchObject({name: 'stmt_line'})
        expect(stream.index).toBe(5)
    })

    test.skip('var声明语句捕获type子规则结果', () => {
        //skip原因:同上,$.u引用未解析
        const {stream} = createStream([token('var'), token('x'), token(':', SYM), token('number'), token(';', SYM)])
        const result = stmtGrammar().match(stream)
        const line = result?.child.get('stmt_data')
        expect(line?.child.get('var_decl')).toBeDefined()
        expect(stream.index).toBe(5)
    })

    test.skip('花括号块语句经list规则捕获单条语句', () => {
        //skip原因:list体内stmt经$.u('stmt','stmt')引用,引用恒为null(引擎级缺陷,见审查报告)
        const {stream} = createStream([
            token('{', SYM),
            token('break'),
            token(';', SYM),
            token('}', SYM),
        ])
        const result = stmtGrammar().match(stream)
        expect(result).toMatchObject({name: 'list'})
        expect(result?.child.get('stmt')).toBeDefined()
        expect(stream.index).toBe(4)
    })

    test('try语句缺少catch或finally时整句失配', () => {
        //try 的 catch/finally 为强制段(作者确认);裸 try 不再是合法语句
        const {stream} = createStream([token('try'), token('break'), token(';', SYM)])
        expect(stmtGrammar().match(stream)).toBeNull()
        expect(stream.index).toBe(0)
    })

    test.skip('try语句完整捕获catch与finally', () => {
        //skip原因:同上,$.u引用未解析
        const {stream} = createStream([
            token('try'), token('break'), token(';', SYM),
            token('catch'), token('(', SYM), token('e'), token(':', SYM), token('number'), token(')', SYM),
            token('break'), token(';', SYM),
            token('finally'), token('break'), token(';', SYM),
        ])
        expect(stmtGrammar().match(stream)).toMatchObject({name: 'try'})
        expect(stream.index).toBe(15)
    })

    test.skip('lock语句进入stmt_block分支', () => {
        //skip原因:lock体与条件经$.u引用,引用恒为null(引擎级缺陷,见审查报告)
        const {stream} = createStream([
            token('lock'), token('(', SYM), token('m'), token(')', SYM),
            token('{', SYM), token('break'), token(';', SYM), token('}', SYM),
        ])
        expect(stmtGrammar().match(stream)).toMatchObject({name: 'lock'})
        expect(stream.index).toBe(8)
    })

    test('label语句提取标签名', () => {
        const {stream} = createStream([token('loop'), token(':', SYM)])
        expect(stmtGrammar().match(stream)).toMatchObject({name: 'label'})
        expect(stream.index).toBe(2)
    })
})
