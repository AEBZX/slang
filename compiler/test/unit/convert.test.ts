import {describe, expect, it} from 'vitest'
import {convert} from '../../src/utils'

//块布局契约([std]/5):大数 = a×2^32 + b,a 为 int32(符号位在 a),b 为 uint32;
//字面量按小数点拆为 [整数部分对, 小数部分对],小数部分去掉尾部多余的 0
describe('convert: 直接表示(整数部分 < 2^32)', () => {
    it('uint32 上限内的整数直接表示', () => {
        expect(convert('5')).toBe('5')
        expect(convert('0')).toBe('0')
        expect(convert('4294967295')).toBe('4294967295')
    })

    it('整数部分 < 2^32 的小数直接表示(原样保留)', () => {
        expect(convert('0.5')).toBe('0.5')
        expect(convert('9.9')).toBe('9.9')
        expect(convert('5.000')).toBe('5.000')
        expect(convert('4294967295.9')).toBe('4294967295.9')
    })

    it('2^32 边界', () => {
        expect(convert('4294967296')).toEqual([['1', '0'], ['0', '0']])
    })
})

describe('convert: 超限分解', () => {
    it('纯整数 = [整数对, [0,0]](无小数部分)', () => {
        //5000000000 = 1×2^32 + 705032704
        expect(convert('5000000000')).toEqual([['1', '705032704'], ['0', '0']])
    })

    it('带小数的超限数按小数点拆分,小数去尾部多余的 0', () => {
        //整数部分 5000000000 → [1,705032704];小数 .125 → [0,125]
        expect(convert('5000000000.125')).toEqual([['1', '705032704'], ['0', '125']])
        //小数 .500 去尾 0 → .5 → [0,5]
        expect(convert('5000000000.500')).toEqual([['1', '705032704'], ['0', '5']])
    })

    it('整数部分自身超出 int32 时商为十进制字符串(多对链式由 std 扩展)', () => {
        //2^63 = 9223372036854775808 = 2147483648×2^32 + 0
        expect(convert('9223372036854775808')).toEqual([['2147483648', '0'], ['0', '0']])
    })

    it('分解块的每一余数都在 uint32 内', () => {
        for (const s of ['5000000000', '5000000000.125', '9223372036854775808', '18446744073709551615']) {
            const r = convert(s) as string[][]
            for (const pair of r) {
                expect(Number(pair[1])).toBeLessThan(4294967296)
                expect(Number(pair[1])).toBeGreaterThanOrEqual(0)
            }
        }
    })
})
