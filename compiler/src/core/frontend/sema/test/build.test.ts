import {describe, expect, test} from 'vitest'
import {GlobalBuildSemaFactory} from '../build'
import {ASTNode} from '../../ast/decl'
import {Function, Module} from '../../ast/slang/block'
import {classOf, enumOf, functionOf, interfaceOf, modifierOf, moduleOf, operationOf, castOf, slangFileOf, usingOf, variableOf} from './helper'
import {TEST_LOCATION, makeSema} from '../utils/test/helper'
import {cast_name, function_name, operation_name} from '../utils/identifier'

describe('global_build 全局符号表构建', () => {
    test('GlobalBuildSemaFactory挂载global_build并返回同一实例，同名函数按重载序号登记', () => {
        const sema = GlobalBuildSemaFactory(makeSema())
        expect(sema.global_build).toBeDefined()
        const first = functionOf('run')
        const second = functionOf('run')
        expect(sema.global_build(first, sema)).toBe(first)
        expect(sema.global_build(second, sema)).toBe(second)
        expect(sema.symbol.lookup(function_name('run', 0))).toBe(first)
        expect(sema.symbol.lookup(function_name('run', 1))).toBe(second)
        expect(sema.overload.lookup('run')).toBe(1)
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
        expect(sema.symbol.lookup('limit')).toBe(variable)
        expect(sema.symbol.lookup('instance')).toBeNull()
        expect(sema.symbol.lookup('hidden')).toBeNull()
        expect(sema.symbol.lookup('Color')).toBe(color)
        expect(sema.symbol.lookup('Hidden')).toBeNull()
    })

    test('类与接口及其成员按限定名登记并还原路径与in_class状态', () => {
        const sema = GlobalBuildSemaFactory(makeSema())
        const method = functionOf('run')
        const count = variableOf('count')
        const widget = classOf('Widget', [method, count])
        expect(sema.global_build(widget, sema)).toBe(widget)
        expect(sema.symbol.lookup('Widget')).toBe(widget)
        expect(sema.symbol.lookup(function_name('Widget.run', 0))).toBe(method)
        expect(sema.symbol.lookup('Widget.count')).toBe(count)
        expect(sema.path).toEqual([])
        expect(sema.state.get('in_class')).toBe(false)
        sema.state.set('in_class', true)
        const show = functionOf('show')
        const view = interfaceOf('View', [show])
        expect(sema.global_build(view, sema)).toBe(view)
        expect(sema.symbol.lookup('View')).toBe(view)
        expect(sema.symbol.lookup(function_name('View.show', 0))).toBe(show)
        expect(sema.path).toEqual([])
        expect(sema.state.get('in_class')).toBe(true)
    })

    test('模块、别名与文件按限定名递归登记', () => {
        const sema = GlobalBuildSemaFactory(makeSema())
        const work = functionOf('work')
        const alias = usingOf('Alias')
        const nested = moduleOf('nested', [work, alias])
        const root = moduleOf('root', [nested])
        const file = slangFileOf([root])
        expect(sema.global_build(file, sema)).toBe(file)
        expect(file.children[0]).toBe(root)
        expect(sema.symbol.lookup('root')).toBe(root)
        expect(sema.symbol.lookup('root.nested')).toBe(nested)
        expect(sema.symbol.lookup(function_name('root.nested.work', 0))).toBe(work)
        expect(sema.symbol.lookup('root.nested.Alias')).toBe(alias)
        expect(sema.path).toEqual([])
    })

    test('同名模块合并子节点并更新符号表', () => {
        const sema = GlobalBuildSemaFactory(makeSema())
        const first = moduleOf('api', [functionOf('a')])
        const second = moduleOf('api', [functionOf('b')])
        expect(sema.global_build(first, sema)).toBe(first)
        expect(sema.symbol.lookup('api')).toBe(first)
        expect(sema.global_build(second, sema)).toBe(second)
        const merged = sema.symbol.lookup('api')
        expect(merged).toBeInstanceOf(Module)
        expect((merged as Module).children).toHaveLength(2)
        expect(sema.symbol.lookup(function_name('api.a', 0))).not.toBeNull()
        expect(sema.symbol.lookup(function_name('api.b', 0))).not.toBeNull()
    })

    test('Operation与Cast标准化为Function并按脱糖名登记', () => {
        const sema = GlobalBuildSemaFactory(makeSema())
        const operation = operationOf('plus')
        const operationResult = sema.global_build(operation, sema)
        expect(operationResult).toBeInstanceOf(Function)
        expect(operationResult).not.toBe(operation)
        expect((operationResult as Function).name).toBe(operation_name('+'))
        expect(sema.symbol.lookup(function_name(operation_name('+'), 0))).toBe(operationResult)
        const cast = castOf('toInt')
        const castResult = sema.global_build(cast, sema)
        expect(castResult).toBeInstanceOf(Function)
        expect((castResult as Function).name).toBe(cast_name(0))
        expect(sema.symbol.lookup(function_name(cast_name(0), 0))).toBe(castResult)
        expect(sema.static_cast_index).toBe(1)
        const holder = classOf('Holder', [operationOf('plus'), castOf('toInt')])
        expect(sema.global_build(holder, sema)).toBe(holder)
        expect(holder.children[0]).toBeInstanceOf(Function)
        expect((holder.children[0] as Function).name).toBe(operation_name('+'))
        expect((holder.children[1] as Function).name).toBe(cast_name(1))
        expect(sema.symbol.lookup(function_name('Holder.^operation@+', 0))).toBe(holder.children[0])
        expect(sema.symbol.lookup(function_name('Holder.^cast@1', 0))).toBe(holder.children[1])
    })

    test('非目标节点原样返回且不修改路径', () => {
        const sema = GlobalBuildSemaFactory(makeSema())
        const node: ASTNode = {location: TEST_LOCATION}
        expect(sema.global_build(node, sema)).toBe(node)
        expect(sema.path).toEqual([])
    })
})
