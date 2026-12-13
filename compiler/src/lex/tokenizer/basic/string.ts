import {Token, TokenizerTool, TokenType} from '../model'

const STRING_SYMBOL='"'
const CHAR_SYMBOL='\''
export function matchString(tool:TokenizerTool):Token|null{
    if(tool.peek()!=STRING_SYMBOL)return null
    let data=STRING_SYMBOL
    //必须在这之后在next,不然会串行
    tool.next()
    //是否结束符可以结束,转义
    while(true){
        if(tool.peek()==null||tool.peek()=='\n')
            tool.logger.auto({
                level:'error',
                message:'字符串未闭合',
                location:{
                    file:tool.file,
                    line:[tool.line],
                    text:data
                }
            })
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
export function matchChar(tool:TokenizerTool):Token|null {
    if (tool.peek() != CHAR_SYMBOL) return null
    let data = CHAR_SYMBOL
    tool.next()
    if (tool.peek() == null || tool.peek() == '\n')
        tool.logger.auto({
            level: 'error',
            message: '字符未闭合',
            location: {
                file: tool.file,
                line: [tool.line],
                text: data
            }
        })
    data+=tool.peek()
    if(tool.peek()=='\\'){
        tool.next()
        data+=tool.peek()
    }
    tool.next()
    if (tool.peek() != CHAR_SYMBOL)
        tool.logger.auto({
            level: 'error',
            message: '字符未闭合',
            location: {
                file: tool.file,
                line: [tool.line],
                text: data
            }
        })
    data+=CHAR_SYMBOL
    tool.next()
    return {
        type: TokenType.CHAR,
        value: data,
        location: {
            file:tool.file,
            line:[tool.line],
            text:tool.now_line()!
        }
    }
}