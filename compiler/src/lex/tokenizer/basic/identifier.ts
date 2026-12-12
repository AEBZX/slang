import {Token, TokenizerTool, TokenType} from '../model'
import {matchRegex} from '../util'

const IDENTIFIER_CHAR=/^[\p{XID_Start}$][\p{XID_Continue}$]*$/u
export function matchIdentifier(tool:TokenizerTool):Token|null{
    const data=matchRegex(IDENTIFIER_CHAR,tool)
    if(data==null)return null
    return {
        type: TokenType.IDENTIFIER,
        value: data,
        location: {
            file:tool.file,
            //标识符不会换行
            line:[tool.line],
            text:data
        }
    }
}
