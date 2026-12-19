import {SYMBOL_LIST, Token, TokenType} from '../model'
import {matchStr, TokenizerTool} from '../util'

export function matchSymbol(tool:TokenizerTool):Token|null{
    for(const symbol of SYMBOL_LIST){
        if(matchStr(symbol,tool))return {
            type:TokenType.SYMBOL,
            value:symbol,
            location:{
                file:tool.file,
                line:[tool.line],
                text:tool.now_line()!
            }
        }
    }
    return null
}