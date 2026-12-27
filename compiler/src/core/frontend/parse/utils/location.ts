import {SourceLocation} from '../../../infrastructure/logger'
import {MatchResult} from '../model'
import {Token} from '../../lex/tokenizer/model'

function merge(loc1:SourceLocation,loc2:SourceLocation){
    const lines1 = loc1.text.split('\n')
    const lines2 = loc2.text.split('\n')
    const mergedLinesMap = new Map<number, string>()
    loc1.line.forEach((lineNum, index) => {
        if (index < lines1.length)
            mergedLinesMap.set(lineNum, lines1[index])
    })
    loc2.line.forEach((lineNum, index) => {
        if (index < lines2.length)
            mergedLinesMap.set(lineNum, lines2[index])
    })
    const sortedLineNumbers = Array.from(mergedLinesMap.keys()).sort((a, b) => a - b)
    const mergedTextLines = sortedLineNumbers.map(lineNum => mergedLinesMap.get(lineNum)!)
    return {
        file: loc1.file,
        line: sortedLineNumbers,
        text: mergedTextLines.join('\n')
    }
}
function collect(data:MatchResult,tokens:Token[]){
    if(data==null)return
    if(data.data!=null){
        tokens.push(data.data)
        return
    }
    for(const child of data.child.values())
        collect(child,tokens)
    for(const token of data.token.values())
        tokens.push(token)
}
export function location(data:MatchResult):SourceLocation{
    const tokens:Token[]=[]
    collect(data,tokens)
    if(tokens.length==0)return {file:'',line:[],text:''}
    let merged:SourceLocation={
        file:tokens[0].location.file,
        line:[...tokens[0].location.line],
        text:tokens[0].location.text
    }
    for(let index=1;index<tokens.length;index++)
        merged=merge(merged,tokens[index].location)
    return merged
}
