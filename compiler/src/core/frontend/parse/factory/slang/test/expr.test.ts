import {describe, expect, test} from 'vitest'
import {MatchResult} from '../../../model'
import {TokenType} from '../../../../lex/tokenizer/model'
import {
    ArgPostfixExpr,
    ArrayExpr,
    BinaryExpr,
    BitNotPrefixExpr,
    BooleanLiteralExpr,
    CastPrefixExpr,
    DecPostfixExpr,
    IdentifierExpr,
    IncPostfixExpr,
    IndexPostfixExpr,
    LambdaExpr,
    MemberPostfixExpr,
    MinusPrefixExpr,
    NewPrefixExpr,
    NotPrefixExpr,
    NullLiteralExpr,
    NumberLiteralExpr,
    PlusPrefixExpr,
    TernaryExpr
} from '../../../../ast/slang/expr'
import {NumberType} from '../../../../ast/type'
import {aliasOf, buildDirect, fixNode, ident, noOperationNode, nodeOf, numberType, postfixNode, prefixNode, repeatOf, token, tokNode} from './helper'

function entry(data: MatchResult) {
    return buildDirect(data)
}

describe('slang expr 工厂', () => {
    test('number字面量构建NumberLiteralExpr', () => {
        const result = entry(tokNode('number', token('1', TokenType.NUMBER)))
        expect(result).toBeInstanceOf(NumberLiteralExpr)
        expect((result as NumberLiteralExpr).value).toBe('1')
    })

    test('string字面量脱糖为字符数组且boolean构建BooleanLiteralExpr', () => {
        const str_result = entry(tokNode('string', token('"abc"', TokenType.STRING)))
        expect(str_result).toBeInstanceOf(ArrayExpr)
        const chars = (str_result as ArrayExpr).elements
        expect(chars).toHaveLength(3)
        expect((chars[0] as NumberLiteralExpr).value).toBe('97')
        expect(entry(tokNode('boolean', token('true')))).toBeInstanceOf(BooleanLiteralExpr)
    })

    test('null字面量工厂不携带值', () => {
        expect(entry(tokNode('null', token('null')))).toBeInstanceOf(NullLiteralExpr)
    })

    test('identifier工厂提取名字', () => {
        const result = entry(ident('x'))
        expect(result).toBeInstanceOf(IdentifierExpr)
        expect((result as IdentifierExpr).name).toBe('x')
    })

    test('parenthesized工厂取expr捕获', () => {
        expect(entry(nodeOf('parenthesized', [aliasOf(ident('x'), 'expr')]))).toBeInstanceOf(IdentifierExpr)
    })

    test('binary工厂构建左右操作数与操作符', () => {
        const data = nodeOf('binary', [
            aliasOf(ident('a'), 'left'),
            tokNode('op', token('+', TokenType.SYMBOL)),
            aliasOf(ident('b'), 'right')
        ])
        const result = entry(data) as BinaryExpr
        expect(result).toBeInstanceOf(BinaryExpr)
        expect(result.op).toBe('+')
        expect(result.left).toBeInstanceOf(IdentifierExpr)
        expect(result.right).toBeInstanceOf(IdentifierExpr)
        expect(result.operation).toBe(true)
    })

    test('binary的operation标记由no_operation节点决定', () => {
        const data = nodeOf('binary', [
            noOperationNode(),
            aliasOf(ident('a'), 'left'),
            tokNode('op', token('+', TokenType.SYMBOL)),
            aliasOf(ident('b'), 'right')
        ])
        const result = entry(data) as BinaryExpr
        expect(result).toBeInstanceOf(BinaryExpr)
        expect(result.operation).toBe(false)
        expect((result.left as IdentifierExpr).name).toBe('a')
        expect((result.right as IdentifierExpr).name).toBe('b')
    })

    test('ternary工厂按cond与left/right顺序构建三段', () => {
        const data = nodeOf('ternary', [
            aliasOf(ident('c'), 'cond'),
            aliasOf(ident('a'), 'left'),
            aliasOf(ident('b'), 'right')
        ])
        const result = entry(data) as TernaryExpr
        expect(result).toBeInstanceOf(TernaryExpr)
        expect(result.cond).toBeInstanceOf(IdentifierExpr)
    })

    test('postfix工厂按fix_list构建自增减', () => {
        expect(entry(postfixNode(ident('x'), [fixNode('inc')]))).toBeInstanceOf(IncPostfixExpr)
        expect(entry(postfixNode(ident('x'), [fixNode('dec')]))).toBeInstanceOf(DecPostfixExpr)
    })

    test('postfix工厂构建index与member并保留成员名', () => {
        const indexResult = entry(postfixNode(ident('a'), [
            fixNode('index', [aliasOf(ident('i'), 'index')])
        ])) as IndexPostfixExpr
        expect(indexResult).toBeInstanceOf(IndexPostfixExpr)
        expect(indexResult.index).toBeInstanceOf(IdentifierExpr)
        const memberResult = entry(postfixNode(ident('a'), [
            fixNode('member', [tokNode('name', token('b'))])
        ])) as MemberPostfixExpr
        expect(memberResult).toBeInstanceOf(MemberPostfixExpr)
        expect(memberResult.member).toBe('b')
    })

    test('postfix工厂按fix_list顺序从左到右嵌套', () => {
        const result = entry(postfixNode(ident('a'), [
            fixNode('index', [aliasOf(ident('i'), 'index')]),
            fixNode('member', [tokNode('name', token('b'))])
        ])) as MemberPostfixExpr
        expect(result).toBeInstanceOf(MemberPostfixExpr)
        expect(result.member).toBe('b')
        expect(result.expr).toBeInstanceOf(IndexPostfixExpr)
    })

    test('postfix工厂arg收集泛型与实参', () => {
        const generic = nodeOf('generic', [repeatOf('generic_list', [aliasOf(numberType(), 'type')])])
        const param = nodeOf('param', [repeatOf('param_list', [aliasOf(ident('x'), 'param_item')])])
        const result = entry(postfixNode(ident('f'), [
            fixNode('arg', [aliasOf(generic, 'generic'), aliasOf(param, 'param')])
        ])) as ArgPostfixExpr
        expect(result).toBeInstanceOf(ArgPostfixExpr)
        expect(result.generic).toHaveLength(1)
        expect(result.generic[0]).toBeInstanceOf(NumberType)
        expect(result.args).toHaveLength(1)
        expect(result.args[0]).toBeInstanceOf(IdentifierExpr)
    })

    test('postfix的operation标记由no_operation节点决定', () => {
        const result = entry(postfixNode(ident('x'), [fixNode('inc')], true)) as IncPostfixExpr
        expect(result).toBeInstanceOf(IncPostfixExpr)
        expect(result.operation).toBe(false)
    })

    test('postfix与prefix不覆写基础表达式固定的operation标记', () => {
        const plain_postfix = entry(postfixNode(ident('x'))) as IdentifierExpr
        expect(plain_postfix.operation).toBe(false)
        const plain_prefix = entry(prefixNode(ident('x'))) as IdentifierExpr
        expect(plain_prefix.operation).toBe(false)
        const member = entry(postfixNode(ident('a'), [
            fixNode('member', [tokNode('name', token('b'))])
        ])) as MemberPostfixExpr
        expect(member.operation).toBe(false)
    })

    test('prefix工厂无前缀操作时直接返回postfix子表达式', () => {
        const result = entry(prefixNode(ident('x')))
        expect(result).toBeInstanceOf(IdentifierExpr)
        expect((result as IdentifierExpr).name).toBe('x')
    })

    test('prefix工厂按fix_list逆序包裹前缀操作', () => {
        const result = entry(prefixNode(ident('x'), [
            fixNode('not'),
            fixNode('minus')
        ])) as NotPrefixExpr
        expect(result).toBeInstanceOf(NotPrefixExpr)
        expect(result.expr).toBeInstanceOf(MinusPrefixExpr)
        expect((result.expr as MinusPrefixExpr).expr).toBeInstanceOf(IdentifierExpr)
    })

    test('prefix工厂支持plus与bit_not', () => {
        expect(entry(prefixNode(ident('x'), [fixNode('plus')]))).toBeInstanceOf(PlusPrefixExpr)
        expect(entry(prefixNode(ident('x'), [fixNode('bit_not')]))).toBeInstanceOf(BitNotPrefixExpr)
    })

    test('array工厂收集元素表达式', () => {
        const arrayData = repeatOf('array_data', [aliasOf(ident('a'), 'expr'), aliasOf(ident('b'), 'expr')])
        const data = nodeOf('array', [aliasOf(arrayData, 'array_data')])
        const result = entry(data) as ArrayExpr
        expect(result).toBeInstanceOf(ArrayExpr)
        expect(result.elements).toHaveLength(2)
    })

    test('prefix工厂cast按类型包裹子表达式', () => {
        const result = entry(prefixNode(ident('x'), [
            fixNode('cast', [aliasOf(numberType(), 'type')])
        ]))
        if (!(result instanceof CastPrefixExpr)) throw new Error('prefix cast工厂未构建出CastPrefixExpr')
        expect(result.cast_type).toBeInstanceOf(NumberType)
        expect(result.expr).toBeInstanceOf(IdentifierExpr)
        expect(result.operation).toBe(false)
    })

    test('prefix工厂inc与dec复用后缀节点', () => {
        expect(entry(prefixNode(ident('x'), [fixNode('inc')]))).toBeInstanceOf(IncPostfixExpr)
        expect(entry(prefixNode(ident('x'), [fixNode('dec')]))).toBeInstanceOf(DecPostfixExpr)
    })

    test('prefix的operation标记由no_operation节点决定且单操作数时传播到内部postfix表达式', () => {
        const notResult = entry(prefixNode(ident('x'), [fixNode('not')], true)) as NotPrefixExpr
        expect(notResult).toBeInstanceOf(NotPrefixExpr)
        expect(notResult.operation).toBe(false)
        const inner = postfixNode(ident('x'), [fixNode('inc')])
        const postfixResult = entry(prefixNode(inner, [], true)) as IncPostfixExpr
        expect(postfixResult).toBeInstanceOf(IncPostfixExpr)
        expect(postfixResult.operation).toBe(false)
    })

    test('lambda工厂按generic在前param在后构建', () => {
        const generic = nodeOf('generic', [
            repeatOf('generic', [nodeOf('generic_item', [tokNode('name', token('T'))])])
        ])
        const param = nodeOf('param', [
            repeatOf('param_list', [nodeOf('param_item', [
                tokNode('name', token('a')),
                aliasOf(numberType(), 'type')
            ])])
        ])
        const data = nodeOf('lambda', [
            aliasOf(generic, 'generic'),
            aliasOf(param, 'param'),
            aliasOf(numberType(), 'type'),
            aliasOf(nodeOf('break', []), 'stmt')
        ])
        const result = entry(data) as LambdaExpr
        expect(result).toBeInstanceOf(LambdaExpr)
        expect(result.generic.get('T')).toBeDefined()
        expect(result.params.get('a')).toBeInstanceOf(NumberType)
    })

    test('prefix工厂new构建NewPrefixExpr', () => {
        expect(entry(prefixNode(ident('A'), [fixNode('new')]))).toBeInstanceOf(NewPrefixExpr)
    })
})
