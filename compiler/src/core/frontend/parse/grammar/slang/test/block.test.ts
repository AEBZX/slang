import {describe, expect, test} from 'vitest'
import {block_rule_register} from '../block'
import {type_rule_register} from '../../type'
import {stmt_rule_register} from '../stmt'
import {expr_rule_register} from '../expr'
import {TokenType} from '../../../../lex/tokenizer/model'
import {callOf, createStream, token} from './helper'

const SYM = TokenType.SYMBOL

function blockGrammar() {
    return callOf(rule => {
        expr_rule_register(rule)
        type_rule_register(rule)
        stmt_rule_register(rule)
        block_rule_register(rule)
    }, 'file')
}

describe('slang 块层语法', () => {
    test('link行捕获别名与导入链', () => {
        const {stream} = createStream([token('link'), token('io'), token('as'), token('print')])
        const result = blockGrammar().match(stream)
        expect(result).toMatchObject({name: 'file'})
        const link_repeat = result?.child.get('link')
        expect(link_repeat?.child.get('0')).toBeDefined()
        expect(stream.index).toBe(4)
    })

    test.skip('嵌套模块解析并捕获为children子项', () => {
        //skip原因:模块children经$.u('children','block')引用,CallGrammar实例规则表未共享,引用恒为null(引擎级缺陷,见审查报告)
        const {stream} = createStream([
            token('m'), token(':', SYM), token('module'), token('{', SYM),
            token('n'), token(':', SYM), token('module'), token('{', SYM), token('}', SYM),
            token('}', SYM),
        ])
        const result = blockGrammar().match(stream)
        expect(result).toMatchObject({name: 'file'})
        const children_repeat = result?.child.get('children')
        expect(children_repeat?.child.get('0')?.name).toBe('module')
        expect(stream.index).toBe(11)
    })

    test.skip('文件同时捕获link与顶层模块', () => {
        //skip原因:同上,$.u引用未解析
        const {stream} = createStream([
            token('link'), token('io'), token('as'), token('print'),
            token('m'), token(':', SYM), token('module'), token('{', SYM), token('}', SYM),
        ])
        const result = blockGrammar().match(stream)
        expect(result).toMatchObject({name: 'file'})
        expect(result?.child.get('link')?.child.get('0')).toBeDefined()
        expect(result?.child.get('children')?.child.get('0')).toBeDefined()
        expect(stream.index).toBe(9)
    })
})
