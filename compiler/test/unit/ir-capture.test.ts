import {describe, expect, it} from 'vitest'
import {run_to_ir} from '../helpers'
import {ALLOC, BINARY, CALL, POP, PUSH, REF} from '../../src/utils'

const ir_blocks = (src: string) => {
    const tool = run_to_ir(src) as any
    return {tool, blocks: [...tool.code.entries()].map(([bid, ins]) => ({bid, ins}))}
}
const adds_of = (ins: any[]) => ins.filter((i: any) => i instanceof BINARY && (i as any).id == 'add')
const C2 = `app: module {
    main: void() {
        var x: number = 1;
        var f: ()=>void = ()=>void { x = x + 1; };
        f();
        f();
    }
}`

describe('ir capture: 帧块与捕获区', () => {
    it('lambda 帧块 ALLOC 含捕获区(有捕获 > 无捕获)', () => {
        const cap = ir_blocks('app: module { main: void() { var x: number = 1; var f: ()=>void = ()=>void { var z: number = 1; }; } }')
        const none = ir_blocks('app: module { main: void() { var f: ()=>void = ()=>void { var z: number = 1; }; } }')
        const cap_sizes = cap.blocks.filter(b => b.ins.some(i => i instanceof ALLOC))
            .map(b => b.ins.find((i: any) => i instanceof ALLOC).size.data)
        const none_sizes = none.blocks.filter(b => b.ins.some(i => i instanceof ALLOC))
            .map(b => b.ins.find((i: any) => i instanceof ALLOC).size.data)
        //捕获版存在 size 严格更大的帧块(捕获区)
        expect(cap_sizes.some(s => !none_sizes.includes(s) && s >= 1)).toBe(true)
    })

    it('捕获变量访问为两层寻址 + REF', () => {
        const {blocks} = ir_blocks(C2)
        //lambda 体块:含 REF 且无 CALL(main 体才有调用)
        const lambda_body = blocks.filter(b => b.ins.some(i => i instanceof REF) && !b.ins.some(i => i instanceof CALL))
        expect(lambda_body.length).toBeGreaterThanOrEqual(1)
        const body_ins = lambda_body.flatMap(b => b.ins)
        const adds = adds_of(body_ins)
        //两层:第一层(自己帧基址+捕获区下标) → REF 取声明者帧基址 → 第二层(+变量偏移) → REF 取值
        const layers: any[] = []
        for (let i = 1; i < body_ins.length; i++) {
            const prev = body_ins[i - 1]
            const cur = body_ins[i]
            //第二层 add 的左操作数正是上一条 REF 取出来的声明者帧基址
            if (prev instanceof REF && cur instanceof BINARY && (cur as any).id == 'add'
                && (cur as any).left.type == 'value' && (cur as any).left.data === (prev as any).left.data)
                layers.push(cur)
        }
        expect(adds.length).toBeGreaterThanOrEqual(2)
        expect(layers.length).toBeGreaterThanOrEqual(1)
        for (const l of layers)
            expect(l.right.type).toBe('reg')
        expect(body_ins.some(i => i instanceof REF)).toBe(true)
    })
})

describe('ir capture: 多变量捕获不串位', () => {
    it('各捕获变量的第二层偏移互不相同且与外层一致', () => {
        const {tool, blocks} = ir_blocks(`app: module {
    main: void() {
        var x: number = 1;
        var y: number = 2;
        var f: ()=>void = ()=>void { x = y; };
        f();
    }
}`)
        const lambda_body = blocks.filter(b => b.ins.some(i => i instanceof REF) && !b.ins.some(i => i instanceof CALL))
        expect(lambda_body.length).toBe(1)
        //第二层 add:左操作数是上一条 REF 取出来的声明者帧基址,右操作数是变量偏移
        const body = lambda_body[0].ins
        const lambda_offs: number[] = []
        for (let i = 1; i < body.length; i++) {
            const prev = body[i - 1]
            const cur = body[i]
            if (prev instanceof REF && cur instanceof BINARY && (cur as any).id == 'add'
                && (cur as any).left.type == 'value' && (cur as any).left.data === (prev as any).left.data)
                lambda_offs.push((cur as any).right.data)
        }
        //x 与 y 的捕获偏移不同(不串位)
        expect(new Set(lambda_offs).size).toBe(lambda_offs.length)
        expect(lambda_offs.length).toBe(2)
        //外层对 x/y 的地址计算偏移与 lambda 内一致(同一变量)
        const main_body = blocks.find(b => b.ins.some(i => i instanceof CALL))!
        const main_offs = adds_of(main_body.ins)
            .filter((i: any) => (i as any).left.type == 'value')
            .map((i: any) => (i as any).right.data)
        for(const off of lambda_offs)
            expect(main_offs).toContain(off)
    })
})

