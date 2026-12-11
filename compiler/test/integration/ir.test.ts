import {describe, expect, it} from 'vitest'
import {run_to_ir} from '../helpers'
import {JMP, MOV} from '../../src/utils'

describe('ir 管线集成', () => {
    it('block 0 含函数引用注册与 bootstrap JMP(直指 main 块)', () => {
        const tool = run_to_ir('app: module { main: void() { } }') as any
        const block0 = tool.code.get(0)
        //注册与入口跳转都写在块 0
        expect(block0.length).toBeGreaterThan(0)
        expect(tool.entry_id).not.toBeUndefined()
        //入口必须是块 0 的收尾跳转
        const tail = block0[block0.length - 1]
        expect(tail.constructor.name).toBe('JMP')
        expect(tail.target.type).toBe('value')
        expect(tail.target.data).toBe(tool.entry_id)
    })

    it('lambda 体在独立块中', () => {
        const tool = run_to_ir('app: module { main: void() { var x: number = 1; } }') as any
        const body_blocks = [...tool.code.keys()].filter(bid => bid !== 0)
        expect(body_blocks.length).toBeGreaterThanOrEqual(1)
        const all_ins = [...tool.code.values()].flat()
        expect(all_ins.some((i: any) => i instanceof MOV)).toBe(true)
    })
})
