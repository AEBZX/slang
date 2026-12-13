import {SourceLocation} from '../../infrastructure/logger'

export interface MarcoData{
    type:'slang'|'sasm',
    text:string,
    location:SourceLocation
}
export type Marco=Map<string,MarcoData>