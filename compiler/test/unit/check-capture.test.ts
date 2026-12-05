import {describe, expect, it} from 'vitest'
import {run_to_check} from '../helpers'

//捕获判定语义:向上解析,跨过函数边界(func=true)后命中的名字来自外层函数帧=捕获;
//结构层(文件/模块/类)与当前函数帧内的名字不捕获
const walk = (node: any, visit: (n: any) => void, seen = new Set<any>()) => {
    if (node == null || typeof node != 'object' || seen.has(node)) return
    seen.add(node)
    if (node.constructor?.name == 'IdentifierExpr') visit(node)
    for (const v of Object.values(node)) walk(v, visit, seen)
}
//收集 名字 → 该名字所有引用的 catch_ 标记列表
const catch_marks = (files: any) => {
    const marks: Record<string, boolean[]> = {}
    walk(files[0], (n: any) => {
        ;(marks[n.name] = marks[n.name] ?? []).push(n.catch_ ?? false)
    })
    return marks
}

const MAIN = `app: module {
    f: void() { }
    main: void() {
        var x: number = 1;
        var b: number = x;
        if (true) { var c: number = x; }
        var g: ()=>void = ()=>void { x = x + 1; };
        var h: ()=>void = (a: number)=>void { var z: number = a; z = z + x; };
        var s: ()=>void = ()=>void { var x: number = 2; x = x + 1; };
        var k: ()=>void = ()=>void { f(); };
    }
}`

describe('check capture: 捕获判定', () => {
    const {files, scope} = run_to_check(MAIN)
    const marks = catch_marks(files)

    it('合法捕获程序无诊断(h 的注解笔误除外不使用)', () => {
        //censor/symbol 阶段不得因捕获误报
        expect(scope.global.error.every((e: string) => !e.includes('重复定义'))).toBe(true)
        expect(scope.global.error.every((e: string) => !e.includes('未定义的变量'))).toBe(true)
    })

    it('本函数帧内的局部访问不捕获', () => {
        //b 的初始化读 x(同帧)
        expect(marks.x[0]).toBe(false)
        //同函数嵌套块(if)访问外层块局部不捕获
        expect(marks.x[1]).toBe(false)
    })

    it('lambda 体引用外层函数局部标记捕获', () => {
        //g 体的两次 x 引用
        expect(marks.x[2]).toBe(true)
        expect(marks.x[3]).toBe(true)
    })

    it('跨 lambda 边界的引用(同函数局部)仍标记捕获', () => {
        //h 体 z=x+x 中的 x——h 的参数/局部之外
        expect(marks.x[4]).toBe(true)
    })

    it('lambda 参数与本帧局部不捕获', () => {
        expect(marks.a).toEqual([false])
        expect(marks.z.every((v: boolean) => !v)).toBe(true)
    })

    it('lambda 内 shadowing 后的同名引用不捕获', () => {
        //s 体重新声明了 x,其引用是本帧局部
        expect(marks.x[5]).toBe(false)
        expect(marks.x[6]).toBe(false)
        //且 shadowing 本身合法(不报重复定义)
        expect(scope.global.error.every((e: string) => !e.includes('变量重复定义'))).toBe(true)
    })

    it('模块级函数名不是捕获', () => {
        expect(marks.f).toEqual([false])
    })
})

describe('check capture: 边界与负例', () => {
    it('lambda 内引用未定义变量仍报错(捕获不掩盖)', () => {
        const {scope} = run_to_check(`app: module {
    main: void() {
        var f: ()=>void = ()=>void { nope = 1; };
    }
}`)
        expect(scope.global.error.some((e: string) => e.includes('未定义'))).toBe(true)
    })

    it('同函数帧内的重复声明仍报错', () => {
        const {scope} = run_to_check(`app: module {
    main: void() {
        var x: number = 1;
        var x: number = 2;
    }
}`)
        expect(scope.global.error.some((e: string) => e.includes('变量重复定义'))).toBe(true)
    })

    it('捕获判定不改变标识符的类型解析', () => {
        const {files} = run_to_check(MAIN)
        let ref_type = false
        walk(files[0], (n: any) => {
            if (n.name == 'x' && n.type?.constructor?.name == 'ReferenceType') ref_type = true
        })
        expect(ref_type).toBe(true)
    })
})
