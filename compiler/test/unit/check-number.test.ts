import {describe, expect, it} from 'vitest'
import {run_to_check} from '../helpers'

const errors=(src:string):string[]=>{
    try{
        const {scope}=run_to_check(src)
        return scope.global.error
    }catch(e:any){
        return String(e.message).split('\n').slice(1)
    }
}

describe('check number: 字面量', () => {
    it('整数合法', () => {
        expect(errors('app: module { main: void() { var x: number = 1; } }')).toHaveLength(0)
    })

    it('小数报错而不是截断', () => {
        expect(errors('app: module { main: void() { var x: number = 1.5; } }')
            .some(e=>e.includes('不支持小数'))).toBe(true)
    })

    it('指数报错', () => {
        expect(errors('app: module { main: void() { var x: number = 1e3; } }')
            .some(e=>e.includes('不支持小数或指数'))).toBe(true)
    })
})
