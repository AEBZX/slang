import {STRING_SYMBOL, Token, TokenType} from '../model'
import {TokenizerTool} from '../util'

export function matchString(tool:TokenizerTool):Token|null{
    if(tool.peek()!=STRING_SYMBOL)return null
    let data=STRING_SYMBOL
    //必须在这之后在next,不然会串行
    tool.next()
    while(true){
        if(tool.peek()==null||tool.peek()=='\n'){
            tool.logger.auto({
                level:'error',
                message:'字符串未闭合',
                location:{
                    file:tool.file,
                    line:[tool.line],
                    text:data
                }
            })
            return null
        }
        data+=tool.peek()
        if(tool.peek()=='\\'){
            tool.next()
            data+=tool.peek()
            tool.next()
            data+=tool.peek()
        }
        if(tool.peek()==STRING_SYMBOL){
            tool.next()
            return {
                type: TokenType.STRING,
                value: data,
                location: {
                    file:tool.file,
                    line:[tool.line],
                    text:tool.now_line()!
                }
            }
        }
        tool.next()
    }
}