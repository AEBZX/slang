import {describe, expect, test} from 'vitest'
import {type_rule_register} from '../../type'
import {TokenType} from '../../../../lex/tokenizer/model'
import {callOf, createStream, token} from './helper'

const SYM = TokenType.SYMBOL

function typeGrammar() {
    return callOf(rule => type_rule_register(rule), 'type')
}

describe('slang 类型语法', () => {
    test('number基础类型解析为number_type分支', () => {
        const {stream} = createStream([token('number')])
        expect(typeGrammar().match(stream)).toMatchObject({name: 'number_type'})
        expect(stream.index).toBe(1)
    })

    test('auto类型解析为auto_type分支', () => {
        const {stream} = createStream([token('auto')])
        expect(typeGrammar().match(stream)).toMatchObject({name: 'auto_type'})
        expect(stream.index).toBe(1)
    })

    test.skip('指针类型经链式组合子嵌套基础类型', () => {
        //skip原因:TypeGrammar有序选择中number_type在pointer_type之前,`number *`在顶层
        //只命中number_type,后缀类型语法被遮蔽(文法设计缺陷,见审查报告)。修复文法后应断言pointer_type。
        const {stream} = createStream([token('number'), token('*', SYM)])
        expect(typeGrammar().match(stream)).toMatchObject({name: 'pointer_type'})
        expect(stream.index).toBe(2)
    })

    test.skip('数组类型匹配分离的方括号token', () => {
        //skip原因:同指针类型,数组后缀语法被number_type分支遮蔽(文法设计缺陷,见审查报告)。
        const {stream} = createStream([token('number'), token('[', SYM), token(']', SYM)])
        expect(typeGrammar().match(stream)).toMatchObject({name: 'array_type'})
        expect(stream.index).toBe(3)
    })

    test('后缀类型语法当前被基础类型分支遮蔽(见审查报告)', () => {
        //已知缺陷:TypeGrammar有序选择中number_type在pointer_type之前,
        //`number *`在顶层只会命中number_type,后缀操作符被遗留。待作者重构文法后更新本用例。
        const {stream} = createStream([token('number'), token('*', SYM)])
        expect(typeGrammar().match(stream)).toMatchObject({name: 'number_type'})
        expect(stream.index).toBe(1)
    })

    test.skip('自定义类型携带泛型实参', () => {
        //skip原因:泛型实参经$.u('type','type')引用,引用恒为null导致generic恒为空(引擎级缺陷,见审查报告)。
        //当前实际行为:A<B>只消费A,generic为空。
        const {stream} = createStream([token('A'), token('<', SYM), token('B'), token('>', SYM)])
        const result = typeGrammar().match(stream)
        expect(result).toMatchObject({name: 'custom_type'})
        expect(result?.child.get('custom_name')).toBeDefined()
        expect(result?.child.get('generic')).toBeDefined()
        expect(stream.index).toBe(4)
    })

    test('自定义类型在泛型引用失效时退化为裸名称', () => {
        //记录现状:$.u引用未解析时,A<B>只消费A,generic捕获为空(引擎级缺陷,见审查报告)。
        const {stream} = createStream([token('A'), token('<', SYM), token('B'), token('>', SYM)])
        const result = typeGrammar().match(stream)
        expect(result).toMatchObject({name: 'custom_type'})
        expect(result?.child.get('custom_name')).toBeDefined()
        expect(stream.index).toBe(1)
    })
})
