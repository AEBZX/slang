import {describe, expect,test} from 'vitest'
import {tokenizer} from '../helper/lexer.helper'
import {matchSlangKeyword} from '../../src/lex/tokenizer/basic/keyword'
import {TokenType} from '../../src/lex/tokenizer/model'

describe('分词器关键字测试',()=>{
    test('正常情况',()=>{
        expect(matchSlangKeyword(tokenizer('var'))).toMatchObject({
            type:TokenType.KEYWORD,
            value:'var'
        })
        expect(matchSlangKeyword(tokenizer('='))).toMatchObject({
            type:TokenType.KEYWORD,
            value:'='
        })
    })
    test('不匹配情况',()=>{
        expect(matchSlangKeyword(tokenizer('123456789'))).toBe(null)
        expect(matchSlangKeyword(tokenizer('var123这个不应该被成功匹配'))).toBe(null)
    })
})