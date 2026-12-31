import {describe, expect, test, vi} from 'vitest'
import {Link, Modifier, SlangFile} from '../../../../ast/decl'
import {Class, Variable} from '../../../../ast/slang/block'
import {AutoType, CustomType} from '../../../../ast/type'
import {
    aliasOf,
    buildDirect,
    customType,
    makeFactory,
    modifierMatch,
    nodeOf,
    numberType,
    repeatOf,
    token,
    tokNode
} from './helper'

function captureConsole() {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    return () => {
        const calls = spy.mock.calls.map(call => String(call[0]))
        spy.mockRestore()
        return calls
    }
}

describe('slang block 工厂', () => {
    test('link工厂提取别名与导入链', () => {
        const data = nodeOf('link', [
            tokNode('name', token('io')),
            repeatOf('as', [nodeOf('name_chain', [tokNode('name', token('print'))])])
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(Link)
        expect((result as Link).alias).toBe('io')
        expect((result as Link).as).toMatchObject(['print'])
    })

    test('variable工厂auto类型未初始化报错', () => {
        const restore = captureConsole()
        const data = nodeOf('variable', [
            modifierMatch(['private']),
            tokNode('name', token('x')),
            aliasOf(nodeOf('auto_type', []), 'type')
        ])
        const result = buildDirect(data)
        const logs = restore()
        expect(result).toBeInstanceOf(Variable)
        expect((result as Variable).type).toBeInstanceOf(AutoType)
        expect(logs.some(line => line.includes('无法占卜'))).toBe(true)
    })

    test('file工厂过滤顶层非module节点并报错', () => {
        const restore = captureConsole()
        const variable = nodeOf('variable', [
            modifierMatch(['private']),
            tokNode('name', token('x')),
            nodeOf('auto_type', [])
        ])
        const data = nodeOf('file', [
            repeatOf('link', []),
            repeatOf('children', [variable])
        ])
        const result = makeFactory().Build(data)
        const logs = restore()
        expect(result).toBeInstanceOf(SlangFile)
        expect((result as SlangFile).children).toHaveLength(0)
        expect(logs.some(line => line.includes('不让你包含'))).toBe(true)
    })

    test('class工厂从extends捕获构建父类型', () => {
        const data = nodeOf('class', [
            modifierMatch(['public']),
            tokNode('name', token('A')),
            nodeOf('extends', [aliasOf(customType('Base'), 'type')]),
            repeatOf('children', [])
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(Class)
        expect((result as Class).name).toBe('A')
        expect((result as Class).extends_).toBeInstanceOf(CustomType)
        expect(((result as Class).extends_ as CustomType).name).toBe('Base')
    })

    test('modifier工厂报告重复与矛盾修饰符', () => {
        const restore = captureConsole()
        const dup = buildDirect(modifierMatch(['public', 'public']))
        expect(dup).toBeInstanceOf(Modifier)
        expect((dup as Modifier).public_).toBe(true)
        expect((dup as Modifier).static_).toBeNull()
        const conflict = buildDirect(modifierMatch(['public', 'private']))
        expect(conflict).toBeInstanceOf(Modifier)
        const logs = restore()
        expect(logs.some(line => line.includes('修饰符重复出现了'))).toBe(true)
        expect(logs.some(line => line.includes('互斥'))).toBe(true)
    })

    test('modifier工厂static与instance落为互斥布尔', () => {
        const staticNode = buildDirect(modifierMatch(['static']))
        expect((staticNode as Modifier).static_).toBe(true)
        const instanceNode = buildDirect(modifierMatch(['instance']))
        expect((instanceNode as Modifier).static_).toBe(false)
        const plainNode = buildDirect(modifierMatch(['private']))
        expect((plainNode as Modifier).public_).toBe(false)
        expect((plainNode as Modifier).static_).toBeNull()
    })

    test('type工厂拼接custom类型名称链与泛型实参', () => {
        const data = nodeOf('custom_type', [
            repeatOf('custom_name', [tokNode('chain', token('ns')), tokNode('chain', token('Type'))]),
            nodeOf('generic', [
                repeatOf('generic_list', [aliasOf(numberType(), 'type')])
            ])
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(CustomType)
        expect((result as CustomType).name).toBe('nsType')
        expect((result as CustomType).location.file).toBe('test')
        expect((result as CustomType).generic.size).toBe(1)
    })
})
