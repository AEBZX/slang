import {describe, test,expect,vi} from 'vitest'
import {matchChar, matchString} from '../../src/lex/tokenizer/basic/string'
import {TokenType} from '../../src/lex/tokenizer/model'
import {tokenizer} from '../helper/lexer.helper'

describe('分词器字符串,字符测试',()=>{
    test('正常情况',()=>{
        expect(matchString(tokenizer('"我是字符串"'))).toMatchObject({
            type:TokenType.STRING,
            value:'"我是字符串"'
        })
        expect(matchChar(tokenizer("'a'"))).toMatchObject({
            type:TokenType.CHAR,
            value:"'a'"
        })
        expect(matchChar(tokenizer("'\\n'"))).toMatchObject({
            type:TokenType.CHAR,
            value:"'\\n'"
        })
        expect(matchString(tokenizer("\"\\n\""))).toMatchObject({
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
        expect(() => matchString(tokenizer('"我是没闭合的字符串'))).toThrow('114514')
        expect(() => matchChar(tokenizer('\'我没闭合'))).toThrow('114514')
        expect(exitMock).toHaveBeenCalledWith(114514)
        process.exit = exit
    })
})