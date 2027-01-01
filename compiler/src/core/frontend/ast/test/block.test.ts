import {describe, expect, test} from 'vitest'
import {Modifier} from '../decl'
import {Function as SlangFunction} from '../slang/block'
import {AnyType} from '../type'
import {ListStmt} from '../slang/stmt'

describe('Slang块节点', () => {
    test('Function节点index默认为0且可写', () => {
        const location = {file: 'test.sl', line: [1], text: 'test'}
        const fn = new SlangFunction(
            location,
            'f',
            new Modifier(location, null, null),
            new Map(),
            new Map(),
            new AnyType(location),
            new ListStmt(location, [])
        )
        expect(fn.index).toBe(0)
        fn.index = 2
        expect(fn.index).toBe(2)
    })
})