describe('ir capture: 逃逸与调用', () => {
    it('lambda 作为实参传入另一函数后仍以动态目标调用', () => {
        const {blocks} = ir_blocks(`app: module {
    run: void(g: ()=>void) { g(); }
    main: void() {
        var f: ()=>void = ()=>void { var z: number = 1; };
        run(f);
    }
}`)
        //run 体(含 CALL 的块):目标经槽间接
        const run_body = blocks.filter(b => b.ins.some(i => i instanceof CALL))
        expect(run_body.length).toBeGreaterThanOrEqual(1)
        for(const b of run_body)
            for(const c of b.ins.filter(i => i instanceof CALL))
                expect((c as any).target.type).toBe('value')
    })

    it('调用方保存帧链,void 调用每调用一次 POP', () => {
        const {blocks} = ir_blocks(C2)
        const main_body = blocks.find(b => b.ins.some(i => i instanceof CALL))!
        const calls = main_body.ins.filter(i => i instanceof CALL)
        expect(calls.length).toBe(2)
        const pushes = main_body.ins.filter(i => i instanceof PUSH)
        const pops = main_body.ins.filter(i => i instanceof POP)
        //void 调用:被调方不推返回值,调用方每次仅 POP 帧链一次
        expect(pops.length).toBe(calls.length)
        expect(pushes.length).toBeGreaterThanOrEqual(calls.length)
    })

    it('非 void 调用每次 POP 两次(返回值 + 帧链)', () => {
        const {blocks} = ir_blocks(`app: module {
    g: ()=>number = ()=>number { return 7; };
    main: void() {
        var r: number = g();
        var s: number = g();
    }
}`)
        const main_body = blocks.find(b => b.ins.some(i => i instanceof CALL))!
        const calls = main_body.ins.filter(i => i instanceof CALL)
        expect(calls.length).toBe(2)
        const pops = main_body.ins.filter(i => i instanceof POP)
        //非 void:返回值 POP + 帧链 POP
        expect(pops.length).toBe(2 * calls.length)
    })

    it('嵌套 lambda 两级捕获链均存在', () => {
        const {blocks} = ir_blocks(`app: module {
    main: void() {
        var x: number = 1;
        var outer: ()=>void = ()=>void {
            var inner: ()=>void = ()=>void { x = x + 2; };
            inner();
        };
        outer();
    }
}`)
        const ref_blocks = blocks.filter(b => b.ins.some(i => i instanceof REF))
        //main 体无 REF(直接赋值),内层 lambda 捕获 x 有 REF;外层体含调用
        expect(ref_blocks.length).toBeGreaterThanOrEqual(1)
        const inner = ref_blocks.flatMap(b => b.ins)
        expect(inner.some(i => i instanceof REF)).toBe(true)
        const adds = adds_of(inner)
        expect(adds.filter(i => (i as any).left.type == 'value').length).toBeGreaterThanOrEqual(1)
        expect(adds.filter(i => (i as any).left.type == 'reg').length).toBeGreaterThanOrEqual(1)
    })

    it('循环体内创建 lambda 编译通过', () => {
        const {blocks} = ir_blocks(`app: module {
    main: void() {
        var i: number = 0;
        while (i < 3) {
            var f: ()=>void = ()=>void { var z: number = i; };
            f();
            i = i + 1;
        }
    }
}`)
        //存在含捕获访问(两层 add)的 lambda 体块
        const lambda_blocks = blocks.filter(b => b.ins.some(i => i instanceof ALLOC)
            && adds_of(b.ins).filter(a => (a as any).left.type == 'value').length > 0)
        expect(lambda_blocks.length).toBeGreaterThanOrEqual(1)
    })
})
