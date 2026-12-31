import {describe, expect, test, vi} from 'vitest'
import {
    AssignCommand,
    AwaitCommand,
    DeclCommand,
    DeleteCommand,
    InCommand,
    IntCommand,
    IntSetCommand,
    JmpCommand,
    JzCommand,
    LockCommand,
    OperandCommand,
    PushCommand,
    RetCommand,
    UnlockCommand
} from '../../../../ast/sasm/command'
import {IdentifierOperand, NullLiteralOperand, NumberLiteralOperand} from '../../../../ast/sasm/operand'
import {AutoType, NumberType} from '../../../../ast/type'
import {TokenType} from '../../../../lex/tokenizer/model'
import {aliasOf, buildDirect, ident, noOperationNode, nodeOf, numberType, numOperand, token, tokNode} from './helper'

const NUM = TokenType.NUMBER

function captureConsole() {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    return () => {
        const calls = spy.mock.calls.map(call => String(call[0]))
        spy.mockRestore()
        return calls
    }
}

describe('sasm command 工厂', () => {
    test('decl工厂捕获类型名字与操作数', () => {
        const data = nodeOf('decl', [
            aliasOf(numberType(), 'type'),
            tokNode('name', token('a')),
            aliasOf(tokNode('number', token('42', NUM)), 'operand')
        ])
        const result = buildDirect(data) as DeclCommand
        expect(result).toBeInstanceOf(DeclCommand)
        expect(result.name).toBe('a')
        expect(result.type).toBeInstanceOf(NumberType)
        expect(result.operand).toBeInstanceOf(NumberLiteralOperand)
        expect((result.operand as NumberLiteralOperand).data).toBe('42')
    })

    test('decl工厂无操作数时回退null操作数', () => {
        const data = nodeOf('decl', [
            aliasOf(numberType(), 'type'),
            tokNode('name', token('a'))
        ])
        const result = buildDirect(data) as DeclCommand
        expect(result.operand).toBeInstanceOf(NullLiteralOperand)
    })

    test('decl工厂auto类型无操作数时报错', () => {
        const restore = captureConsole()
        const data = nodeOf('decl', [
            aliasOf(nodeOf('auto_type', []), 'type'),
            tokNode('name', token('a'))
        ])
        const result = buildDirect(data) as DeclCommand
        const logs = restore()
        expect(result.type).toBeInstanceOf(AutoType)
        expect(logs.some(line => line.includes('无法占卜'))).toBe(true)
    })

    test('assign工厂构建左右操作数', () => {
        const data = nodeOf('assign', [
            aliasOf(ident('x'), 'left'),
            aliasOf(ident('y'), 'right')
        ])
        const result = buildDirect(data) as AssignCommand
        expect(result).toBeInstanceOf(AssignCommand)
        expect(result.left).toBeInstanceOf(IdentifierOperand)
        expect(result.right).toBeInstanceOf(IdentifierOperand)
        expect(result.operation).toBe(true)
    })

    test('decl与assign的operation标记由no_operation节点决定', () => {
        const decl = (marker: boolean) => {
            const data = nodeOf('decl', [
                ...(marker ? [noOperationNode()] : []),
                aliasOf(numberType(), 'type'),
                tokNode('name', token('a')),
                aliasOf(tokNode('number', token('1', NUM)), 'operand')
            ])
            return buildDirect(data) as DeclCommand
        }
        expect(decl(false).operation).toBe(true)
        expect(decl(true).operation).toBe(false)
        expect(decl(true).operand).toBeInstanceOf(NumberLiteralOperand)

        const assign = (marker: boolean) => buildDirect(nodeOf('assign', [
            ...(marker ? [noOperationNode()] : []),
            aliasOf(ident('x'), 'left'),
            aliasOf(ident('y'), 'right')
        ])) as AssignCommand
        expect(assign(false).operation).toBe(true)
        expect(assign(true).operation).toBe(false)
    })

    test('operand_command工厂包裹单个操作数', () => {
        const data = nodeOf('operand_command', [aliasOf(ident('x'), 'operand')])
        expect(buildDirect(data)).toBeInstanceOf(OperandCommand)
    })

    test('ret_push_lock_int工厂捕获字面量操作数', () => {
        expect(buildDirect(nodeOf('ret', [numOperand()]))).toBeInstanceOf(RetCommand)
        expect(buildDirect(nodeOf('push', [numOperand()]))).toBeInstanceOf(PushCommand)
        expect(buildDirect(nodeOf('lock', [numOperand()]))).toBeInstanceOf(LockCommand)
        expect(buildDirect(nodeOf('int', [numOperand()]))).toBeInstanceOf(IntCommand)
    })

    test('unlock工厂无需操作数', () => {
        expect(buildDirect(nodeOf('unlock', []))).toBeInstanceOf(UnlockCommand)
    })

    test('int_set工厂捕获catch标签', () => {
        const result = buildDirect(nodeOf('int_set', [tokNode('catch', token('handler'))])) as IntSetCommand
        expect(result).toBeInstanceOf(IntSetCommand)
        expect(result.catch_).toBe('handler')
    })

    test('jmp工厂捕获跳转标签', () => {
        const result = buildDirect(nodeOf('jmp', [tokNode('label', token('loop'))])) as JmpCommand
        expect(result.label).toBe('loop')
    })

    test('jz工厂捕获条件与真假出口', () => {
        const result = buildDirect(nodeOf('jz', [
            aliasOf(tokNode('number', token('1', NUM)), 'cond'),
            tokNode('true', token('t')),
            tokNode('false', token('f'))
        ])) as JzCommand
        expect(result.cond).toBeInstanceOf(NumberLiteralOperand)
        expect(result.true_goto).toBe('t')
        expect(result.false_goto).toBe('f')
    })

    test('await工厂捕获body标识', () => {
        const result = buildDirect(nodeOf('await', [tokNode('body', token('x'))])) as AwaitCommand
        expect(result.body).toBe('x')
    })

    test('delete工厂捕获操作数与大小', () => {
        const result = buildDirect(nodeOf('delete', [
            numOperand(),
            aliasOf(tokNode('number', token('4', NUM)), 'size')
        ])) as DeleteCommand
        expect(result.operand).toBeInstanceOf(NumberLiteralOperand)
        expect((result.size as NumberLiteralOperand).data).toBe('4')
    })

    test('in工厂捕获操作数', () => {
        const result = buildDirect(nodeOf('in', [numOperand()])) as InCommand
        expect(result).toBeInstanceOf(InCommand)
        expect(result.operand).toBeInstanceOf(NumberLiteralOperand)
    })
})