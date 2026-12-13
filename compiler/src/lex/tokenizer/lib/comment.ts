import {Token, TokenizerTool, TokenType} from '../model'
import {matchStr} from '../util'
const LINE_COMMENT_START='//'
const LINE_COMMENT_END='\n'
const BLOCK_COMMENT_START='/*'
const BLOCK_COMMENT_END='*/'
export function isLineComment(tool:TokenizerTool){
    return matchStr(LINE_COMMENT_START,tool)
}
export function isBlockComment(tool:TokenizerTool){
    return matchStr(BLOCK_COMMENT_START,tool)
}
export function matchLineComment(tool:TokenizerTool):Token|null{
    if(!isLineComment(tool))return null
    //这里直接写是因为消费这个绝对不换行
    const line:number=tool.line
    const line_data:string=tool.now_line()!
    let data=LINE_COMMENT_START
    while(true){
        if(tool.peek()==null)break
        if(matchStr(LINE_COMMENT_END,tool)){
            data+=LINE_COMMENT_END
            tool.next()
            break
        }
        if(tool.peek()==null)break
        data+=tool.peek()
        tool.next()
    }
    return {
        type: TokenType.COMMENT,
        value: data,
        location: {
            file:tool.file,
            line:[line],
            text:line_data
        }
    }
}
export function matchBlockComment(tool:TokenizerTool):Token|null{
    if(!isBlockComment(tool))return null
    let line:Set<number>=new Set<number>([tool.line])
    let line_data:string[]=[]
    let data=BLOCK_COMMENT_START
    while(true){
        line.add(tool.line)
        if(tool.peek()=='\n')
            line_data.push(tool.now_line()!)
        if(matchStr(BLOCK_COMMENT_END,tool)){
            data+=BLOCK_COMMENT_END
            break
        }
        if(tool.peek()==null)break
        data+=tool.peek()
        tool.next()
    }
    return {
        type: TokenType.COMMENT,
        value: data,
        location: {
            file:tool.file,
            line:[...line],
            text:line_data.join('\n')
        }
    }
}