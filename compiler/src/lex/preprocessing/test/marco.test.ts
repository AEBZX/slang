import {describe,test,expect,vi} from 'vitest'
import {marcoDecode, marcoReplace} from '../marco'
import {LexLogger} from '../../model'
import {marco, token} from './helper'

describe('宏测试',()=>{
    describe('宏文件解析',()=>{
        test('正常情况',()=>{
            expect(marcoDecode('test.smarco','#marco_begin slang test\nabc\n#marco_end',
                new Map(),new LexLogger())).toMatchObject(new Map([['test',{
                    type:'slang',
                    text:'abc',}]]))
            expect(marcoDecode('test.smarco','#marco_begin sasm test\nabc\nanc\n#marco_end',
                new Map(),new LexLogger())).toMatchObject(new Map([['test',{
                    type:'sasm',
                    text:'abc\nanc',}]]))
        })
        test('炸了的情况',()=>{
            const logger=new LexLogger()
            const exit = process.exit
            const exitMock = vi.spyOn(process, 'exit').mockImplementation((code) => {
                throw new Error(`${code}`)
            })
            expect(()=>{
                marcoDecode('test.smarco','#marco_begin slang test\nabc',
                    new Map(),logger)
                logger.flush()
            }).toThrow('114514')
            expect(exitMock).toHaveBeenCalledWith(114514)
            process.exit = exit
        })
    })
    describe('宏文本替换',()=>{
        test('单次情况',()=>{
            expect(marcoReplace('test.sl',[token('$test')],
                new Map([['test',marco([token('abc')])]]),new LexLogger())).toMatchObject([token('abc')])
            expect(marcoReplace('test.sl',[token('$test'),token('$test')],
                new Map([['test',marco([token('abc')])]]),new LexLogger())).toMatchObject([token('abc'),token('abc')])
        })
        test('嵌套宏情况',()=>{
            expect(marcoReplace('test.sl',[token('$test')],
                new Map([['test',marco([token('$test2')])],['test2',marco([token('abc')])]]),new LexLogger())).toMatchObject([token('abc')])
            expect(marcoReplace('test.sl',[token('$test')],new Map(),new LexLogger())).toMatchObject([token('$test')])
        })
    })
})