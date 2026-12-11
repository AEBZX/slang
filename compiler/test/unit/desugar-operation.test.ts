import {describe, expect, it} from 'vitest'
import {run_to_desugar, run_to_hir} from '../helpers'

//跨产物目录时 instanceof 不可靠,统一按 constructor.name / 结构判断
const name_of = (n: any): string => n?.constructor?.name ?? ''
const walk = (node: any, hit: (n: any) => any, depth = 0): any => {
    if (node == null || typeof node != 'object' || depth > 12) return null
    const found = hit(node)
    if (found != null) return found
    for (const key of Object.keys(node)) {
        if (key == 'parent' || key == 'line') continue
        const value = node[key]
        if (Array.isArray(value)) {
            for (const item of value) {
                const r = walk(item, hit, depth + 1)
                if (r != null) return r
            }
        } else if (value != null && typeof value == 'object') {
            const r = walk(value, hit, depth + 1)
            if (r != null) return r
        }
    }
    return null
}

const SRC = `app: module {
    c: class {
        public x: number;
        add: operation '+' (y: c) => c { this.x = this.x + y.x; return this; }
    }
    main: void() {
        var a: c = new c();
        var b: c = new c();
        var s: c = a + b;
    }
}`

describe('desugar operation: 隐式接收者', () => {
    it('运算成员脱糖成 +@0 这样的变量，形参第一个是隐藏的 this', () => {
        const desugared = run_to_desugar(SRC) as any
        const op = walk(desugared, (n: any) =>
            name_of(n) == 'Variable' && n.value?.params != null && /@\d+$/.test(String(n.name)) ? n : null)
        expect(op).not.toBeNull()
        expect(op.name).toBe('+@0')
        const params = [...op.value.params.keys()]
        expect(params[0]).toBe('this')
        expect(params.slice(1)).toEqual(['y'])
    })

    it('调用点的实参是 [接收者, 其它实参]（接收者在最前）', () => {
        const desugared = run_to_desugar(SRC) as any
        const call = walk(desugared, (n: any) =>
            name_of(n) == 'ArgumentsPostfix' && n.expr?.name == '+@0' ? n : null)
        expect(call).not.toBeNull()
        //a + b:实参就是左右操作数,接收者由 D_Arguments 补在最前面
        expect(call.args.map((i: any) => i?.name)).toEqual(['a', 'b'])
    })
})

describe('hir operation: 隐式接收者', () => {
    it('HIR 里的运算调用带两个实参', () => {
        const hir = run_to_hir(SRC) as any
        const calls: any[] = []
        walk(hir, (n: any) => {
            if (name_of(n) == 'HArgumentsExpr') calls.push(n)
            return null
        })
        expect(calls.length).toBeGreaterThan(0)
        //运算调用是 a+b(两个实参);构造调用 new c() 只有一个接收者实参,不能混为一谈
        expect(calls.some(c => c.args.length == 2)).toBe(true)
    })
})
