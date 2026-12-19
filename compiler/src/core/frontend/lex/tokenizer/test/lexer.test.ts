import {describe, expect, test} from 'vitest'
import {TokenType} from '../model'
import {lexer} from '../lexer'

describe('分词器测试',()=>{
    test('正常情况',()=>{
        expect(lexer('test','public static')).toMatchObject([{
            type:TokenType.IDENTIFIER,
            value:'public'
        },{
            type:TokenType.IDENTIFIER,
            value:'static'
        },{
            type:TokenType.EOF
        }])
        expect(lexer('test','var a:number=0x00;\"abcde\"')).toMatchObject([
            {
                type:TokenType.IDENTIFIER,
                value:'var'
            },{
                type:TokenType.IDENTIFIER,
                value:'a'
            },{
                type:TokenType.SYMBOL,
                value:':'
            },{
                type:TokenType.IDENTIFIER,
                value:'number'
            },{
                type:TokenType.SYMBOL,
                value:'='
            },{
                type:TokenType.NUMBER,
                value:'0x00'
            },{
                type:TokenType.SYMBOL,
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