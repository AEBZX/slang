import {describe, expect, test} from 'vitest'
import {MatchResult} from '../../../model'
import {TokenType} from '../../../../lex/tokenizer/model'
import {
    ArgPostfixExpr,
    ArrayExpr,
    BinaryExpr,
    BooleanLiteralExpr,
    CastPrefixExpr,
    IdentifierExpr,
    IncPostfixExpr,
    IndexPostfixExpr,
    LambdaExpr,
    MemberPostfixExpr,
    NewPrefixExpr,
    NullLiteralExpr,
    NumberLiteralExpr,
    TernaryExpr
} from '../../../../ast/slang/expr'
import {NumberType} from '../../../../ast/type'
import {aliasOf, buildDirect, ident, noOperationNode, nodeOf, numberType, repeatOf, token, tokNode} from './helper'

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

    test('前后缀自增减工厂包裹子表达式', () => {
        expect(entry(nodeOf('inc_postfix', [aliasOf(ident('x'), 'expr')]))).toBeInstanceOf(IncPostfixExpr)
        expect(entry(nodeOf('inc_prefix', [aliasOf(ident('x'), 'expr')]))).toBeInstanceOf(IncPostfixExpr)
    })

    test('index与member提取子表达式与成员名', () => {
        const indexResult = entry(nodeOf('index', [
            aliasOf(ident('a'), 'expr'),
            aliasOf(ident('i'), 'index')
        ])) as IndexPostfixExpr
        expect(indexResult).toBeInstanceOf(IndexPostfixExpr)
        expect(indexResult.index).toBeInstanceOf(IdentifierExpr)
        const memberResult = entry(nodeOf('member', [
            aliasOf(ident('a'), 'expr'),
            tokNode('name', token('b'))
        ])) as MemberPostfixExpr
        expect(memberResult.member).toBe('b')
    })

    test('arg工厂收集泛型与实参', () => {
        const generic = nodeOf('generic', [repeatOf('generic_list', [aliasOf(numberType(), 'type')])])
        const param = nodeOf('param', [repeatOf('param_list', [aliasOf(ident('x'), 'param_item')])])
        const data = nodeOf('arg', [
            aliasOf(ident('f'), 'expr'),
            aliasOf(generic, 'generic'),
            aliasOf(param, 'param')
        ])
        const result = entry(data) as ArgPostfixExpr
        expect(result).toBeInstanceOf(ArgPostfixExpr)
        expect(result.generic).toHaveLength(1)
        expect(result.generic[0]).toBeInstanceOf(NumberType)
        expect(result.args).toHaveLength(1)
        expect(result.args[0]).toBeInstanceOf(IdentifierExpr)
    })

    test('array工厂收集元素表达式', () => {
        const arrayData = repeatOf('array_data', [aliasOf(ident('a'), 'expr'), aliasOf(ident('b'), 'expr')])
        const data = nodeOf('array', [aliasOf(arrayData, 'array_data')])
        const result = entry(data) as ArrayExpr
        expect(result).toBeInstanceOf(ArrayExpr)
        expect(result.elements).toHaveLength(2)
    })

    test('cast_prefix工厂按类型包裹子表达式', () => {
        const data = nodeOf('cast_prefix', [
            aliasOf(numberType(), 'type'),
            aliasOf(ident('x'), 'expr')
        ])
        const result = entry(data)
        if (!(result instanceof CastPrefixExpr)) throw new Error('cast_prefix工厂未构建出CastPrefixExpr')
        expect(result.cast_type).toBeInstanceOf(NumberType)
        expect(result.expr).toBeInstanceOf(IdentifierExpr)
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

    test('new工厂构建NewPrefixExpr', () => {
        expect(entry(nodeOf('new', [aliasOf(ident('A'), 'expr')]))).toBeInstanceOf(NewPrefixExpr)
    })
})
