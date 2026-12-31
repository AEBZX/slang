import {SourceLocation} from '../../../infrastructure/logger'
import {Token} from '../tokenizer/model'

export interface OriginalMarcoData{
    readonly type:'slang'|'sasm',
    readonly text:string,
    readonly location:SourceLocation
}
export type OriginalMarco=Map<string,OriginalMarcoData>
export interface MarcoData{
    readonly type:'slang'|'sasm',
    readonly token:Token[],
    readonly location:SourceLocation
}
export type Marco=Map<string,MarcoData>
export interface SLibData{
    readonly lib:Buffer,
    readonly symbol:Token[],
    readonly mapping:Map<string,bigint>
}