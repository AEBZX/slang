import {describe, expect, test} from 'vitest'
import {Scope} from '../../model'
import {SScope} from '../scope'
import {makeNode} from './helper'

describe('SScope 作用域', () => {
    test('根作用域可直接插入与按名查找', () => {
        const scope = new SScope()
        const node = makeNode('a')
        scope.insert('a', node)
        expect(scope.lookup('a')).toBe(node)
        expect(scope.lookup('missing')).toBeNull()
    })

    test('内层作用域优先命中且leave后恢复外层视图', () => {
        const scope = new SScope()
        const outer = makeNode('outer')
        const inner = makeNode('inner')
        scope.insert('x', outer)
        scope.enter()
        scope.insert('x', inner)
        expect(scope.lookup('x')).toBe(inner)
        scope.leave()
        expect(scope.lookup('x')).toBe(outer)
        expect(scope.lookup('y')).toBeNull()
    })

    test('lookup不改变作用域栈的压入顺序', () => {
        const scope = new SScope()
        const root = makeNode('root')
        const inner = makeNode('inner')
        const inserted = makeNode('inserted')
        scope.insert('root', root)
        scope.enter()
        expect(scope.lookup('root')).toBe(root)
        scope.insert('inserted', inserted)
        expect(scope.lookup('inserted')).toBe(inserted)
        scope.leave()
        expect(scope.lookup('inserted')).toBeNull()
        expect(scope.lookup('root')).toBe(root)
    })

    test('函数作用域默认阻挡外层变量查找，no_func为true时穿透', () => {
        const scope = new SScope()
        const global = makeNode('global')
        const local = makeNode('local')
        const blockVar = makeNode('block')
        scope.insert('global', global)
        scope.enter(true)
        scope.insert('local', local)
        expect(scope.lookup('local')).toBe(local)
        expect(scope.lookup('global')).toBeNull()
        expect(scope.lookup('global', true)).toBe(global)
        scope.enter()
        scope.insert('block', blockVar)
        expect(scope.lookup('block')).toBe(blockVar)
        expect(scope.lookup('local')).toBe(local)
        expect(scope.lookup('global')).toBeNull()
        scope.leave()
        scope.leave()
        expect(scope.lookup('global')).toBe(global)
    })

    test('leave不会移除根作用域', () => {
        const scope = new SScope()
        const node = makeNode('a')
        scope.insert('a', node)
        scope.leave()
        expect(scope.lookup('a')).toBe(node)
    })

    test('implement_set记录继承并在构建时展开祖先接口', () => {
        const scope = new SScope()
        scope.implement_set('father', 'grandfather')
        scope.implement_set('child', 'father')
        expect(scope.implement('father', 'grandfather')).toBe(true)
        expect(scope.implement('child', 'father')).toBe(true)
        expect(scope.implement('child', 'grandfather')).toBe(true)
        expect(scope.implement('child', 'other')).toBe(false)
        expect(scope.implement('unknown', 'father')).toBe(false)
    })

    test('Scope接口暴露lookup的no_func与enter的func参数', () => {
        const scope: Scope = new SScope()
        const node = makeNode('global')
        scope.insert('global', node)
        scope.enter(true)
        expect(scope.lookup('global')).toBeNull()
        expect(scope.lookup('global', true)).toBe(node)
        scope.leave()
        expect(scope.lookup('global')).toBe(node)
    })
})
