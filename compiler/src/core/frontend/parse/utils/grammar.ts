import { ASTNode } from '../../ast/decl';
import {Token, TokenType} from '../../lex/tokenizer/model'
import {ASTFactory, BuildResult, Grammar, MatchResult, ParseStream} from '../model'
function matchStr(tool:ParseStream,str:string):MatchResult{
    if(tool.now().value==str)
        return {success:true,data:[tool.next()]}
    return {success:false,error:[{
        message:`该Token值为${tool.now().value},期望值为${str}`,
        level:'error',
        location:tool.now_line()
        }]}
}
function matchType(tool:ParseStream,type:TokenType):MatchResult{
    if(tool.now().type==type)
        return {success:true,data:[tool.next()]}
    return {success:false,error:[{
        message:`该Token类型为${tool.now().type},期望类型为${type}`,
        level:'error',
        location:tool.now_line()
        }]}
}
function match(tool:ParseStream,rule:Grammar|TokenType|string):MatchResult{
    let result:MatchResult={success:false,error:[]}
    if(typeof rule=='string')
        result=matchStr(tool,rule)
    if(typeof rule=='symbol')
        result=matchType(tool,rule)
    if(typeof rule=='object')
        result=rule.match(tool)
    if(result.success){
        tool.next()
        return result
    }
    return {success:false,error:[{
        message:`无法解析的token:${tool.now().value}`,
        level:'error',
        location:tool.now_line()
        }]}
}
export class OrGrammar implements Grammar{
    constructor(...rules:(Grammar|TokenType|string)[]){
        this.rules=rules
    }
    rules: (Grammar|TokenType|string)[]
    match(tool: ParseStream): MatchResult {
        tool.backup()
        for(const rule of this.rules){
            const data=match(tool,rule)
            if(data.success)
                return data
        }
        tool.restore()
        return {success:false,error:[{
            message:`无法解析的token:${tool.now().value}`,
            level:'error',
            location:tool.now_line()
            }]}
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)
            return {success:false,error:result.error}
        return {success:true,data:result.data}
    }
}
export class SeqGrammar implements Grammar{
    constructor(...rules:(Grammar|TokenType|string)[]){
        this.rules=rules
    }
    rules: (Grammar|TokenType|string)[]
    match(tool: ParseStream): MatchResult {
        let data:(Token | ASTNode)[]=[]
        for(const rule of this.rules){
            const result=match(tool,rule)
            if(!result.success)
                return result
            data.push(...result.data)
        }
        return {success:true,data}
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)
            return {success:false,error:result.error}
        return {success:true,data:result.data}
    }
}
export class RepeatGrammar implements Grammar{
    constructor(public rule:Grammar){
    }
    rules: (Grammar|TokenType|string)[]=[]
    match(tool: ParseStream): MatchResult {
        let data:(Token | ASTNode)[]=[]
        while(true){
            const result=match(tool,this.rule)
            if(!result.success)
                break
            data.push(...result.data)
        }
        return {success:true,data}
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)
            return {success:false,error:result.error}
        return {success:true,data:result.data}
    }
}
export class WhileGrammar implements Grammar{
    constructor(public rule:Grammar,public split:Grammar|TokenType|string){
    }
    rules: (Grammar|TokenType|string)[]=[]
    match(tool: ParseStream): MatchResult {
        let data:(Token | ASTNode)[]=[]
        const first=match(tool,this.rule)
        if(!first.success)return {success:false,error:[]}
        while(true){
        }
        return {success:true,data}
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)
            return {success:false,error:result.error}
        return {success:true,data:result.data}
    }
}
export class OptionalGrammar implements Grammar{
    constructor(public rule:Grammar){
    }
    rules: (Grammar|TokenType|string)[]=[]
    match(tool: ParseStream): MatchResult {
        const result=match(tool,this.rule)
        if(!result.success)
            return {success:true,data:[]}
        return result
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)
            return {success:false,error:result.error}
        return {success:true,data:result.data}
    }
}