import {describe, expect, test} from 'vitest'
import {ForStmt, IfStmt, ListStmt, SwitchStmt, VarDeclStmt, WhileStmt} from '../../../../ast/slang/stmt'
import {IdentifierExpr} from '../../../../ast/slang/expr'
import {buildDirect, matchOf, token} from './helper'

const ident = (name: string) => matchOf('identifier', [token(name)])
const body = () => matchOf('list_stmt', [token('{'), token('}')], [])

describe('slang 控制流语句工厂与文法对齐', () => {
    test('if语句工厂从else可选结果提取否则分支', () => {
        const thenBody = body()
        const elseBody = body()
        const elseOpt = matchOf('else', [token('else'), elseBody])
        const data = matchOf('if_stmt',
            [token('if'), token('('), ident('a'), token(')'), thenBody, elseOpt],
            [['else', elseOpt]])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(IfStmt)
        const node = result as IfStmt
        expect(node.cond).toBeInstanceOf(IdentifierExpr)
        expect((node.cond as IdentifierExpr).name).toBe('a')
        expect(node.then).toBeInstanceOf(ListStmt)
        expect(node.otherwise).toBeInstanceOf(ListStmt)
    })

    test('switch语句工厂按文法索引提取条件', () => {
        const caseItem = matchOf('switch_case_stmt', [token('case'), ident('b'), token('=>'), body()])
        const cases = matchOf('case', [caseItem])
        const defOpt = matchOf('default', [token('default'), token('=>'), body()])
        const data = matchOf('switch_stmt',
            [token('switch'), token('('), ident('a'), token(')'), cases, defOpt],
            [['case', cases], ['default', defOpt]])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(SwitchStmt)
        const node = result as SwitchStmt
        expect(node.cond).toBeInstanceOf(IdentifierExpr)
        expect(node.case_).toHaveLength(1)
        expect(node.default_).toBeInstanceOf(ListStmt)
    })

    test('while语句工厂按文法索引提取条件与循环体', () => {
        const data = matchOf('while_stmt',
            [token('while'), token('('), ident('c'), token(')'), body()])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(WhileStmt)
        const node = result as WhileStmt
        expect(node.cond).toBeInstanceOf(IdentifierExpr)
        expect((node.cond as IdentifierExpr).name).toBe('c')
        expect(node.body).toBeInstanceOf(ListStmt)
    })

    test('do_while语句工厂按体在前条件在后脱糖', () => {
        const loopBody = body()
        const data = matchOf('do_while_stmt',
            [token('do'), loopBody, token('while'), token('('), ident('c'), token(')'), token(';')])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(ListStmt)
        const stmts = (result as ListStmt).stmts
        expect(stmts[0]).toBeInstanceOf(ListStmt)
        expect(stmts[1]).toBeInstanceOf(WhileStmt)
        expect(((stmts[1] as WhileStmt).cond as IdentifierExpr).name).toBe('c')
    })

    test('foreach语句工厂按文法索引脱糖', () => {
        const data = matchOf('foreach_stmt',
            [token('foreach'), token('('), token('x'), token(':'), ident('y'), token(')'), body()])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(ForStmt)
        const node = result as ForStmt
        expect(node.init).toBeInstanceOf(VarDeclStmt)
        expect((node.init as VarDeclStmt).name).toBe(';Foreach变量')
        const list = node.body as ListStmt
        expect(list.stmts[0]).toBeInstanceOf(VarDeclStmt)
        expect((list.stmts[0] as VarDeclStmt).name).toBe('x')
    })

    test('list_stmt工厂经stmts重复捕获语句列表', () => {
        const stmts = matchOf('stmts', [
            matchOf('expr_stmt', [ident('a')]),
            matchOf('expr_stmt', [ident('b')]),
        ])
        const data = matchOf('list_stmt', [token('{'), stmts, token('}')], [['stmts', stmts]])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(ListStmt)
        expect((result as ListStmt).stmts).toHaveLength(2)
    })
    test('try语句工厂对裸try直接返回try体', () => {
        const tryBody = body()
        const data = matchOf('try_stmt', [token('try'), tryBody])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(ListStmt)
    })
})
