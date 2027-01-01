import {describe, expect, test} from 'vitest'
import {map, merge} from '../map'

describe('map 工具', () => {
    test('merge按顺序合并并让后者覆盖同名键', () => {
        const a = new Map<string, number>([['a', 1], ['b', 2]])
        const b = new Map<string, number>([['b', 3], ['c', 4]])
        const result = merge(a, b)
        expect([...result.entries()]).toEqual([['a', 1], ['b', 3], ['c', 4]])
        expect([...a.entries()]).toEqual([['a', 1], ['b', 2]])
        expect([...b.entries()]).toEqual([['b', 3], ['c', 4]])
    })

    test('merge支持空映射', () => {
        expect([...merge(new Map<string, number>(), new Map<string, number>([['a', 1]])).entries()]).toEqual([['a', 1]])
        expect([...merge(new Map<string, number>([['a', 1]]), new Map<string, number>()).entries()]).toEqual([['a', 1]])
    })

    test('map变换值并保留原键与原映射不变', () => {
        const data = new Map<string, number>([['a', 1], ['b', 2]])
        const result = map(data, (key, value) => key.length + value)
        expect([...result.entries()]).toEqual([['a', 2], ['b', 3]])
        expect([...data.entries()]).toEqual([['a', 1], ['b', 2]])
    })
})
