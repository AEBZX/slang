import {describe, expect, it} from 'vitest'
import {run_to_ir} from '../helpers'
import {IN, THREAD} from '../../src/utils'

const blocks_of = (src: string) => {
    const tool = run_to_ir(src) as any
    return [...tool.code.entries()].map(([bid, ins]) => ({bid, ins: ins as any[]}))
}
const threads_of = (blocks: {bid: number, ins: any[]}[]) =>
    blocks.flatMap(b => b.ins.filter(i => i instanceof THREAD).map(i => ({bid: b.bid, thread: i})))

describe('ir await: 协程启动', () => {
    it('await 命令生成 THREAD 且父块继续执行', () => {
        const blocks = blocks_of('app: module { main: void() { vm("in", 0, "parent-before", 0); await { vm("in", 0, "child", 0); } vm("in", 0, "parent-after", 0); } }')
        const threads = threads_of(blocks)
        expect(threads.length).toBe(1)
        const parent = blocks.find(b => b.bid === threads[0].bid)!
        const index = parent.ins.indexOf(threads[0].thread)
        expect(index).toBeGreaterThanOrEqual(0)
        //父块在 THREAD 之后仍有自己的指令,不会顺序落入协程块
        expect(parent.ins.slice(index + 1).some(i => i instanceof IN)).toBe(true)
        const child = blocks.find(b => b.bid === (threads[0].thread.target.data as number))!
        expect(child.ins.some(i => i instanceof IN)).toBe(true)
    })

    it('嵌套 await 生成两级 THREAD', () => {
        const blocks = blocks_of('app: module { main: void() { await { await { vm("in", 0, "nested", 0); } } } }')
        const threads = threads_of(blocks)
        expect(threads.length).toBe(2)
        const targets = threads.map(t => t.thread.target.data as number)
        expect(new Set(targets).size).toBe(2)
        //至少一个协程块内再启动内层协程
        expect(threads.some(t => {
            const block = blocks.find(b => b.bid === (t.thread.target.data as number))
            return block != null && block.ins.some(i => i instanceof THREAD)
        })).toBe(true)
    })

    it('函数内部的 await 在函数块内启动协程', () => {
        const blocks = blocks_of('app: module { work: void() { await { vm("in", 0, "child", 0); } } main: void() { work(); } }')
        const threads = threads_of(blocks)
        expect(threads.length).toBe(1)
        const parent = blocks.find(b => b.bid === threads[0].bid)!
        expect(parent.ins.some(i => i instanceof THREAD)).toBe(true)
        //入口块通过 CALL 进入 work,协程块独立存在
        const child = blocks.find(b => b.bid === (threads[0].thread.target.data as number))!
        expect(child.ins.some(i => i instanceof IN)).toBe(true)
    })
})
