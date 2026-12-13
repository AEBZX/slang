import {describe, expect, test} from 'vitest'
import {TokenType} from '../../src/lex/tokenizer/model'
import tokenizer from '../../src/lex/tokenizer'

describe('分词器测试',()=>{
    test('正常情况',()=>{
        expect(tokenizer.slang('test','public static')).toMatchObject([{
            type:TokenType.KEYWORD,
            value:'public'
        },{
            type:TokenType.KEYWORD,
            value:'static'
        },{
            type:TokenType.EOF
        }])
        expect(tokenizer.slang('test','var a:number=0x00;\"abcde\"')).toMatchObject([
            {
                type:TokenType.KEYWORD,
                value:'var'
            },{
                type:TokenType.IDENTIFIER,
                value:'a'
            },{
                type:TokenType.KEYWORD,
                value:':'
            },{
                type:TokenType.KEYWORD,
                value:'number'
            },{
                type:TokenType.KEYWORD,
                value:'='
            },{
                type:TokenType.NUMBER,
                value:'0x00'
            },{
                type:TokenType.KEYWORD,
                value:';'
            },{
                type:TokenType.STRING,
                value:'\"abcde\"'
            },{
                type:TokenType.EOF
            }
        ])
    })
})