import {describe, expect, it} from 'vitest'
import {run_to_check, run_to_ir} from '../helpers'
import {BINARY, IdentifierExpr, MOV} from '../../src/utils'

//负号的语义等价([dsugar]/12):内置 `-x` ≡ `0 - x`(重载负号经 oper 走 [static.overload]/6)
const ir_blocks = (src: string) => {
    const tool = run_to_ir(src) as any
    return [...tool.code.entries()].map(([bid, ins]) => ({bid, ins}))
}
const subs = (ins: any[]) => ins.filter((i: any) => i instanceof BINARY && (i as any).id == 'sub')
const adds = (ins: any[]) => ins.filter((i: any) => i instanceof BINARY && (i as any).id == 'add')

describe('ir minus: 内置负号脱糖为 0 - 操作数', () => {
    it('var x = -5 产生 sub(右操作数=5)与帧地址计算', () => {
        const all = ir_blocks('app: module { main: void() { var x: number = -5; } }').flatMap(b => b.ins)
        //1 条 add = x 的帧地址计算;1 条 sub = 0 - 5
        expect(adds(all).length).toBe(1)
        const s = subs(all)
        expect(s.length).toBe(1)
        //sub 的右操作数为槽间接(value 形态),槽内由立即数 5 的 MOV 写入
        expect(s[0].right.type).toBe('value')
        expect(all.some(i => i instanceof MOV && i.right?.type == 'reg' && i.right?.data == 5)).toBe(true)
    })

    it('-(-5) 双重负号产生两次 sub', () => {
        const all = ir_blocks('app: module { main: void() { var x: number = -(-5); } }').flatMap(b => b.ins)
        expect(subs(all).length).toBe(2)
    })

    it('-(2-3) 对表达式取负:内层 sub + 外层 sub', () => {
        const all = ir_blocks('app: module { main: void() { var x: number = -(2-3); } }').flatMap(b => b.ins)
        expect(subs(all).length).toBe(2)
        expect(adds(all).length).toBe(1)
    })

    it('变量取负 -x', () => {
        const all = ir_blocks('app: module { main: void() { var x: number = 1; var y: number = -x; } }').flatMap(b => b.ins)
        expect(subs(all).length).toBe(1)
        //右操作数是 x 的引用(经址读),不是立即数
        const s = subs(all)[0] as any
        expect(s.right.type).toBe('value')
    })

    it('负大数交标准库:编译期诊断为类型不匹配(数组≠number)', () => {
        //-5000000000 的操作数超出 2^32,字面量为块数组类型
        const {scope} = run_to_check('app: module { main: void() { var x: number = -5000000000; } }')
        expect(scope.global.error.length).toBeGreaterThan(0)
    })
})

describe('ir minus: 重载负号', () => {
    it('类的 - operation 决议为 -@0 并经接收者成员调用落地', () => {
        //check 层:MinusPrefix 的 oper 绑定到 -@0([static.overload]/6)
        const {files} = run_to_check(`app: module {
    c: class {
        neg: operation '-' (x: c) => c { return x; }
    }
    main: void() {
        var a: c = new c();
        var b: c = -a;
    }
}`)
        let oper: string | null = null
        for (const n of flatten(files[0]))
            if (n.constructor.name == 'MinusPrefix' && n.oper != null) oper = n.oper
        expect(oper).toBe('-@0')
        //IR 层:重载负号不是内置 sub
        const blocks = ir_blocks(`app: module {
    c: class {
        neg: operation '-' (x: c) => c { return x; }
    }
    main: void() {
        var a: c = new c();
        var b: c = -a;
    }
}`)
        expect(subs(blocks.flatMap(b => b.ins)).length).toBe(0)
    })
})

//递归收集 AST/IR 树全部节点
function flatten(node: any, out: any[] = [], seen = new Set<any>()): any[] {
    if (node == null || typeof node != 'object' || seen.has(node)) return out
    seen.add(node)
    out.push(node)
    for (const v of Object.values(node)) flatten(v, out, seen)
    return out
}
