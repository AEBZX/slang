import {describe, expect, test} from 'vitest'
import {GlobalBuildSemaFactory} from '../build'
import {makeSema} from '../utils/test/helper'
import {classOf, enumOf, functionOf, interfaceOf, modifierOf, operationOf, variableOf} from './helper'

describe('global_build 全局符号表构建', () => {
    test('GlobalBuildSemaFactory挂载global_build并返回同一实例', () => {
        const sema = makeSema()
        expect(GlobalBuildSemaFactory(sema)).toBe(sema)
        const fn = functionOf('run')
        expect(sema.global_build(fn, sema)).toBe(fn)
        expect(sema.scope.lookup('run')).toBe(fn)
    })

    test('public static变量与public枚举按名登记，不满足修饰符的不登记', () => {
        const sema = GlobalBuildSemaFactory(makeSema())
        const variable = variableOf('limit', modifierOf(true, true))
        const instance = variableOf('instance', modifierOf(true, null))
        const hidden = variableOf('hidden', modifierOf(false, true))
        const color = enumOf('Color', modifierOf(true, null))
        const privateEnum = enumOf('Hidden', modifierOf(false, true))
        for (const node of [variable, instance, hidden, color, privateEnum])
            expect(sema.global_build(node, sema)).toBe(node)
        expect(sema.scope.lookup('limit')).toBe(variable)
        expect(sema.scope.lookup('instance')).toBeNull()
        expect(sema.scope.lookup('hidden')).toBeNull()
        expect(sema.scope.lookup('Color')).toBe(color)
        expect(sema.scope.lookup('Hidden')).toBeNull()
    })

    test('类与接口及其成员按限定名登记并还原路径与in_class状态', () => {
        const sema = GlobalBuildSemaFactory(makeSema())
        const method = functionOf('run')
        const count = variableOf('count')
        const widget = classOf('Widget', [method, count])
        expect(sema.global_build(widget, sema)).toBe(widget)
        expect(sema.scope.lookup('Widget')).toBe(widget)
        expect(sema.scope.lookup('Widget.run')).toBe(method)
        expect(sema.scope.lookup('Widget.count')).toBe(count)
        expect(sema.scope.path).toEqual([])
        expect(sema.scope.state.get('in_class')).toBe(false)
        sema.scope.state.set('in_class', true)
        const show = functionOf('show')
        const view = interfaceOf('View', [show])
        expect(sema.global_build(view, sema)).toBe(view)
        expect(sema.scope.lookup('View')).toBe(view)
        expect(sema.scope.lookup('View.show')).toBe(show)
        expect(sema.scope.path).toEqual([])
        expect(sema.scope.state.get('in_class')).toBe(true)
    })

    test('非目标节点原样返回且不写入符号表', () => {
        const sema = GlobalBuildSemaFactory(makeSema())
        const operation = operationOf('plus')
        expect(sema.global_build(operation, sema)).toBe(operation)
        expect(sema.scope.lookup('plus')).toBeNull()
        expect(sema.scope.path).toEqual([])
    })
})
