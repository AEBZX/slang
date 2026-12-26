import {describe, expect, test} from 'vitest'
import {Variable} from '../../../../ast/slang/block'
import {VarDeclStmt} from '../../../../ast/slang/stmt'
import {IdentifierExpr, NullLiteralExpr} from '../../../../ast/slang/expr'
import {NumberType} from '../../../../ast/slang/type'
import {buildDirect, matchOf, modifierMatch, token} from './helper'

const numberType = matchOf('number_type', [token('number')])
const valueOpt = () => {
    const eqSeq = matchOf('value', [token('=')])
    const initExpr = matchOf('identifier', [token('init_val')])
    return matchOf('value', [eqSeq, initExpr], [['value', eqSeq]])
}

describe('slang 变量工厂初值捕获', () => {
    test('variable工厂从可选value提取初值表达式', () => {
        const opt = valueOpt()
        const data = matchOf('variable',
            [modifierMatch(['private']), token('x'), token(':'), numberType, opt],
            [['value', opt]])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(Variable)
        expect((result as Variable).value).toBeInstanceOf(IdentifierExpr)
        expect(((result as Variable).value as IdentifierExpr).name).toBe('init_val')
    })

    test('var_decl语句工厂同样提取初值表达式', () => {
        const opt = valueOpt()
        const data = matchOf('var_decl',
            [token('var'), token('x'), token(':'), numberType, opt],
            [['value', opt]])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(VarDeclStmt)
        expect((result as VarDeclStmt).value).toBeInstanceOf(IdentifierExpr)
    })

    test('variable无初值时回退null字面量', () => {
        const data = matchOf('variable',
            [modifierMatch(['private']), token('x'), token(':'), numberType])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(Variable)
        expect((result as Variable).value).toBeInstanceOf(NullLiteralExpr)
        expect((result as Variable).type).toBeInstanceOf(NumberType)
    })
})
