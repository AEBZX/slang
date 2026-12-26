import {describe, expect, test} from 'vitest'
import {MatchResult} from '../../../model'
import {TokenType} from '../../../../lex/tokenizer/model'
import {NumberType} from '../../../../ast/slang/type'
import {
    ArrayExpr,
    CastPrefixExpr,
    BinaryExpr,
    BoolLiteralExpr,
    IdentifierExpr,
    IncPostfixExpr,
    IndexPostfixExpr,
    LambdaExpr,
    MemberPostfixExpr,
    NullLiteralExpr,
    NumberLiteralExpr,
    StringLiteralExpr,
    TernaryExpr
} from '../../../../ast/slang/expr'
import {Type} from '../../../../ast/decl'
import {makeFactory, matchOf, token} from './helper'

function entry(data:MatchResult){
    const factory=makeFactory()
    factory.EntrySet((_data,_logger,build)=>build(data))
    return factory.Build(data)
}
const ident=(name:string)=>matchOf('identifier',[token(name)])
const numberType=matchOf('number_type',[token('number')])

describe('slang expr 工厂',()=>{
    test('number字面量构建NumberLiteralExpr',()=>{
        const result=entry(matchOf('number',[token('1')]))
        expect(result).toBeInstanceOf(NumberLiteralExpr)
        expect((result as NumberLiteralExpr).value).toBe('1')
    })

    test('string与boolean字面量构建对应类型',()=>{
        expect(entry(matchOf('string',[token('"abc"')]))).toBeInstanceOf(StringLiteralExpr)
        expect(entry(matchOf('boolean',[token('true')]))).toBeInstanceOf(BoolLiteralExpr)
    })

    test('null字面量工厂不携带值',()=>{
        expect(entry(matchOf('null',[token('null')]))).toBeInstanceOf(NullLiteralExpr)
    })

    test('identifier工厂提取名字',()=>{
        const result=entry(ident('x'))
        expect(result).toBeInstanceOf(IdentifierExpr)
        expect((result as IdentifierExpr).name).toBe('x')
    })

    test('parenthesized工厂取expr捕获',()=>{
        const data=matchOf('parenthesized',[token('('),ident('x'),token(')')],[['expr',ident('x')]])
        expect(entry(data)).toBeInstanceOf(IdentifierExpr)
    })

    test('binary工厂构建左右操作数与操作符',()=>{
        const data=matchOf('binary',[ident('a'),token('+'),ident('b')])
        const result=entry(data) as BinaryExpr
        expect(result).toBeInstanceOf(BinaryExpr)
        expect(result.op).toBe('+')
        expect(result.left).toBeInstanceOf(IdentifierExpr)
        expect(result.right).toBeInstanceOf(IdentifierExpr)
    })

    test('ternary工厂按问号冒号顺序构建三段',()=>{
        const data=matchOf('ternary',[ident('c'),token('?'),ident('a'),token(':'),ident('b')])
        const result=entry(data) as TernaryExpr
        expect(result).toBeInstanceOf(TernaryExpr)
        expect(result.cond).toBeInstanceOf(IdentifierExpr)
    })

    test('inc_postfix工厂包裹子表达式',()=>{
        const data=matchOf('inc_postfix',[ident('x'),token('++')])
        const result=entry(data) as IncPostfixExpr
        expect(result).toBeInstanceOf(IncPostfixExpr)
        expect(result.expr).toBeInstanceOf(IdentifierExpr)
    })

    test('index与member_postfix提取子表达式与成员名',()=>{
        const indexResult=entry(matchOf('index_postfix',[ident('a'),token('['),ident('i'),token(']')])) as IndexPostfixExpr
        expect(indexResult).toBeInstanceOf(IndexPostfixExpr)
        expect(indexResult.index).toBeInstanceOf(IdentifierExpr)
        const memberResult=entry(matchOf('member_postfix',[ident('a'),token('.'),token('b')])) as MemberPostfixExpr
        expect(memberResult.member).toBe('b')
    })

    test('arg_postfix工厂收集泛型与实参',()=>{
        const genericList=matchOf('generic',[numberType])
        const paramList=matchOf('param',[ident('x')])
        const data=matchOf('arg_postfix',[ident('f'),token('<'),genericList,token('>'),token('('),paramList,token(')')],
            [['generic',genericList],['param',paramList]])
        const result=entry(data) as any
        expect(result).toBeInstanceOf(Object)
        expect(result.generic.length).toBe(1)
        expect(result.generic[0]).toBeInstanceOf(NumberType)
        expect(result.args.length).toBe(1)
        expect(result.args[0]).toBeInstanceOf(IdentifierExpr)
    })

    test('array工厂收集元素表达式',()=>{
        const arrayData=matchOf('array_data',[ident('a'),ident('b')])
        const data=matchOf('array',[token('['),arrayData,token(']')],[['array_data',arrayData]])
        const result=entry(data) as ArrayExpr
        expect(result).toBeInstanceOf(ArrayExpr)
        expect(result.elements).toHaveLength(2)
    })

    test('cast_prefix工厂按类型包裹子表达式',()=>{
        const data=matchOf('cast_prefix',[token('('),numberType,token(')'),ident('x')])
        const result=entry(data)
        if(!(result instanceof CastPrefixExpr))throw new Error('cast_prefix工厂未构建出CastPrefixExpr')
        expect(result.cast_type).toBeInstanceOf(NumberType)
        expect(result.expr).toBeInstanceOf(IdentifierExpr)
    })

    test('lambda工厂构建参数映射与返回类型',()=>{
        const genericData=matchOf('generic_data',[token('T')],[])
        const genericList=matchOf('generic_list',[genericData])
        const genericSeq=matchOf('generic',[token('<'),genericList,token('>')],[['generic_list',genericList]])
        const paramIden=matchOf('param_iden',[token('a'),token(':'),numberType],[['type',numberType]])
        const paramSeq=matchOf('param',[paramIden],[['param_iden',paramIden]])
        const retType=matchOf('number_type',[token('number')])
        const data=matchOf('lambda',[genericSeq,token('('),paramSeq,token(')'),token('=>'),retType,matchOf('break_stmt',[token('break')])],
            [['generic',genericSeq],['param',paramSeq]])
        const result=entry(data) as LambdaExpr
        expect(result).toBeInstanceOf(LambdaExpr)
        expect(result.params.get('a')).toBeInstanceOf(NumberType)
    })
})
