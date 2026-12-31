import {SLibData} from './model'
import {code} from 'rolldown/filter'
import {LexLogger} from '../util'
import {lexer} from '../tokenizer/lexer'
import {TokenType} from '../tokenizer/model'
//slib只释放定义和映射表
export const SLIB_START = 'SLIB'
const SLIB_START_SIZE=Buffer.byteLength(SLIB_START,'utf8')
function mappingDecode(mapping:string){
    let ret:Map<string,bigint>=new Map()
    for(const line of mapping.split('\n')){
        const [symbol,offset]=line.split(' ')
        ret.set(symbol,BigInt(offset))
    }
    return ret
}
export function slibDecode(filename:string,slib:Buffer, logger:LexLogger):SLibData{
    if(slib.length<SLIB_START_SIZE){
        logger.auto({
            level:'error',
            message:`不是合法的slib文件:长度不足容纳头标识${SLIB_START}`,
            location:{
                file:'slib',
                line:[],
                text:'is a buffer'
            }
        })
        return {lib:Buffer.alloc(0),symbol:[],mapping: new Map()}
    }
    const HEADER=slib.toString('utf-8',0,Buffer.byteLength(SLIB_START,'utf8'))
    if(HEADER!==SLIB_START){
        logger.auto({
            level:'error',
            message:`不是合法的slib文件:不以${SLIB_START}为头`,
            location:{
                file:filename,
                line:[],
                text:'is a buffer'
            }
        })
        return {lib:Buffer.alloc(0),symbol:[],mapping: new Map()}
    }
    const mapping_length=slib.readUint32BE(SLIB_START_SIZE)
    const symbol_length=slib.readUint32BE(SLIB_START_SIZE+4)
    const mapping_start=SLIB_START_SIZE+8
    const symbol_start=mapping_start+mapping_length
    const code_start=symbol_start+symbol_length
    const mapping=slib.subarray(mapping_start,symbol_start).toString('utf-8')
    const symbol=lexer(filename,slib.subarray(symbol_start,code_start).toString('utf-8'))
        .filter(token=>token.type!=TokenType.EOF&&token.type!=TokenType.COMMENT)
    const code=slib.subarray(code_start,slib.length)
    return {
        lib:code,
        symbol,
        mapping:mappingDecode(mapping)
    }
}