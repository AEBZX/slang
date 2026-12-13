import {Token, TokenizerTool, TokenType} from '../model'
import {matchRegex} from '../util'

export const NUMBER_REGEX=/^(?:0[xX][0-9a-fA-F]*|0[oO][0-7]*|0[bB][01]*|\d+\.?\d*|\.\d+)$/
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
