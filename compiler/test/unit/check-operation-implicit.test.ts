import {describe, expect, it} from 'vitest'
import {run_to_check, parse_files} from '../helpers'
import checkInst from '../../src/check'
import {ReferenceType} from '../../src/utils'

//check 的错误可能落在局部作用域或全局作用域,两边都看
const errs = (scope: any): string[] => [
    ...((scope?.error ?? []) as string[]),
    ...((scope?.global?.error ?? []) as string[]),
].filter(e => !e.includes('std.ObjectInterface'))
//在 AST 里找到带 command 的运算节点
const find_op = (node: any): any => {
    if (node == null || typeof node != 'object') return null
    if (node.command != null && node.command.params != null && node.oper != null) return node
    for (const key of ['children', 'elements']) {
        const list = node[key]
        if (!Array.isArray(list)) continue
        for (const child of list) {
            const hit = find_op(child)
            if (hit != null) return hit
        }
    }
    return null
}

describe('check operation: 隐式接收者', () => {
    it('不写接收者形参也能通过 check，this 可用', () => {
        const {scope} = run_to_check(`app: module {
            c: class {
                public x: number;
                add: operation '+' (y: c) => c { this.x = this.x + y.x; return this; }
            }
            main: void() { }
        }`)
        expect(errs(scope)).toEqual([])
    })

    it('隐式接收者被补成第一个形参（类型是宿主类的引用）', () => {
        const {files, scope} = run_to_check(`app: module {
            c: class { add: operation '+' (y: c) => c { return this; } }
            main: void() { }
        }`)
        expect(errs(scope)).toEqual([])
        const params = [...find_op(files[0]).command.params.entries()]
        expect(params[0][0]).toBe('this')
        expect(params[0][1]).toBeInstanceOf(ReferenceType)
        expect(params.slice(1).map(([n]: [string, any]) => n)).toEqual(['y'])
    })

    it('引用数据形参（number[]&）不会被当成接收者', () => {
        const {files, scope} = run_to_check(`app: module {
            c: class {
                public x: number;
                public unstatic sync constructor:void(){ this.x=1; }
                get: operation '>>' (d: number[]&) => c& { return this; }
            }
            main: void() {
                var a: c = new c();
                var v: number[] = [1];
                a >> v;
            }
        }`)
        expect(errs(scope)).toEqual([])
        expect([...find_op(files[0]).command.params.keys()]).toEqual(['this', 'd'])
    })

    //标准只允许隐式接收者:第一个形参写什么都不再当作接收者,而是普通数据形参
    it('第一个形参是类引用也不会被当成接收者', () => {
        const {files, scope} = run_to_check(`app: module {
            c: class { add: operation '+' (self: c&, y: c) => c { return self; } }
            main: void() { }
        }`)
        expect(errs(scope)).toEqual([])
        expect([...find_op(files[0]).command.params.keys()]).toEqual(['this', 'self', 'y'])
    })

    it('value 块的运算不补接收者', () => {
        const {files, scope} = run_to_check(`app: module {
            main: void() { }
        }
        value number {
            operation '+' (a: number, b: number) => number { return a; }
        }`)
        expect(errs(scope)).toEqual([])
        expect([...find_op(files[0]).command.params.keys()]).toEqual(['a', 'b'])
    })

    it('隐式接收者的二元运算能解析到类的 operation', () => {
        const {files, scope} = run_to_check(`app: module {
            c: class {
                add: operation '+' (y: c) => c { return this; }
            }
            main: void() {
                var a: c = new c();
                var b: c = new c();
                var s: c = a + b;
            }
        }`)
        expect(errs(scope)).toEqual([])
        const main_fn = (files[0].children[0] as any).children[1]
        const decl = main_fn.commands.commands[2]
        expect(decl.value.oper).toBe('+@0')
    })
})

describe('check operation: 跨文件', () => {
    const lib = `std: module {
        out: class {
            public n: number;
            public unstatic sync constructor: void() { this.n = 0; }
            put: operation '<<' (d: number[]) => out& { return this; }
        }
        public static stdout: out = new out();
    }`
    const app = `link std as s;
    app: module { main: void() { s.stdout << [1, 2]; } }`

    const errors = (sources: string[]) => errs(checkInst.run(parse_files(sources)))

    it('单文件里同一段代码可以通过', () => {
        expect(errors([`${lib}\napp: module { main: void() { std.stdout << [1, 2]; } }`])).toEqual([])
    })

    it('跨文件引用类上的运算也能通过 check', () => {
        expect(errors([app, lib])).toEqual([])
    })
})
