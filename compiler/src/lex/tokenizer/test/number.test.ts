import {describe, expect, test} from 'vitest'
import {matchNumber} from '../lib/number'
import {tokenizer} from './lexer.helper'
import {TokenType} from '../model'

describe('分词器数字测试',()=>{
    test('正常情况',()=>{
        expect(matchNumber(tokenizer('123456789'))).toMatchObject({
            type:TokenType.NUMBER,
            value:'123456789'
        })
        expect(matchNumber(tokenizer('123456789.123456789'))).toMatchObject({
            type:TokenType.NUMBER,
            value:'123456789.123456789'
        })
        expect(matchNumber(tokenizer('0xabcd'))).toMatchObject({
            type:TokenType.NUMBER,
            value:'0xabcd'
        })
        expect(matchNumber(tokenizer('0b10101010.101010'))).toMatchObject({
            type:TokenType.NUMBER,
            value:'0b10101010'
        })
    })
    test('不匹配情况',()=>{
        expect(matchNumber(tokenizer('abc'))).toBe(null)
    })
})