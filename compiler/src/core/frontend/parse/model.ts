//可选,顺序,重复,调用,占用,或
import {Token, TokenType} from '../lex/tokenizer/model'
import {Diagnostic, Logger, SourceLocation} from '../../infrastructure/logger'
import {ASTNode} from '../ast/decl'
export type ASTFactory=(data:(Token|ASTNode)[])=>ASTNode
export type MatchResult={
    success:true
    data:(Token|ASTNode)[]
}|{
    success:false
    error:Diagnostic[]
}
export type BuildResult={
    success:true
    data:ASTNode|((Token|ASTNode)[])
}|{
    success:false
    error:Diagnostic[]
}
export interface Grammar{
    readonly rules:(Grammar|TokenType|string)[]
    match(tool:ParseStream):MatchResult
    build(result:MatchResult,tool:ParseStream):BuildResult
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