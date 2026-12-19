import {describe, test,expect,vi} from 'vitest'
import { matchString} from '../lib/string'
import {TokenType} from '../model'
import {tokenizer} from './helper'

describe('分词器字符串,字符测试',()=>{
    test('正常情况',()=>{
        expect(matchString(tokenizer('"我是字符串abc"\n'))).toMatchObject({
            type:TokenType.STRING,
            value:'"我是字符串abc"'
        })
        expect(matchString(tokenizer('"\\n"\n'))).toMatchObject({
            type:TokenType.STRING,
            value:"\"\\n\""
        })
    })
    test('不匹配情况',()=>{
        expect(matchString(tokenizer("'我是字符串'"))).toBe(null)
    })
    test('炸了的情况',()=>{
        //先重写proccess.exit
        const exit = process.exit
        const exitMock = vi.spyOn(process, 'exit').mockImplementation((code) => {
            throw new Error(`${code}`)
        })
        expect(() => {
            const tool=tokenizer('"我是没闭合的字符串')
            matchString(tool)
            tool.logger.flush()
        }).toThrow('114514')
        expect(exitMock).toHaveBeenCalledWith(114514)
        process.exit = exit
    })
})