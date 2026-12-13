import {Token, TokenizerTool, TokenType} from './model'
import {matchBlockComment, matchLineComment} from './basic/comment'
import {matchChar, matchString} from './basic/string'
import {matchIdentifier} from './basic/identifier'
import {matchNumber} from './basic/number'
import {matchSAsmKeyword, matchSlangKeyword} from './basic/keyword'
export function lexer(type:'slang'|'sasm',filename:string,code:string):Token[]{
    let tokens:Token[]=[]
    let tokenizer=new TokenizerTool(filename,code)
    let token:Token|null=null
    while(true){
        if(tokenizer.peek()==null){
            tokens.push({
                type:TokenType.EOF,
                value:'',
                location:{
                    file:filename,
                    line:[tokenizer.line],
                    text:''
                }
            })
            break
        }
        token=matchLineComment(tokenizer)||matchBlockComment(tokenizer)||
        matchString(tokenizer)||matchChar(tokenizer)||matchNumber(tokenizer)||
        type=='slang'?matchSlangKeyword(tokenizer):matchSAsmKeyword(tokenizer)||matchIdentifier(tokenizer)
        if(token==null){
            tokenizer.logger.auto({
                level:'error',
                message:'未知字符',
                location:{
                    file:filename,
                    line:[tokenizer.line],
                    text:tokenizer.now_line()!
                }
            })
            break
        }
        tokens.push(token)
    }
    return tokens
}