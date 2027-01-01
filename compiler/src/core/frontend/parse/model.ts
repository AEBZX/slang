import {Token, TokenType} from '../lex/tokenizer/model'
import {Logger, SourceLocation} from '../../infrastructure/logger'
import {ASTNode, SAsmASTNode, SAsmFile, SlangASTNode, SlangFile} from '../ast/decl'
import {ParseLogger} from './utils/logger'

export type ASTFactory=(data:MatchResult,logger:ParseLogger,build:(result:MatchResult)=>ASTNode|null)=>ASTNode|null
export type SlangASTFactory=(data:MatchResult,logger:ParseLogger,build:(result:MatchResult)=>ASTNode|null)=>SlangASTNode|null
export type SAsmASTFactory=(data:MatchResult,logger:ParseLogger,build:(result:MatchResult)=>ASTNode|null)=>SAsmASTNode|null
export type MatchResult={
    readonly name:string
    alias:string
    readonly data:Token|null
    readonly token:Map<string,Token>
    readonly child:Map<string,MatchResult>
}|null
export type GrammarParam=TokenType|string|Grammar
export interface Grammar{
    name:string
    readonly rules:GrammarParam[]
    error:boolean
    match(tool:ParseStream):MatchResult
}
export interface ParseStream{
    index:number
    error_suppressed?:boolean
    now_line():SourceLocation
    now():Token
    next():Token
    peek():Token
    backup():void
    restore():void
    clean():void
    logger:Logger
}
export interface Factory{
    EntrySet(factory:ASTFactory):Factory
    Register(name:string,factory:ASTFactory):Factory
    Build(data:MatchResult):ASTNode|null
}
export type ParseResult={
    readonly slang_ast:SlangFile[]
    readonly sasm_ast:SAsmFile[]
    readonly slib_symbol:SlangFile[]
}