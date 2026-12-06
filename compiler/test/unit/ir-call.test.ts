import {describe, expect, it} from 'vitest'
import {run_to_ir} from '../helpers'
import {ALLOC, CALL, POP, PUSH, RET} from '../../src/utils'

const ir_blocks = (src: string) => {
    const tool = run_to_ir(src) as any
    return [...tool.code.entries()].map(([bid, ins]) => ({bid, ins}))
}
const all_ins = (blocks: {bid: number, ins: any[]}[]) => blocks.flatMap(b => b.ins)

describe('ir call: 调用方约定(栈传参)', () => {
    it('实参经 PUSH 入栈,调用后 POP 接返回值', () => {
        const blocks = ir_blocks('app: module { f: number(a: number) { return a; } main: void() { f(1); } }')
        const all = all_ins(blocks)
        //PARAM_SET/PARAM_LOAD 已从指令集移除,栈传参取而代之
        //调用方:保存帧 offset 的 PUSH + 实参 PUSH
        const pushes = all.filter(i => i instanceof PUSH)
        expect(pushes.length).toBeGreaterThanOrEqual(2)
        //CALL 后两条 POP:先返回值,再恢复帧 offset
        const call_index = all.findIndex(i => i instanceof CALL)
        expect(call_index).toBeGreaterThan(-1)
        const pops_after = all.slice(call_index + 1).filter(i => i instanceof POP)
        expect(pops_after.length).toBe(2)
    })

    it('CALL 经目标槽动态跳转且为函数帧', () => {
        const blocks = ir_blocks('app: module { f: number(a: number) { return a; } main: void() { f(1); } }')
        const calls = all_ins(blocks).filter(i => i instanceof CALL)
        expect(calls.length).toBe(1)
        //目标经槽间接(value 形态):函数句柄在运行期从闭包/符号槽取出
        expect(calls[0].target.type).toBe('value')
        expect(calls[0].frame.data).toBe(1)
    })
})

describe('ir call: 被调方约定(帧块分配)', () => {
    it('函数体以 ALLOC 分配帧块,以 RET(frame=1) 结束', () => {
        const blocks = ir_blocks('app: module { f: number(a: number) { return a; } main: void() { f(1); } }')
        //f 的体块:含 ALLOC 且不含 main 的 CALL
        const f_body = blocks.find(b => b.ins.some(i => i instanceof ALLOC) && !b.ins.some(i => i instanceof CALL))
        expect(f_body).toBeDefined()
        const allocs = f_body!.ins.filter(i => i instanceof ALLOC)
        expect(allocs.length).toBe(1)
        expect(allocs[0].size.data).toBeGreaterThanOrEqual(1)
        const rets = f_body!.ins.filter(i => i instanceof RET)
        expect(rets.length).toBe(1)
        expect(rets[0].frame.data).toBe(1)
    })
})

describe('ir call: 模块成员调用', () => {
    it('嵌套模块函数的 call_target 可解析', () => {
        const blocks = ir_blocks('app: module { util: module { f: void() { } } main: void() { util.f(); } }')
        const all = all_ins(blocks)
        const calls = all.filter(i => i instanceof CALL)
        expect(calls.length).toBe(1)
    })
})
