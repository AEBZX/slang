import {describe, expect, test} from 'vitest'
import {Class} from '../../../../ast/slang/block'
import {CustomType} from '../../../../ast/slang/type'
import {buildDirect, matchOf, modifierMatch, token} from './helper'

const customType = (name: string) => {
    const chain = matchOf('chain', [token(name)])
    return matchOf('custom_type', [chain], [['custom_name', matchOf('custom_name', [chain])]])
}

describe('slang class 工厂继承捕获', () => {
    test('class工厂把extends与implements都落到字段', () => {
        const data = matchOf('class', [modifierMatch(['public']), token('A')], [
            ['children', matchOf('children', [])],
            ['extends', customType('Base')],
            ['implements', customType('Mixin')],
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
