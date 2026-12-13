import {Token, TokenizerTool, TokenType} from './model'
import {matchBlockComment, matchLineComment} from './lib/comment'
import {matchChar, matchString} from './lib/string'
import {matchIdentifier} from './lib/identifier'
import {matchNumber} from './lib/number'
import {matchSAsmKeyword, matchSlangKeyword} from './lib/keyword'
export function lexer(type:'slang'|'sasm',filename:string,code:string):Token[]{
    let tokens:Token[]=[]
    let tokenizer=new TokenizerTool(filename,code)
    let token:Token|null=null
    while(true){
        if(tokenizer.peek()==' '||tokenizer.peek()=='\t'||tokenizer.peek()=='\n'){
            tokenizer.next()
            continue
        }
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
        (()=>{
            token=matchLineComment(tokenizer)
            if(token!=null)return
            token=matchBlockComment(tokenizer)
            if(token!=null)return
            token=matchString(tokenizer)
            if(token!=null)return
            token=matchChar(tokenizer)
            if(token!=null)return
            token=matchNumber(tokenizer)
            if(token!=null)return
            token=type==='slang'?matchSlangKeyword(tokenizer):matchSAsmKeyword(tokenizer)
            if(token!=null)return
            token=matchIdentifier(tokenizer)
            if(token!=null)return
            token=null
        })()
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