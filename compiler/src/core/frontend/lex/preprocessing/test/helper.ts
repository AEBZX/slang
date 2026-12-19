import {SLIB_START} from '../slib'
import {CompilerOption} from '../../../../infrastructure/compiler'
import {Token, TokenType} from '../../tokenizer/model'
import {MarcoData} from '../model'

export function buildSLib(symbol:string,mapping:Map<string,bigint>){
    let head:Buffer=Buffer.from(SLIB_START,'utf-8')
    const mapping_text:string[]=[]
    for(const [symbol,offset] of mapping)
        mapping_text.push(`${symbol} ${offset.toString()}`)
    const mapping_length=Buffer.byteLength(mapping_text.join('\n'),'utf-8')
    const symbol_length=Buffer.byteLength(symbol,'utf-8')
    let length=Buffer.alloc(8)
    length.writeUint32BE(mapping_length,0)
    length.writeUint32BE(symbol_length,4)
    return Buffer.concat([
        head,
        length,
        Buffer.from(mapping_text.join('\n'),'utf-8'),
        Buffer.from(symbol,'utf-8'),
        Buffer.alloc(16,0)
    ])
}
export function buildCompilerOption(slib:boolean,smarco:boolean,sasm:boolean):CompilerOption{
    return {
        optimize:'o0',
        mix_sMarco:smarco,
        mix_sAsm:sasm,
        mix_sLib:slib,
        build_lib:false,
        main_func:'main'
    }
}
export function token(text:string):Token{
    return {
        type:TokenType.IDENTIFIER,
        value:text,
        location:{
            file:'test',
            line:[1],
            text:text
        }
    }
}
export function marco(replace:Token[]):MarcoData{
    return {
        location:{
            line:[],
            file:'test',
            text:''
        },
        type:'slang',
        token:replace
    }
}