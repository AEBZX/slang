import {SourceLocation} from '../../../infrastructure/logger'

export enum TokenType{
    NUMBER,
    STRING,
    IDENTIFIER,
    COMMENT,
    SYMBOL,
    EOF
}
export interface Token{
    readonly type:TokenType
    readonly value:string
    readonly location:SourceLocation
}
export const LINE_COMMENT_START='//'
export const LINE_COMMENT_END='\n'
export const BLOCK_COMMENT_START='/*'
export const BLOCK_COMMENT_END='*/'
export const STRING_SYMBOL='"'
export const NUMBER_REGEX=/^(?:0[xX][0-9a-fA-F]*|0[oO][0-7]*|0[bB][01]*|\d+\.?\d*|\.\d+)$/
export const IDENTIFIER_REGEX=/^[\p{XID_Start}$_][\p{XID_Continue}$_]*$/u
export const SYMBOL_LIST=[
    '{','}','[',']','(',')',',',';','.','\\','"',
    '+','-','*','/','=','%','&','|','^','~','!','<','>','?',':','@','`','\'','#'
]