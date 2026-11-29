import {describe, expect, it} from 'vitest'
import {run_to_ir} from '../helpers'
import {BINARY, MOV} from '../../src/utils'

//跑到 ir,取 main lambda 的指令数组(block id 大于 bootstrap 块的那个)
const ir_blocks = (src: string) => {
    const tool = run_to_ir(src) as any
    return [...tool.code.entries()].map(([bid, ins]) => ({bid, ins}))
}

const main_body_blocks = (src: string) => {
    const blocks = ir_blocks(`app: module { main: ()=>void = ()=>void { ${src} }; }`)
    return blocks.filter(b => b.bid > 0).sort((a, b) => a.bid - b.bid)
}

describe('ir assign: 赋值指令模式', () => {
    it('x = 1 产生 MOV 与间接写', () => {
        const blocks = main_body_blocks('var x: number = 1;')
        const body_ins = blocks[0].ins
        const movs = body_ins.filter(i => i instanceof MOV)
        expect(movs.length).toBeGreaterThanOrEqual(2)
        //间接写: MOV(value(地址槽), value/right)
        const indirect = body_ins.find(i => i instanceof MOV && i.left.type === 'value')
        expect(indirect).toBeDefined()
    })

    it('x = x + 1 产生 BINARY.add 与地址间接写', () => {
        const blocks = main_body_blocks('var x: number = 1; x = x + 1;')
        const all = blocks.flatMap(b => b.ins)
        const binary = all.filter(i => i instanceof BINARY && i.id === 'add')
        expect(binary.length).toBeGreaterThan(0)
        const indirect = all.find(i => i instanceof MOV && i.left.type === 'value')
        expect(indirect).toBeDefined()
    })
})

describe('ir assign: 同一变量的槽复用', () => {
    it('两次赋值计算出的变量地址相同', () => {
        const blocks = main_body_blocks('var x: number = 1; x = 2;')
        const all = blocks.flatMap(b => b.ins)
        //间接写 ×2(var 初始化 + 赋值)
        const indirect_writes = all.filter(i => i instanceof MOV && i.left.type === 'value')
        expect(indirect_writes.length).toBe(2)
        //每次写前的地址计算 BINARY(add) 操作数完全一致 → 同一变量位置
        const addr_computes = all.filter(i => i instanceof BINARY && i.id === 'add')
        expect(addr_computes.length).toBe(2)
        const key = (i: any) => JSON.stringify([i.left, i.right])
        expect(key(addr_computes[0])).toBe(key(addr_computes[1]))
    })
})
