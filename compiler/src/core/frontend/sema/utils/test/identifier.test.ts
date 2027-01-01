import {describe, expect, test} from 'vitest'
import {cast_name, function_name, operation_name} from '../identifier'

describe('脱糖标识符生成', () => {
    test('function_name按限定名与重载序号拼接唯一标识符', () => {
        expect(function_name('run', 0)).toBe('run^overload@0')
        expect(function_name('run', 1)).toBe('run^overload@1')
        expect(function_name('Widget.run', 0)).not.toBe(function_name('Widget.run', 1))
    })

    test('operation_name按运算符生成标识符', () => {
        expect(operation_name('+')).toBe('^operation@+')
        expect(operation_name('==')).toBe('^operation@==')
    })

    test('cast_name按序号生成标识符', () => {
        expect(cast_name(0)).toBe('^cast@0')
        expect(cast_name(12)).toBe('^cast@12')
    })
})
