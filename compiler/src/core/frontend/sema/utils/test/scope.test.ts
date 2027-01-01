import {describe, expect, test} from 'vitest'
import {SScope} from '../scope'

describe('SScope 作用域', () => {
    test('根作用域默认存在，可直接插入与按名查找', () => {
        const scope = new SScope<string, string>()
        scope.insert('a', 'value')
        expect(scope.lookup('a')).toBe('value')
        expect(scope.lookup('missing')).toBeNull()
    })

    test('内层作用域优先命中且leave后恢复外层视图', () => {
        const scope = new SScope<string, string>()
        scope.insert('x', 'outer')
        scope.enter()
        scope.insert('x', 'inner')
        expect(scope.lookup('x')).toBe('inner')
        scope.leave()
        expect(scope.lookup('x')).toBe('outer')
        expect(scope.lookup('y')).toBeNull()
    })

    test('lookup不改变作用域栈的压入顺序', () => {
        const scope = new SScope<string, string>()
        scope.insert('root', 'root_value')
        scope.enter()
        expect(scope.lookup('root')).toBe('root_value')
        scope.insert('inserted', 'inserted_value')
        expect(scope.lookup('inserted')).toBe('inserted_value')
        scope.leave()
        expect(scope.lookup('inserted')).toBeNull()
        expect(scope.lookup('root')).toBe('root_value')
    })

    test('split作用域阻挡外层局部查找，嵌套块继承边界且global始终可见', () => {
        const scope = new SScope<string, string>()
        scope.insert('outer', 'outer_value')
        scope.global_insert('shared', 'shared_value')
        scope.enter(true)
        scope.insert('local', 'local_value')
        expect(scope.lookup('local')).toBe('local_value')
        expect(scope.lookup('outer')).toBeNull()
        expect(scope.lookup('shared')).toBe('shared_value')
        scope.enter()
        scope.insert('block', 'block_value')
        expect(scope.lookup('block')).toBe('block_value')
        expect(scope.lookup('local')).toBe('local_value')
        expect(scope.lookup('outer')).toBeNull()
        scope.leave()
        expect(scope.lookup('block')).toBeNull()
        scope.leave()
        expect(scope.lookup('outer')).toBe('outer_value')
    })

    test('global_insert写入全局表且优先于局部条目', () => {
        const scope = new SScope<string, string>()
        scope.global_insert('name', 'global')
        scope.insert('name', 'local')
        expect(scope.lookup('name')).toBe('global')
    })

    test('force_lookup忽略split边界并查找全部局部作用域与全局表', () => {
        const scope = new SScope<string, string>()
        scope.insert('outer', 'outer_value')
        scope.global_insert('shared', 'shared_value')
        scope.enter(true)
        scope.insert('local', 'local_value')
        expect(scope.lookup('outer')).toBeNull()
        expect(scope.force_lookup('outer')).toBe('outer_value')
        expect(scope.force_lookup('local')).toBe('local_value')
        expect(scope.force_lookup('shared')).toBe('shared_value')
        expect(scope.force_lookup('missing')).toBeNull()
    })

    test('force_lookup不改变作用域栈顺序', () => {
        const scope = new SScope<string, string>()
        scope.insert('root', 'root_value')
        scope.enter()
        scope.insert('inner', 'inner_value')
        expect(scope.force_lookup('root')).toBe('root_value')
        scope.leave()
        expect(scope.lookup('inner')).toBeNull()
        expect(scope.lookup('root')).toBe('root_value')
    })

    test('leave不会移除根作用域', () => {
        const scope = new SScope<string, string>()
        scope.insert('a', 'value')
        scope.leave()
        expect(scope.lookup('a')).toBe('value')
    })
})
