import {describe, expect,test} from 'vitest'
import {tokenizer} from './helper'
import {matchSymbol} from '../lib/symbol'
import {TokenType} from '../model'

describe('分词器关键字测试',()=>{
    test('正常情况',()=>{
        expect(matchSymbol(tokenizer(':'))).toMatchObject({
            type:TokenType.SYMBOL,
            value:':'
        })
        expect(matchSymbol(tokenizer('='))).toMatchObject({
            type:TokenType.SYMBOL,
            value:'='
        })
    })
    test('不匹配情况',()=>{
        expect(matchSymbol(tokenizer('123456789'))).toBe(null)
        expect(matchSymbol(tokenizer('var123这个不应该被成功匹配'))).toBe(null)
    })
})