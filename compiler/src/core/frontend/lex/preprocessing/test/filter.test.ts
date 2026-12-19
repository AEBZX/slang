import {describe, expect, test, vi} from 'vitest'
import {filter} from '../filter'
import {buildCompilerOption} from './helper'

import {LexLogger} from '../../util'

describe('预处理文件筛选测试',()=>{
    test('无关文件筛选',()=>{
        expect(filter(buildCompilerOption(true,true,true),new Map<string,string|Buffer>([
            ['test.sl',''],
            ['我应该被忽略.js','']
        ]),new LexLogger())).toMatchObject({
            slang_source:new Map<string,string>([['test.sl','']])
        })
    })
    test('smarco,sasm,slib被条件忽略',()=>{
        expect(filter(buildCompilerOption(false,false,false),new Map<string,string|Buffer>([
            ['test.sl',''],
            ['test.sasm',''],
            ['test.slib',''],
            ['test.smarco',Buffer.alloc(1)],
        ]),new LexLogger())).toMatchObject({
            slang_source:new Map<string,string>([['test.sl','']]),
        })
    })
    test('sasm被条件忽略',()=>{
        expect(filter(buildCompilerOption(true,false,false),new Map<string,string|Buffer>([
            ['test.sl',''],
            ['test.sasm',''],
            ['test.slib',Buffer.alloc(1,0)],
        ]),new LexLogger())).toMatchObject({
            slang_source:new Map<string,string>([['test.sl','']]),
            sLib_source:new Map<string,Buffer>([['test.slib',Buffer.alloc(1,0)]])
        })
    })
    test('slib被条件忽略',()=>{
        expect(filter(buildCompilerOption(true,true,false),new Map<string,string|Buffer>([
            ['test.sl',''],
            ['test.slib',Buffer.alloc(1,0)],
        ]),new LexLogger())).toMatchObject({
            slang_source:new Map<string,string>([['test.sl','']]),
        })
    })
    test('smacro被条件忽略',()=>{
        expect(filter(buildCompilerOption(false,true,true),new Map<string,string|Buffer>([
            ['test.sl',''],
            ['test.smarco',''],
        ]),new LexLogger())).toMatchObject({
            slang_source:new Map<string,string>([['test.sl','']])
        })
    })
    test('文件不符合条件炸',()=>{
        const exit = process.exit
        const exitMock = vi.spyOn(process, 'exit').mockImplementation((code) => {
            throw new Error(`${code}`)
        })
        const logger=new LexLogger()
        expect(()=>{
            filter(buildCompilerOption(true,true,true),new Map<string,string|Buffer>([
                ['test.sl',''],
                ['test.sasm',''],
                ['test.slib',''],
                ['test.smarco',Buffer.alloc(1)],
            ]),logger)
            logger.flush()
        }).toThrow('114514')
        expect(exitMock).toHaveBeenCalledWith(114514)
        process.exit = exit
    })
})