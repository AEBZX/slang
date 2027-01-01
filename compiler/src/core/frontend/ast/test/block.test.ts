import {describe, expect, test} from 'vitest'
import {Modifier, Type} from '../decl'
import {Function as SlangFunction} from '../slang/block'
import {AnyType} from '../type'
import {ListStmt} from '../slang/stmt'

describe('slang Function块节点', () => {
    test('Function节点保存声明字段且默认不属于lib_ref', () => {
        const location = {file: 'test.sl', line: [1], text: 'test'}
        const modifier = new Modifier(location, null, null)
        const generic = new Map<string, Type>([['T', new AnyType(location)]])
        const param = new Map<string, Type>([['x', new AnyType(location)]])
        const ret = new AnyType(location)
        const body = new ListStmt(location, [])
        const fn = new SlangFunction(location, 'f', modifier, generic, param, ret, body)
        expect(fn.location).toBe(location)
        expect(fn.name).toBe('f')
        expect(fn.modifier).toBe(modifier)
        expect(fn.generic).toBe(generic)
        expect(fn.param).toBe(param)
        expect(fn.ret).toBe(ret)
        expect(fn.body).toBe(body)
        expect(fn.lib_ref).toBe(false)
    })
})
