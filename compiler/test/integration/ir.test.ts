import {describe, expect, it} from 'vitest'
import {run_to_ir} from '../helpers'
import {JMP, MOV} from '../../src/utils'

describe('ir 管线集成', () => {
    it('block 0 含函数引用注册与 bootstrap JMP(直指 main 块)', () => {
        const tool = run_to_ir('app: module { main: void() { } }') as any
        const block0 = tool.code.get(0)
        //函数引用注册:块 id 经 value 形态源写入符号槽
        expect(block0.some((i: any) => i instanceof MOV && i.right.type === 'value')).toBe(true)
        //bootstrap:JMP 槽间接(entry 槽内容 = main 体块号)
        const bootstrap = block0.find((i: any) => i.constructor.name === 'JMP')
        expect(bootstrap).toBeDefined()
        expect(bootstrap.target.type).toBe('value')
        expect(bootstrap.target.data).toBe(tool.entry_id)
    })

    it('lambda 体在独立块中', () => {
        const tool = run_to_ir('app: module { main: void() { var x: number = 1; } }') as any
        const body_blocks = [...tool.code.keys()].filter(bid => bid !== 0)
        expect(body_blocks.length).toBeGreaterThanOrEqual(1)
        const all_ins = [...tool.code.values()].flat()
        expect(all_ins.some((i: any) => i instanceof MOV)).toBe(true)
    })
})
