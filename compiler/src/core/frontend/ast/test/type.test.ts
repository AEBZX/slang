import {describe, expect, test} from 'vitest'
import {Modifier} from '../decl'
import {ClassType, NumberType, RefType} from '../type'
import {Variable} from '../slang/block'
import {NullLiteralExpr} from '../slang/expr'

describe('ast type 节点', () => {
    test('RefType保存元素类型且real标记默认为false', () => {
        const location = {file: 'test.sl', line: [1], text: 'test'}
        const element = new NumberType(location)
        const ref = new RefType(location, element)
        expect(ref).toBeInstanceOf(RefType)
        expect(ref.element).toBe(element)
        expect(ref.real).toBe(false)
        const real_ref = new RefType(location, element, true)
        expect(real_ref.real).toBe(true)
    })

    test('ClassType保存字段列表且this_标记默认为false', () => {
        const location = {file: 'test.sl', line: [1], text: 'test'}
        const variable = new Variable(location, 'x', new Modifier(location, null, null), new NumberType(location), new NullLiteralExpr(location))
        const generic = new Map()
        const type = new ClassType(location, 'Box', generic, [variable])
        expect(type).toBeInstanceOf(ClassType)
        expect(type.name).toBe('Box')
        expect(type.generic).toBe(generic)
        expect(type.fields).toEqual([variable])
        expect(type.this_).toBe(false)
        const this_type = new ClassType(location, 'Box', generic, [variable], true)
        expect(this_type.this_).toBe(true)
    })
})
