import {describe,test,vi,expect} from 'vitest'
import {slibDecode} from '../slib'
import {buildSLib} from './helper'

import {LexLogger} from '../../util'

describe('slib解析测试',()=>{
    test('正常情况',()=>{
        expect(slibDecode('test.slib',buildSLib('abc',new Map([['abc',BigInt(0)]])),new LexLogger())).toMatchObject({
            lib:Buffer.alloc(16,0),
            symbol:'abc',
            mapping:new Map([['abc',BigInt(0)]])
        })
        expect(slibDecode('test.slib',buildSLib('abc',new Map([['abc',BigInt(0)],['def',BigInt(16)]])),new LexLogger())).toMatchObject({
            lib:Buffer.alloc(16,0),
            symbol:'abc',
            mapping:new Map([['abc',BigInt(0)],['def',BigInt(16)]])
        })
    })
    test('炸了的情况',()=>{
        const exit = process.exit
        const exitMock = vi.spyOn(process, 'exit').mockImplementation((code) => {
            throw new Error(`${code}`)
        })
        expect(()=>{
            const logger = new LexLogger()
            slibDecode('test.slib',Buffer.alloc(0),logger)
            logger.flush()
        }).toThrow('114514')
        expect(exitMock).toHaveBeenCalledWith(114514)
        process.exit = exit
    })
})