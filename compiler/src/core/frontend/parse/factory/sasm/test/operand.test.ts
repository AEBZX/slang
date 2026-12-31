import {describe, expect, test} from 'vitest'
import {
    AddrOfOperand,
    AllocOperand,
    BinaryOperand,
    BitNotOperand,
    BooleanLiteralOperand,
    CallOperand,
    DerefOfOperand,
    IdentifierOperand,
    IndexOperand,
    IntGetOperand,
    MemberOperand,
    MinusOperand,
    NotOperand,
    NullLiteralOperand,
    NumberLiteralOperand,
    OutOperand,
    PlusOperand,
    PopOperand,
    PostDecOperand,
    PostIncOperand,
    PreDecOperand,
    PreIncOperand,
    StringLiteralOperand,
    TypeCastOperand
} from '../../../../ast/sasm/operand'
import {NumberType} from '../../../../ast/type'
import {TokenType} from '../../../../lex/tokenizer/model'
import {aliasOf, buildDirect, ident, noOperationNode, nodeOf, numberType, repeatOf, token, tokNode} from './helper'

const NUM = TokenType.NUMBER
const SYM = TokenType.SYMBOL
const STR = TokenType.STRING

describe('sasm operand 工厂', () => {
    test('五种字面量构建对应LiteralOperand', () => {
        expect(buildDirect(tokNode('number', token('42', NUM)))).toBeInstanceOf(NumberLiteralOperand)
        expect((buildDirect(tokNode('number', token('42', NUM))) as NumberLiteralOperand).data).toBe('42')
        expect(buildDirect(tokNode('string', token('"hi"', STR)))).toBeInstanceOf(StringLiteralOperand)
        expect((buildDirect(tokNode('string', token('"hi"', STR))) as StringLiteralOperand).data).toBe('hi')
        expect(buildDirect(tokNode('boolean', token('true')))).toBeInstanceOf(BooleanLiteralOperand)
        expect(buildDirect(tokNode('null', token('null')))).toBeInstanceOf(NullLiteralOperand)
        expect((buildDirect(ident('x')) as IdentifierOperand).data).toBe('x')
    })

    test('一元命令操作数包裹字面量', () => {
        const wrap = (name: string) => nodeOf(name, [aliasOf(tokNode('number', token('1', NUM)), 'operand')])
        expect(buildDirect(wrap('address'))).toBeInstanceOf(AddrOfOperand)
        expect(buildDirect(wrap('deref'))).toBeInstanceOf(DerefOfOperand)
        expect(buildDirect(wrap('plus'))).toBeInstanceOf(PlusOperand)
        expect(buildDirect(wrap('minus'))).toBeInstanceOf(MinusOperand)
        expect(buildDirect(wrap('not'))).toBeInstanceOf(NotOperand)
        expect(buildDirect(wrap('bit_not'))).toBeInstanceOf(BitNotOperand)
        expect(buildDirect(wrap('post_inc'))).toBeInstanceOf(PostIncOperand)
        expect(buildDirect(wrap('post_dec'))).toBeInstanceOf(PostDecOperand)
        expect(buildDirect(wrap('pre_inc'))).toBeInstanceOf(PreIncOperand)
        expect(buildDirect(wrap('pre_dec'))).toBeInstanceOf(PreDecOperand)
    })

    test('pop_out_int_get为无操作数命令操作数', () => {
        expect(buildDirect(nodeOf('pop', []))).toBeInstanceOf(PopOperand)
        expect(buildDirect(nodeOf('out', []))).toBeInstanceOf(OutOperand)
        expect(buildDirect(nodeOf('int_get', []))).toBeInstanceOf(IntGetOperand)
    })

    test('alloc工厂捕获size', () => {
        const result = buildDirect(nodeOf('alloc', [aliasOf(tokNode('number', token('4', NUM)), 'size')])) as AllocOperand
        expect(result).toBeInstanceOf(AllocOperand)
        expect(result.size.data).toBe('4')
    })

    test('cast工厂包裹类型与操作数', () => {
        const result = buildDirect(nodeOf('cast', [
            aliasOf(numberType(), 'type'),
            aliasOf(tokNode('number', token('1', NUM)), 'operand')
        ])) as TypeCastOperand
        expect(result).toBeInstanceOf(TypeCastOperand)
        expect(result.cast_type).toBeInstanceOf(NumberType)
        expect(result.value).toBeInstanceOf(NumberLiteralOperand)
    })

    test('index工厂包裹操作数与下标', () => {
        const result = buildDirect(nodeOf('index', [
            aliasOf(tokNode('number', token('1', NUM)), 'operand'),
            aliasOf(tokNode('number', token('2', NUM)), 'index')
        ])) as IndexOperand
        expect(result).toBeInstanceOf(IndexOperand)
        expect((result.index as NumberLiteralOperand).data).toBe('2')
    })

    test('binary工厂构建左右操作数与操作符', () => {
        const result = buildDirect(nodeOf('binary', [
            aliasOf(tokNode('number', token('1', NUM)), 'left'),
            tokNode('op', token('+', SYM)),
            aliasOf(tokNode('number', token('2', NUM)), 'right')
        ])) as BinaryOperand
        expect(result).toBeInstanceOf(BinaryOperand)
        expect(result.op).toBe('+')
        expect((result.left as NumberLiteralOperand).data).toBe('1')
        expect((result.right as NumberLiteralOperand).data).toBe('2')
    })

    test('call工厂收集泛型与实参', () => {
        const generic = nodeOf('generic', [repeatOf('generic_list', [aliasOf(numberType(), 'type')])])
        const param = nodeOf('param', [repeatOf('param_list', [aliasOf(ident('x'), 'param_item')])])
        const result = buildDirect(nodeOf('call', [
            aliasOf(ident('f'), 'operand'),
            aliasOf(generic, 'generic'),
            aliasOf(param, 'param')
        ])) as CallOperand
        expect(result).toBeInstanceOf(CallOperand)
        expect(result.generic).toHaveLength(1)
        expect(result.generic[0]).toBeInstanceOf(NumberType)
        expect(result.args).toHaveLength(1)
        expect(result.args[0]).toBeInstanceOf(IdentifierOperand)
    })

    test('一元命令操作数的operation标记由no_operation节点决定', () => {
        const address = (marker: boolean) => buildDirect(nodeOf('address', [
            ...(marker ? [noOperationNode()] : []),
            aliasOf(tokNode('number', token('1', NUM)), 'operand')
        ])) as AddrOfOperand
        expect(address(false).operation).toBe(true)
        expect(address(true).operation).toBe(false)
        expect((address(true).value as NumberLiteralOperand).data).toBe('1')
    })

    test('member工厂捕获值与成员名', () => {
        const result = buildDirect(nodeOf('member', [
            aliasOf(ident('x'), 'operand'),
            tokNode('name', token('field'))
        ])) as MemberOperand
        expect(result).toBeInstanceOf(MemberOperand)
        expect(result.value).toBeInstanceOf(IdentifierOperand)
        expect(result.name).toBe('field')
    })
})