import {Token} from './tokenizer/model'
import {SLibData} from './preprocessing/model'

export interface LexResult{
    readonly slang_source:Map<string,Token[]>
    readonly sasm_source:Map<string,Token[]>
    readonly slib_data:Map<string,SLibData>
}