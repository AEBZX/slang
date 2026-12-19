import {NUMBER_REGEX, Token, TokenType} from '../model'
import {matchRegex, TokenizerTool} from '../util'

export function matchNumber(tool:TokenizerTool):Token|null{
    const data=matchRegex(NUMBER_REGEX,tool)
    if(data==null)return null
    return {
        type: TokenType.NUMBER,
        value: data,
        location: {
            file:tool.file,
            line:[tool.line],
            text:tool.now_line()!
        }
    }
}
