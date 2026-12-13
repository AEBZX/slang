import {describe, expect, test} from 'vitest'
import {TokenType} from '../../src/lex/tokenizer/model'
import {tokenizer} from '../helper/lexer.helper'
import {matchIdentifier} from '../../src/lex/tokenizer/basic/identifier'

describe('分词器标识符测试',()=>{
    test('理想情况',()=>{
        expect(matchIdentifier(tokenizer('abc'))).toMatchObject({
            type:TokenType.IDENTIFIER,
            value:'abc'
        })
        expect(matchIdentifier(tokenizer('我是中文标识符'))).toMatchObject({
            type:TokenType.IDENTIFIER,
            value:'我是中文标识符'
        })
    })
    test('正常情况',()=>{
        expect(matchIdentifier(tokenizer('$abc;之后的不该被匹配'))).toMatchObject({
            type:TokenType.IDENTIFIER,
            value:'$abc'
        })
        expect(matchIdentifier(tokenizer('$abc123.....之后的不该被匹配'))).toMatchObject({
            type:TokenType.IDENTIFIER,
            value:'$abc123'
        })
    })
    test('不匹配情况',()=>{
        expect(matchIdentifier(tokenizer('123456789'))).toBe(null)
        expect(matchIdentifier(tokenizer('*这之后应该不会被匹配'))).toBe(null)
    })
})