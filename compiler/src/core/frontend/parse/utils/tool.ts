import { Logger, SourceLocation } from '../../../infrastructure/logger'
import { Token } from '../../lex/tokenizer/model'
import {ParseStream} from '../model'
import {ParseError, ParseLogger} from './logger'

export class ParseTool implements ParseStream{
    token_list:Token[]
    index:number=0
    _backup:number[]=[]
    constructor(token_list:Token[]) {
        this.token_list=token_list
    }
    logger:ParseLogger=new ParseLogger()
    now_line(): SourceLocation {
        return this.now().location
    }
    now(): Token {
        return this.token_list[this.index]
    }
    next(): Token {
        return this.token_list[this.index++]
    }
    peek(): Token {
        return this.token_list[this.index + 1]
    }
    backup(): void {
        this._backup.push(this.index)
    }
    restore(): void {
        if (this._backup.length > 0)
            this.index = this._backup.pop()!
    }
    clean(): void {
        if(this._backup.length>0)
            this._backup.pop()
    }
}
export function ToolError(tool:ParseStream,error:boolean){
    if(error)tool.logger.auto(ParseError(tool.now_line(),tool.now()?.value??''))
}