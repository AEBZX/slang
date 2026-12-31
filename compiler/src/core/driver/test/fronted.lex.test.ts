import {describe, expect, test, vi} from 'vitest'
import {LexDriver} from '../fronted.lex'
import {CompilerOption} from '../../infrastructure/compiler'
import {Token, TokenType} from '../../frontend/lex/tokenizer/model'
import {buildSLib} from '../../frontend/lex/preprocessing/test/helper'

function buildOption(override:Partial<CompilerOption>={}):CompilerOption{
    return {
        optimize:'o0',
        mix_sAsm:true,
        mix_sMarco:true,
        mix_sLib:true,
        build_lib:false,
        main_func:'main',
        ...override
    }
}

function tokenShape(tokens:readonly Token[]){
    return tokens.map(({type,value})=>({type,value}))
}

function mockExit(){
    return vi.spyOn(process,'exit').mockImplementation((code)=>{
        throw new Error(`${code}`)
    })
}

describe('LexDriver 集成测试',()=>{
    test('空输入返回三张空表',()=>{
        expect(LexDriver(buildOption(),new Map<string,string|Buffer>())).toMatchObject({
            slang_source:new Map(),
            sasm_source:new Map(),
            slib_data:new Map()
        })
    })

    describe('文件筛选',()=>{
        const files=new Map<string,string|Buffer>([
            ['main.sl','var a=1;'],
            ['main.sasm','push r0'],
            ['macro.smarco','#marco_begin slang def\nx\n#marco_end'],
            ['native.slib',buildSLib('x',new Map([['x',BigInt(0)]]))],
            ['readme.md','ignored']
        ])

        test('混合选项关闭时只分析 slang 源文件',()=>{
            const result=LexDriver(buildOption({
                mix_sAsm:false,
                mix_sMarco:false,
                mix_sLib:false
            }),files)
            expect([...result.slang_source.keys()]).toMatchObject(['main.sl'])
            expect(result.sasm_source.size).toBe(0)
            expect(result.slib_data.size).toBe(0)
        })

        test('混合选项开启时四类文件各归其位',()=>{
            const result=LexDriver(buildOption(),files)
            expect([...result.slang_source.keys()]).toMatchObject(['main.sl'])
            expect([...result.sasm_source.keys()]).toMatchObject(['main.sasm'])
            expect([...result.slib_data.keys()]).toMatchObject(['native.slib'])
            expect(tokenShape(result.sasm_source.get('main.sasm')!)).toMatchObject([
                {type:TokenType.IDENTIFIER,value:'push'},
                {type:TokenType.IDENTIFIER,value:'r0'}
            ])
        })
    })

    describe('源码分词',()=>{
        test('多行CRLF源码行文本不残留\\r',()=>{
            const result=LexDriver(buildOption(),new Map<string,string|Buffer>([
                ['main.sl','var a=1;\r\nvar b=2;\r\nvar c=3;\r\n']
            ]))
            const texts=[...result.slang_source.get('main.sl')!].map(token=>token.location.text)
            expect(texts.length).toBeGreaterThan(0)
            for(const text of texts)
                expect(text.includes('\r')).toBe(false)
        })

        test('slang分词',()=>{
            const result=LexDriver(buildOption(),new Map<string,string|Buffer>([
                ['main.sl','var a=1;a="abc"']
            ]))
            expect(tokenShape(result.slang_source.get('main.sl')!)).toMatchObject([
                {type:TokenType.IDENTIFIER,value:'var'},
                {type:TokenType.IDENTIFIER,value:'a'},
                {type:TokenType.SYMBOL,value:'='},
                {type:TokenType.NUMBER,value:'1'},
                {type:TokenType.SYMBOL,value:';'},
                {type:TokenType.IDENTIFIER,value:'a'},
                {type:TokenType.SYMBOL,value:'='},
                {type:TokenType.STRING,value:'"abc"'}
            ])
        })

        test('sasm 源文件独立分词',()=>{
            const result=LexDriver(buildOption(),new Map<string,string|Buffer>([
                ['main.sasm','push r0\nadd r1']
            ]))
            expect(result.slang_source.size).toBe(0)
            expect(tokenShape(result.sasm_source.get('main.sasm')!)).toMatchObject([
                {type:TokenType.IDENTIFIER,value:'push'},
                {type:TokenType.IDENTIFIER,value:'r0'},
                {type:TokenType.IDENTIFIER,value:'add'},
                {type:TokenType.IDENTIFIER,value:'r1'}
            ])
        })
    })

    describe('宏展开',()=>{
        test('slang 宏在源文件中展开且宏体 EOF 被清除',()=>{
            const result=LexDriver(buildOption(),new Map<string,string|Buffer>([
                ['macro.smarco','#marco_begin slang def\nx=0x1;\n#marco_end'],
                ['main.sl','$def']
            ]))
            expect(tokenShape(result.slang_source.get('main.sl')!)).toMatchObject([
                {type:TokenType.IDENTIFIER,value:'x'},
                {type:TokenType.SYMBOL,value:'='},
                {type:TokenType.NUMBER,value:'0x1'},
                {type:TokenType.SYMBOL,value:';'}
            ])
        })

        test('宏按目标文件类型隔离',()=>{
            const source='$only_sasm $only_slang'
            const result=LexDriver(buildOption(),new Map<string,string|Buffer>([
                ['macro.smarco','#marco_begin sasm only_sasm\npush r0\n#marco_end\n#marco_begin slang only_slang\nvar a=1;\n#marco_end'],
                ['main.sl',source],
                ['main.sasm',source]
            ]))
            expect(tokenShape(result.slang_source.get('main.sl')!).map(token=>token.value)).toMatchObject([
                '$only_sasm','var','a','=','1',';'
            ])
            expect(tokenShape(result.sasm_source.get('main.sasm')!).map(token=>token.value)).toMatchObject([
                'push','r0','$only_slang'
            ])
        })

        test('跨宏文件累积并递归展开嵌套宏',()=>{
            const result=LexDriver(buildOption(),new Map<string,string|Buffer>([
                ['a.smarco','#marco_begin slang outer\n$inner\n#marco_end'],
                ['b.smarco','#marco_begin slang inner\n123\n#marco_end'],
                ['main.sl','$outer $inner']
            ]))
            expect(tokenShape(result.slang_source.get('main.sl')!)).toMatchObject([
                {type:TokenType.NUMBER,value:'123'},
                {type:TokenType.NUMBER,value:'123'}
            ])
        })

        test('相同输入重复调用结果一致',()=>{
            const files=new Map<string,string|Buffer>([
                ['macro.smarco','#marco_begin slang def\n1+2\n#marco_end'],
                ['main.sl','$def']
            ])
            expect(LexDriver(buildOption(),files)).toStrictEqual(LexDriver(buildOption(),files))
        })
    })

    describe('库文件解码',()=>{
        test('slib 解码为符号表与代码段',()=>{
            const mapping=new Map<string,bigint>([['add',BigInt(0)],['sub',BigInt(16)]])
            const result=LexDriver(buildOption(),new Map<string,string|Buffer>([
                ['native.slib',buildSLib('add',mapping)]
            ]))
            expect(result.slib_data.get('native.slib')).toMatchObject({
                lib:Buffer.alloc(16,0),
                symbol:[{type:TokenType.IDENTIFIER,value:'add'}],
                mapping
            })
        })

        test('损坏的 slib 触发错误',()=>{
            const exit=process.exit
            const exitMock=mockExit()
            expect(()=>LexDriver(buildOption(),new Map<string,string|Buffer>([
                ['native.slib',Buffer.alloc(0)]
            ]))).toThrow('114514')
            expect(exitMock).toHaveBeenCalledWith(114514)
            process.exit=exit
        })
    })

    describe('错误传播',()=>{
        test('文本文件类型不符时中止',()=>{
            const exit=process.exit
            const log=console.log
            console.log=vi.fn()
            const exitMock=mockExit()
            expect(()=>LexDriver(buildOption(),new Map<string,string|Buffer>([
                ['main.sl',Buffer.from('x')]
            ]))).toThrow('114514')
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('main.sl不是文本文件'))
            expect(exitMock).toHaveBeenCalledWith(114514)
            process.exit=exit
            console.log=log
        })

        test('未结束的宏定义中止',()=>{
            const exit=process.exit
            const exitMock=mockExit()
            expect(()=>LexDriver(buildOption(),new Map<string,string|Buffer>([
                ['broken.smarco','#marco_begin slang def\nx']
            ]))).toThrow('114514')
            expect(exitMock).toHaveBeenCalledWith(114514)
            process.exit=exit
        })
    })
})
