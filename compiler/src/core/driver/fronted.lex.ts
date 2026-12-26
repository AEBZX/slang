import {lexer} from '../frontend/lex/tokenizer/lexer'
import {LexResult} from '../frontend/lex/model'
import {filter} from '../frontend/lex/preprocessing/filter'
import {marcoDecode, marcoReplace} from '../frontend/lex/preprocessing/marco'
import {slibDecode} from '../frontend/lex/preprocessing/slib'
import {CompilerOption} from '../infrastructure/compiler'
import {Token, TokenType} from '../frontend/lex/tokenizer/model'
import {Marco, OriginalMarco, SLibData} from '../frontend/lex/preprocessing/model'
import {LexLogger} from '../frontend/lex/util'
export function LexDriver(option:CompilerOption,file:Map<string,string|Buffer>):LexResult{
    //遍历替换\r\n为\n
    for(const [filename,content] of file)
        if(typeof content=='string')
            file.set(filename,content.replaceAll('\r\n','\n'))
    const logger=new LexLogger()
    const data=filter(option,file,logger)
    const slang_source:Map<string,Token[]>=new Map()
    const sasm_source:Map<string,Token[]>=new Map()
    const slib_data:Map<string,SLibData>=new Map()
    for(const [filename,content] of data.slang_source)
        slang_source.set(filename,lexer(filename,content))
    for(const [filename,content] of data.sAsm_source)
        sasm_source.set(filename,lexer(filename,content))
    for(const [filename,content] of data.sLib_source)
        slib_data.set(filename,slibDecode(filename,content,logger))
    //宏替换操作
    const marco_data:Marco=new Map()
    {
        let original_marco:OriginalMarco=new Map()
        for(const [filename,content] of data.sMarco_source)
            original_marco=marcoDecode(filename,content,original_marco,logger)
        for(const [name,data] of original_marco)
            marco_data.set(name,{
                type:data.type,
                location:data.location,
                token:lexer(data.location.file,data.text)
            })
    }
    for(const [filename,content] of slang_source)
        slang_source.set(filename,marcoReplace(filename,content,marco_data,logger))
    for(const [filename,content] of sasm_source)
        sasm_source.set(filename,marcoReplace(filename,content,marco_data,logger))
    //去除EOF和注释
    for(const [filename,content] of slang_source)
        slang_source.set(filename,content.filter(token=>token.type!=TokenType.EOF&&token.type!=TokenType.COMMENT))
    for(const [filename,content] of sasm_source)
        sasm_source.set(filename,content.filter(token=>token.type!=TokenType.EOF&&token.type!=TokenType.COMMENT))
    logger.flush()
    return {
        slang_source,
        sasm_source,
        slib_data
    }
}
