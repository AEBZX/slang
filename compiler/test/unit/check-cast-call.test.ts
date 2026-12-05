import {describe, expect, it} from 'vitest'
import {run_to_check, run_to_desugar} from '../helpers'

const flatten=(node:any,out:any[]=[],seen=new Set<any>())=>{
    if(node==null||typeof node!='object'||seen.has(node))return out
    seen.add(node)
    out.push(node)
    for(const v of Object.values(node))flatten(v,out,seen)
    return out
}
const call_of=(files:any[],name:string)=>flatten(files[0])
    .find(i=>i.constructor.name=='ArgumentsPostfix'&&i.expr?.name?.includes(name))

const TO_NUMBER=`c: class {
        to: cast number (x: c) => number { return 1; }
    }`

describe('check cast: 调用实参', () => {
    it('普通函数实参按形参类型绑定 cast', () => {
        const {files,scope}=run_to_check(`app: module {
    ${TO_NUMBER}
    f: number(x: number) { return x; }
    main: void() {
        var a: c = new c();
        var n: number = f(a);
    }
}`)
        expect(scope.global.error).toHaveLength(0)
        expect(call_of(files,'f').args[0].cast).toBe('cast@0')
    })

    it('重载优先选无需转换的候选', () => {
        const {files,scope}=run_to_check(`app: module {
    ${TO_NUMBER}
    f: number(x: c) { return 1; }
    f: number(x: number) { return 2; }
    main: void() {
        var a: c = new c();
        var n: number = f(a);
    }
}`)
        expect(scope.global.error).toHaveLength(0)
        expect(call_of(files,'f').args[0].cast).toBeFalsy()
    })

    it('重载没有精确匹配时按 cast 决议', () => {
        const {files,scope}=run_to_check(`app: module {
    ${TO_NUMBER}
    f: number(x: number) { return 1; }
    main: void() {
        var a: c = new c();
        var n: number = f(a);
    }
}`)
        expect(scope.global.error).toHaveLength(0)
        expect(call_of(files,'f').args[0].cast).toBe('cast@0')
    })

    it('构造函数实参绑定 cast', () => {
        const {files,scope}=run_to_check(`app: module {
    ${TO_NUMBER}
    d: class {
        constructor: void(x: number) { }
    }
    main: void() {
        var a: c = new c();
        var v: d = new d(a);
    }
}`)
        expect(scope.global.error).toHaveLength(0)
        expect(call_of(files,'d').args[0].cast).toBe('cast@0')
    })

    it('operation 实参绑定 cast', () => {
        const {scope,files}=run_to_check(`app: module {
    d: class {
        to: cast number (x: d) => number { return 1; }
    }
    c: class {
        add: operation '+' (x: c, y: number) => c { return x; }
    }
    main: void() {
        var a: c = new c();
        var b: d = new d();
        var r: c = a + b;
    }
}`)
        expect(scope.global.error).toHaveLength(0)
        const decl=(files[0].children[0] as any).children[2].commands.commands[2]
        expect((decl.value as any).oper).toBe('+@0')
        expect(decl.value.right.cast).toBe('cast@0')
    })

    it('没有可用 cast 时仍然报错', () => {
        const {scope}=run_to_check(`app: module {
    c: class { }
    f: number(x: number) { return 1; }
    main: void() {
        var a: c = new c();
        var n: number = f(a);
    }
}`)
        expect(scope.global.error.length).toBeGreaterThan(0)
    })
})

describe('check cast: 调用实参脱糖', () => {
    it('实参脱糖为 cast 调用', () => {
        const desugared=run_to_desugar(`app: module {
    ${TO_NUMBER}
    f: number(x: number) { return x; }
    main: void() {
        var a: c = new c();
        var n: number = f(a);
    }
}`) as any
        const call=call_of(desugared,'f')
        expect(call.args[0].constructor.name).toBe('ArgumentsPostfix')
        expect(call.args[0].expr.name).toBe('cast@0')
    })
})
