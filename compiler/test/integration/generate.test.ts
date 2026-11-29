import {describe, expect, it} from 'vitest'
import {run_to_generate} from '../helpers'

describe('generate 管线集成', () => {
    it('出码含完整二进制标记链(常量池已移除)', () => {
        const buf = run_to_generate('app: module { main: void() { } }')
        const text = buf.toString('latin1')
        for (const mark of ['SLANG', 'bzx-ins1', 'CODE_START', 'BLOCK_START', 'BLOCK_END', 'CODE_END'])
            expect(text).toContain(mark)
        expect(text).not.toContain('POOL_START')
    })

    it('字面量经指令操作数内联(无池)', () => {
        const buf = run_to_generate('app: module { main: void() { var x: number = 77; } }')
        //整个 CODE 段按字节搜索 u32BE 立即数 77
        const needle = Buffer.alloc(4)
        needle.writeUInt32BE(77)
        const cs = buf.indexOf('CODE_START') + 'CODE_START'.length
        const ce = buf.indexOf('CODE_END')
        expect(buf.subarray(cs, ce).indexOf(needle)).toBeGreaterThan(-1)
    })
})
