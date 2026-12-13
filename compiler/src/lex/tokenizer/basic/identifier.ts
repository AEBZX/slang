import {Token, TokenizerTool, TokenType} from '../model'
import {matchRegex} from '../util'

export const IDENTIFIER_REGEX=/^[\p{XID_Start}$][\p{XID_Continue}$]*$/u
export function matchIdentifier(tool:TokenizerTool):Token|null{
    const data=matchRegex(IDENTIFIER_REGEX,tool)
    if(data==null)return null
    return {
        type: TokenType.IDENTIFIER,
        value: data,
        location: {
            file:tool.file,
            //标识符不会换行
            line:[tool.line],
            text:tool.now_line()!
        }
    }
}
