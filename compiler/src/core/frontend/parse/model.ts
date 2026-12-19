import {Token, TokenType} from '../lex/tokenizer/model'
import {Diagnostic, Logger, SourceLocation} from '../../infrastructure/logger'
import {ASTNode} from '../ast/decl'
export type ASTFactory=(data:(Token|ASTNode)[])=>ASTNode
export type MatchResult={
    readonly name:string
    //按顺序访问
    readonly index:(Token|MatchResult)[]
    //按名字访问
    readonly key:Map<string,MatchResult>
}|null
export type GrammarParam=TokenType|string|Grammar
export interface Grammar{
    name:string
    readonly rules:GrammarParam[]
    error:boolean
    match(tool:ParseStream):MatchResult
}
export interface ParseStream{
    now_line():SourceLocation
    now():Token
    next():Token
    peek():Token
    backup():void
    restore():void
    clean():void
    logger:Logger
}