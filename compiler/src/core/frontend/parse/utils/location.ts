import {SourceLocation} from '../../../infrastructure/logger'
import {MatchResult} from '../model'
import {TokenType} from '../../lex/tokenizer/model'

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
export function location(data:MatchResult):SourceLocation{
    if(data==null||data.index.length==0)return {line:[],text:'',file:''}
    let _location:SourceLocation
    if('name' in data.index[0]!)_location=location(data.index[0])
    else _location=data.index[0]!.location
    for(const i of data.index){
        if(i==null)continue
        if('name' in i)_location=merge(_location,location(i))
        else _location=merge(_location,i.location)
    }
    return _location
}