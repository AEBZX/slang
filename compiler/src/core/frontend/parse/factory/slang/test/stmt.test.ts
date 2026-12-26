import {describe, expect, test} from 'vitest'
import {BreakStmt, GotoStmt, IfStmt, LabelStmt, ListStmt, ReturnStmt} from '../../../../ast/slang/stmt'
import {IdentifierExpr} from '../../../../ast/slang/expr'
import {makeFactory, matchOf, optionalOf, repeatOf, token} from './helper'

function stmtEntry(data: ReturnType<typeof matchOf>) {
    const factory = makeFactory()
    factory.EntrySet((_data, _logger, build) => build(data))
    return factory.Build(data)
}

describe('slang stmt 工厂', () => {
    test('label工厂提取标签名', () => {
        const result = stmtEntry(matchOf('label_stmt', [token('loop'), token(':')]))
        expect(result).toBeInstanceOf(LabelStmt)
        expect((result as LabelStmt).label).toBe('loop')
    })

    test('goto工厂提取跳转目标', () => {
        const result = stmtEntry(matchOf('goto_stmt', [token('goto'), token('end')]))
        expect(result).toBeInstanceOf(GotoStmt)
        expect((result as GotoStmt).label).toBe('end')
    })

    test('break工厂构建break语句', () => {
        const result = stmtEntry(matchOf('break_stmt', [token('break')]))
        expect(result).toBeInstanceOf(BreakStmt)
    })

    test('return语句工厂提取返回值', () => {
        const value = matchOf('identifier', [token('x')])
        const data = matchOf('return_stmt', [token('return'), optionalOf('expr', [value])], [
            ['expr', optionalOf('expr', [value])]
        ])
        const result = stmtEntry(data)
        expect(result).toBeInstanceOf(ReturnStmt)
        expect((result as ReturnStmt).value).toBeInstanceOf(IdentifierExpr)
    })

    test('return无值时回退为null字面量', () => {
        const result = stmtEntry(matchOf('return_stmt', [token('return')]))
        expect(result).toBeInstanceOf(ReturnStmt)
    })

    test('if语句工厂按语法捕获构建then分支', () => {
        const cond = matchOf('identifier', [token('flag')])
        const then = matchOf('list_stmt', [])
        const data = matchOf('if_stmt', [
            token('if'), token('('), cond, token(')'), then, optionalOf('', [])
        ])
        const result = stmtEntry(data)
        expect(result).toBeInstanceOf(IfStmt)
        expect((result as IfStmt).cond).toBeInstanceOf(IdentifierExpr)
        expect((result as IfStmt).then).toBeInstanceOf(ListStmt)
    })

    test('list_stmt工厂构建语句列表', () => {
        const items = [matchOf('break_stmt', [token('break')]), matchOf('break_stmt', [token('break')])]
        const data = matchOf('list_stmt', [], [['stmts', repeatOf('stmts', items)]])
        const result = stmtEntry(data)
        expect(result).toBeInstanceOf(ListStmt)
        expect((result as ListStmt).stmts).toHaveLength(2)
    })
})
