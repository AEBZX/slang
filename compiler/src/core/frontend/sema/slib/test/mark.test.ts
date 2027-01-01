import {describe, expect, test} from 'vitest'
import {SlibMarkSemaFactory} from '../mark'
import {makeSema} from '../../utils/test/helper'
import {
    castOf,
    classOf,
    enumOf,
    functionOf,
    interfaceOf,
    modifierOf,
    moduleOf,
    operationOf,
    slangFileOf,
    usingOf,
    variableOf
} from '../../test/helper'

describe('slib_mark 标记slib声明', () => {
    test('递归标记文件下模块、类、接口及其成员', () => {
        const variable = variableOf('value', modifierOf(null, null))
        const method = functionOf('get', modifierOf(null, null))
        const operation = operationOf('plus')
        const cast = castOf('toInt')
        const box = classOf('Box', [variable, method, operation, cast], modifierOf(null, null))
        const color = enumOf('Color', modifierOf(null, null))
        const reader = interfaceOf('Reader', [method], modifierOf(null, null))
        const alias = usingOf('Alias')
        const nested = moduleOf('nested', [box, color])
        const root = moduleOf('root', [nested, reader, alias])
        const file = slangFileOf([root])
        const sema = SlibMarkSemaFactory(makeSema())
        const result = sema.slib_mark([file])
        expect(result).toHaveLength(1)
        expect(result[0]).toBe(file)
        expect(root.lib_ref).toBe(true)
        expect(nested.lib_ref).toBe(true)
        expect(box.lib_ref).toBe(true)
        expect(variable.lib_ref).toBe(true)
        expect(method.lib_ref).toBe(true)
        expect(operation.lib_ref).toBe(true)
        expect(cast.lib_ref).toBe(true)
        expect(color.lib_ref).toBe(true)
        expect(reader.lib_ref).toBe(true)
        expect(alias.lib_ref).toBe(true)
    })

    test('已标记节点再次标记后保持true且返回新的结果数组', () => {
        const module = moduleOf('root', [classOf('Box')])
        const file = slangFileOf([module])
        const sema = SlibMarkSemaFactory(makeSema())
        const first = sema.slib_mark([file])
        const second = sema.slib_mark(first)
        expect(second).not.toBe(first)
        expect(second[0]).toBe(file)
        expect(module.lib_ref).toBe(true)
        expect(module.children[0].lib_ref).toBe(true)
    })

    test('空列表返回空数组', () => {
        const sema = SlibMarkSemaFactory(makeSema())
        expect(sema.slib_mark([])).toEqual([])
    })
})
