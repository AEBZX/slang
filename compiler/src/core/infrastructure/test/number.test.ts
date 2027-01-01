import {describe, expect, test} from 'vitest'
import convert_number from '../number'

describe('infrastructure 数字转换', () => {
    test('小十进制整数转为二进制字符串', () => {
        expect(convert_number('0')).toBe('0')
        expect(convert_number('1')).toBe('1')
        expect(convert_number('2')).toBe('10')
        expect(convert_number('255')).toBe('11111111')
        expect(convert_number('007')).toBe('111')
    })

    test('超过31位的整数拆分为二进制分段', () => {
        const result = convert_number('4294967296')
        expect(Array.isArray(result)).toBe(true)
        const groups = result as string[][]
        expect(groups).toHaveLength(1)
        expect(groups[0]).toHaveLength(2)
        expect(groups[0][0]).toHaveLength(31)
        expect(groups[0][1]).toBe('00')
    })

    test('带小数的十进制拆为整数与小数两组分段', () => {
        expect(convert_number('123.456')).toEqual([['1111011'], ['111001000']])
        expect(convert_number('0.5')).toEqual([['0'], ['101']])
        expect(convert_number('0.50')).toEqual([['0'], ['101']])
        expect(convert_number('0.500')).toEqual([['0'], ['101']])
        expect(convert_number('0.0')).toEqual([['0'], ['0']])
        expect(convert_number('5.')).toEqual([['101'], ['0']])
    })

    test('十六进制字面量按16进制转换后分段', () => {
        expect(convert_number('0x1A')).toEqual([['11010'], ['0']])
        expect(convert_number('0xabcd')).toEqual([['1010101111001101'], ['0']])
    })

    test('八进制与二进制字面量按对应进制转换', () => {
        expect(convert_number('0o17')).toEqual([['1111'], ['0']])
        expect(convert_number('0b1010')).toEqual([['1010'], ['0']])
    })
})