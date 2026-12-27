import {describe, expect, test} from 'vitest'
import {BreakStmt, GotoStmt, IfStmt, LabelStmt, ListStmt} from '../../../../ast/slang/stmt'
import {IdentifierExpr} from '../../../../ast/slang/expr'
import {aliasOf, bodyList, buildDirect, ident, nodeOf, tokNode, token} from './helper'

describe('slang stmt 工厂', () => {
    test('label工厂提取标签名', () => {
        const result = buildDirect(nodeOf('label', [tokNode('name', token('loop'))]))
        expect(result).toBeInstanceOf(LabelStmt)
        expect((result as LabelStmt).label).toBe('loop')
    })

    test('goto工厂提取跳转目标', () => {
        const result = buildDirect(nodeOf('goto', [tokNode('name', token('end'))]))
        expect(result).toBeInstanceOf(GotoStmt)
        expect((result as GotoStmt).label).toBe('end')
    })

    test('break工厂构建break语句', () => {
        expect(buildDirect(nodeOf('break', []))).toBeInstanceOf(BreakStmt)
    })

    test('if语句工厂按cond与then捕获构建分支', () => {
        const data = nodeOf('if', [
            aliasOf(ident('flag'), 'cond'),
            aliasOf(bodyList(), 'then'),
            nodeOf('else', [])
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(IfStmt)
        expect((result as IfStmt).cond).toBeInstanceOf(IdentifierExpr)
        expect((result as IfStmt).then).toBeInstanceOf(ListStmt)
        expect((result as IfStmt).otherwise).toBeInstanceOf(ListStmt)
    })

    test('list工厂把捕获的语句包进语句列表', () => {
        const data = nodeOf('list', [aliasOf(nodeOf('break', []), 'stmt')])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(ListStmt)
        expect((result as ListStmt).stmts).toHaveLength(1)
        expect((result as ListStmt).stmts[0]).toBeInstanceOf(BreakStmt)
    })
})
