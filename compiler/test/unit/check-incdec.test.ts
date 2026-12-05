import {describe, expect, it} from 'vitest'
import {run_to_check} from '../helpers'

//++/-- 的左值约束([static.type]/2):内置路径要求操作数为 number 左值(引用);
//字面量与纯右值 ill-formed;重载路径不受限
const ok = (src: string) => run_to_check(src).scope.global.error.length === 0

describe('check incdec: 左值约束', () => {
    it('对字面量自增/自减 ill-formed', () => {
        expect(ok('app: module { main: void() { --5; } }')).toBe(false)
        expect(ok('app: module { main: void() { ++5; } }')).toBe(false)
        expect(ok('app: module { main: void() { var x: number = 5; x--; --5; } }')).toBe(false)
    })

    it('对纯右值表达式自增 ill-formed', () => {
        expect(ok('app: module { main: void() { (1+2)++; } }')).toBe(false)
        expect(ok('app: module { main: void() { var x: number = 1; (x+1)++; } }')).toBe(false)
    })

    it('number 左值(局部/数组元素)合法', () => {
        expect(ok('app: module { main: void() { var x: number = 1; x++; --x; } }')).toBe(true)
        expect(ok('app: module { main: void() { var a: number[] = [1,2]; a[0]++; } }')).toBe(true)
    })

    it('lambda 捕获的变量是合法左值', () => {
        expect(ok(`app: module {
    main: void() {
        var x: number = 1;
        var f: ()=>void = ()=>void { x++; };
        f();
    }
}`)).toBe(true)
    })
})

describe('check incdec: 重载路径', () => {
    it('类实例命中 ++ 重载时不要求左值', () => {
        expect(ok(`app: module {
    c: class {
        inc: operation '++' (x: c) => c { return x; }
    }
    main: void() {
        var a: c = new c();
        a++;
        ++a;
    }
}`)).toBe(true)
    })
})
