import {describe, expect, test, vi} from 'vitest'
import {Link, Modifier, SlangFile} from '../../../../ast/decl'
import {Class, Variable} from '../../../../ast/slang/block'
import {AutoType, CustomType} from '../../../../ast/slang/type'
import {buildDirect, makeFactory, matchOf, modifierMatch, repeatOf, token} from './helper'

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
        const chain = matchOf('name_chain', [token('print')])
        const item = matchOf('name_chain', [token('print')], [['name_chain', chain]])
        const wrapper = matchOf('as', [item])
        const data = matchOf('link', [token('link'), token('io'), token('as'), wrapper])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(Link)
        expect((result as Link).alias).toBe('io')
        expect((result as Link).as).toMatchObject(['print'])
    })

    test('variable工厂auto类型未初始化报错', () => {
        const restore = captureConsole()
        const data = matchOf('variable',
            [modifierMatch(['private']), token('x'), token(':'), matchOf('auto_type', [token('auto')])], [])
        const result = buildDirect(data)
        const logs = restore()
        expect(result).toBeInstanceOf(Variable)
        expect((result as Variable).type).toBeInstanceOf(AutoType)
        expect(logs.some(line => line.includes('无法占卜'))).toBe(true)
    })

    test('file工厂过滤顶层非module节点', () => {
        const restore = captureConsole()
        const variable = matchOf('variable',
            [modifierMatch(['private']), token('x'), token(':'), matchOf('auto_type', [token('auto')])], [])
        const data = matchOf('file', [repeatOf('children', [variable])], [
            ['link', repeatOf('link', [])],
            ['children', repeatOf('children', [variable])]
        ])
        const result = makeFactory().Build(data)
        const logs = restore()
        expect(result).toBeInstanceOf(SlangFile)
        expect((result as SlangFile).children).toHaveLength(0)
        expect(logs.some(line => line.includes('文件顶层只能有模块'))).toBe(true)
    })

    test('class工厂从extends捕获构建父类型', () => {
        const chains = [matchOf('chain', [token('Base')])]
        const genericEntry = matchOf('generic', [token('<'), repeatOf('generic_list', []), token('>')], [['generic_list', repeatOf('generic_list', [])]])
        const customType = matchOf('custom_type', [repeatOf('custom_name', chains), genericEntry], [
            ['custom_name', repeatOf('custom_name', chains)],
            ['generic', genericEntry]
        ])
        const data = matchOf('class', [modifierMatch(['public']), token('A')], [
            ['children', repeatOf('children', [])],
            ['extends', customType]
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(Class)
        expect((result as Class).name).toBe('A')
        expect((result as Class).extends_).not.toBeNull()
    })

    test('modifier工厂报告重复与矛盾修饰符', () => {
        const restore = captureConsole()
        const dup = buildDirect(modifierMatch(['public', 'public']))
        expect(dup).toBeInstanceOf(Modifier)
        expect((dup as Modifier).public_).toBe(true)
        const conflict = buildDirect(modifierMatch(['public', 'private']))
        expect(conflict).toBeInstanceOf(Modifier)
        const logs = restore()
        expect(logs.some(line => line.includes('重复'))).toBe(true)
        expect(logs.some(line => line.includes('矛盾'))).toBe(true)
    })

    test('type工厂拼接custom类型名称链', () => {
        const chains = [matchOf('chain', [token('ns')]), matchOf('chain', [token('Type')])]
        const genericItem = matchOf('', [token('T')], [['type', matchOf('number_type', [token('number')])]])
        const genericList = repeatOf('generic_list', [genericItem])
        const genericEntry = matchOf('generic', [token('<'), genericList, token('>')], [['generic_list', genericList]])
        const customType = matchOf('custom_type', [repeatOf('custom_name', chains), genericEntry], [
            ['custom_name', repeatOf('custom_name', chains)],
            ['generic', genericEntry]
        ])
        const result = buildDirect(customType)
        expect(result).toBeInstanceOf(CustomType)
        expect((result as CustomType).name).toBe('nsType')
        expect((result as CustomType).location.file).toBe('test')
    })
})
