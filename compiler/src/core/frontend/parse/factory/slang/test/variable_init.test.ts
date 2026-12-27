import {describe, expect, test, vi} from 'vitest'
import {Variable} from '../../../../ast/slang/block'
import {VarDeclStmt} from '../../../../ast/slang/stmt'
import {IdentifierExpr, NullLiteralExpr} from '../../../../ast/slang/expr'
import {AutoType, NumberType} from '../../../../ast/type'
import {aliasOf, buildDirect, ident, modifierMatch, nodeOf, numberType, tokNode, token} from './helper'

function captureConsole() {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    return () => {
        const calls = spy.mock.calls.map(call => String(call[0]))
        spy.mockRestore()
        return calls
    }
}

describe('slang 变量工厂初值捕获', () => {
    test('variable工厂从可选value提取初值表达式', () => {
        const data = nodeOf('variable', [
            modifierMatch(['private']),
            tokNode('name', token('x')),
            aliasOf(numberType(), 'type'),
            nodeOf('value', [aliasOf(ident('init_val'), 'expr')])
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(Variable)
        expect((result as Variable).value).toBeInstanceOf(IdentifierExpr)
        expect(((result as Variable).value as IdentifierExpr).name).toBe('init_val')
    })

    test('var_decl语句工厂同样提取初值表达式', () => {
        const data = nodeOf('var_decl', [
            tokNode('name', token('x')),
            aliasOf(numberType(), 'type'),
            nodeOf('value', [aliasOf(ident('init_val'), 'init')])
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(VarDeclStmt)
        expect((result as VarDeclStmt).value).toBeInstanceOf(IdentifierExpr)
    })

    test('variable无初值时回退null字面量', () => {
        const data = nodeOf('variable', [
            modifierMatch(['private']),
            tokNode('name', token('x')),
            aliasOf(numberType(), 'type')
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(Variable)
        expect((result as Variable).value).toBeInstanceOf(NullLiteralExpr)
        expect((result as Variable).type).toBeInstanceOf(NumberType)
    })

    test('var_decl使用auto且无初值时报错', () => {
        const restore = captureConsole()
        const data = nodeOf('var_decl', [
            tokNode('name', token('x')),
            aliasOf(nodeOf('auto_type', []), 'type')
        ])
        const result = buildDirect(data)
        const logs = restore()
        expect(result).toBeInstanceOf(VarDeclStmt)
        expect((result as VarDeclStmt).type).toBeInstanceOf(AutoType)
        expect(logs.some(line => line.includes('无法占卜'))).toBe(true)
    })
})
