import {Token, TokenizerTool, TokenType} from '../model'
import {matchStr} from '../util'
const line_comment_start='//'
const line_comment_end='\n'
const block_comment_start='/*'
const block_comment_end='*/'
export function isLineComment(tool:TokenizerTool){
    return matchStr(line_comment_start,tool)
}
export function isBlockComment(tool:TokenizerTool){
    return matchStr(block_comment_start,tool)
}
export function matchLineComment(tool:TokenizerTool):Token|null{
    if(!isLineComment(tool))return null
    //这里直接写是因为消费这个绝对不换行
    let line:Set<number>=new Set<number>([tool.line])
    let line_data:string[]=[]
    let data=line_comment_start
    while(true){
        //在这之前就得加line不然换行容易丢
        line.add(tool.line)
        if(tool.peek()=='\n')
            line_data.push(tool.now_line()!)
        if(tool.now_line()!=null)
        if(matchStr(line_comment_end,tool)){
            data+=line_comment_end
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
export function matchBlockComment(tool:TokenizerTool):Token|null{
    if(!isBlockComment(tool))return null
    let line:Set<number>=new Set<number>([tool.line])
    let line_data:string[]=[]
    let data=block_comment_start
    while(true){
        line.add(tool.line)
        if(tool.peek()=='\n')
            line_data.push(tool.now_line()!)
        if(matchStr(block_comment_end,tool)){
            data+=block_comment_end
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