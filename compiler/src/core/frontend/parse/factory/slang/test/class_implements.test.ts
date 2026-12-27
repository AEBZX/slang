import {describe, expect, test} from 'vitest'
import {Class} from '../../../../ast/slang/block'
import {CustomType} from '../../../../ast/type'
import {aliasOf, buildDirect, customType, modifierMatch, nodeOf, repeatOf, token, tokNode} from './helper'

describe('slang class 工厂继承捕获', () => {
    test('class工厂把extends与implements都落到字段', () => {
        const data = nodeOf('class', [
            modifierMatch(['public']),
            tokNode('name', token('A')),
            nodeOf('extends', [aliasOf(customType('Base'), 'type')]),
            nodeOf('implements', [aliasOf(customType('Mixin'), 'type')]),
            repeatOf('children', [])
        ])
        const result = buildDirect(data)
        expect(result).toBeInstanceOf(Class)
        const node = result as Class
        expect(node.extends_).toBeInstanceOf(CustomType)
        expect((node.extends_ as CustomType).name).toBe('Base')
        expect(node.implement_).toBeInstanceOf(CustomType)
        expect((node.implement_ as CustomType).name).toBe('Mixin')
    })
})
