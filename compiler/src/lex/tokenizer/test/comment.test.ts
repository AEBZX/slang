import {afterEach, describe, test,expect} from 'vitest'
import {TokenType} from '../model'
import {matchBlockComment, matchLineComment} from '../lib/comment'
import {tokenizer} from './helper'
import {TokenizerTool} from '../util'
describe('分词器注释测试',()=>{
    describe('单行注释测试',()=>{
        test('正常情况',()=>{
            expect(matchLineComment(tokenizer('//单行注释'))).toMatchObject({
                type:TokenType.COMMENT,
                value:'//单行注释'
            })
            expect(matchLineComment(tokenizer('//单行注释\n'))).toMatchObject({
                type:TokenType.COMMENT,
                value:'//单行注释\n'
            })
        })
        test('不匹配情况',()=>{
            expect(matchLineComment(tokenizer('123456789'))).toBe(null)
            expect(matchLineComment(tokenizer('/'))).toBe(null)
        })
    })
    describe('多行注释测试',()=>{
        test('正常情况',()=>{
            expect(matchBlockComment(tokenizer('/*多行注释*/'))).toMatchObject({
                type:TokenType.COMMENT,
                value:'/*多行注释*/'
            })
            expect(matchBlockComment(tokenizer('/*多行注释\n*/'))).toMatchObject({
                type:TokenType.COMMENT,
                value:'/*多行注释\n*/'
            })
        })
        test('不匹配情况',()=>{
            expect(matchBlockComment(tokenizer('123456789'))).toBe(null)
        })
    })
})