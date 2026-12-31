import {describe, expect, test} from 'vitest'
import {
    ForStmt,
    IfStmt,
    ListStmt,
    LockStmt,
    SwitchStmt,
    TryStmt,
    VarDeclStmt,
    WhileStmt
} from '../../../../ast/slang/stmt'
import {IdentifierExpr} from '../../../../ast/slang/expr'
import {NumberType} from '../../../../ast/type'
import {aliasOf, bodyList, buildDirect, ident, nodeOf, numberType, repeatOf, token, tokNode} from './helper'

const switchCase = () => nodeOf('switch_case', [aliasOf(ident('b'), 'value'), aliasOf(bodyList(), 'stmt')])

describe('slang 控制流语句工厂与文法对齐', () => {
    test('if语句工厂从else可选结果提取否则分支', () => {
        const data = nodeOf('if', [
            aliasOf(ident('a'), 'cond'),
            aliasOf(bodyList(), 'then'),
            nodeOf('else', [aliasOf(bodyList(), 'else')])
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(IfStmt)
        const node = result as IfStmt
        expect(node.cond).toBeInstanceOf(IdentifierExpr)
        expect((node.cond as IdentifierExpr).name).toBe('a')
        expect(node.then).toBeInstanceOf(ListStmt)
        expect(node.otherwise).toBeInstanceOf(ListStmt)
    })

    test('switch语句工厂收集case与default分支', () => {
        const data = nodeOf('switch', [
            aliasOf(ident('a'), 'expr'),
            repeatOf('case', [switchCase()]),
            nodeOf('default', [aliasOf(bodyList(), 'default')])
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(SwitchStmt)
        const node = result as SwitchStmt
        expect(node.cond).toBeInstanceOf(IdentifierExpr)
        expect(node.case_).toHaveLength(1)
        expect(node.default_).toBeInstanceOf(ListStmt)
    })

    test('while语句工厂提取条件与循环体', () => {
        const data = nodeOf('while', [aliasOf(ident('c'), 'cond'), aliasOf(bodyList(), 'stmt')])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(WhileStmt)
        const node = result as WhileStmt
        expect(node.cond).toBeInstanceOf(IdentifierExpr)
        expect((node.cond as IdentifierExpr).name).toBe('c')
        expect(node.body).toBeInstanceOf(ListStmt)
    })

    test('do_while语句工厂按体在前条件在后脱糖', () => {
        const data = nodeOf('do_while', [aliasOf(bodyList(), 'stmt'), aliasOf(ident('c'), 'cond')])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(ListStmt)
        const stmts = (result as ListStmt).stmts
        expect(stmts[0]).toBeInstanceOf(ListStmt)
        expect(stmts[1]).toBeInstanceOf(WhileStmt)
        expect(((stmts[1] as WhileStmt).cond as IdentifierExpr).name).toBe('c')
    })

    test('foreach语句工厂脱糖为for与it临时变量', () => {
        const data = nodeOf('foreach', [
            tokNode('name', token('x')),
            aliasOf(ident('y'), 'expr'),
            aliasOf(bodyList(), 'stmt')
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(ForStmt)
        const node = result as ForStmt
        expect(node.init).toBeInstanceOf(VarDeclStmt)
        expect((node.init as VarDeclStmt).name).toBe(';it')
        const list = node.body as ListStmt
        expect(list.stmts[0]).toBeInstanceOf(VarDeclStmt)
        expect((list.stmts[0] as VarDeclStmt).name).toBe('x')
    })

    test('list工厂经stmt捕获单条语句', () => {
        const data = nodeOf('list', [aliasOf(nodeOf('expr_stmt', [aliasOf(ident('a'), 'expr')]), 'stmt')])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(ListStmt)
        expect((result as ListStmt).stmts).toHaveLength(1)
    })



    test('try语句工厂带catch与finally构建完整节点', () => {
        //catch/finally 为强制段,token与子节点直接挂在 try 节点上(无可选包装)
        const data = nodeOf('try', [
            aliasOf(bodyList(), 'try'),
            tokNode('name', token('e')),
            aliasOf(numberType(), 'type'),
            aliasOf(bodyList(), 'catch'),
            aliasOf(bodyList(), 'finally')
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(TryStmt)
        const node = result as TryStmt
        expect(node.catch_name).toBe('e')
        expect(node.catch_type).toBeInstanceOf(NumberType)
        expect(node.catch_body).toBeInstanceOf(ListStmt)
        expect(node.finally_body).toBeInstanceOf(ListStmt)
    })

    test('lock语句工厂构建锁节点', () => {
        const data = nodeOf('lock', [aliasOf(ident('m'), 'expr'), aliasOf(bodyList(), 'stmt')])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(LockStmt)
        expect((result as LockStmt).expr).toBeInstanceOf(IdentifierExpr)
        expect((result as LockStmt).body).toBeInstanceOf(ListStmt)
    })
})
