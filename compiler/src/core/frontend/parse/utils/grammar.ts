import {Token, TokenType} from '../../lex/tokenizer/model'
import {ASTFactory, Grammar, GrammarParam, MatchResult, ParseStream} from '../model'
import {ToolError} from './tool'
function match(tool:ParseStream,rule:GrammarParam,index:(Token|MatchResult)[],key:Map<string,MatchResult>,error:boolean):boolean{
    if(typeof rule=='string'){
        if(tool.now().value!==rule){
            ToolError(tool,error)
            tool.restore()
            return false
        }
        index.push(tool.next())
    }
    if(typeof rule=='number'){
        if(tool.now().type!==rule){
            ToolError(tool,error)
            tool.restore()
            return false
        }
        index.push(tool.next())
    }
    if(typeof rule=='object'){
        const result=rule.match(tool)
        //如果是match那么这个match已经报错了不需要重复报错
        if(!result)
            return false
        index.push(result)
        key.set(result.name,result)
    }
    return true
}
export class SeqGrammar implements Grammar{
    rules: GrammarParam[]
    constructor(public name:string,...rules:GrammarParam[]) {
        this.rules=rules
    }
    error: boolean=true
    match(tool: ParseStream): MatchResult {
        tool.backup()
        let index:(Token|MatchResult)[]=[]
        const key=new Map<string,MatchResult>()
        for(const rule of this.rules)
            if(!match(tool,rule,index,key,this.error))
                return null
        tool.clean()
        return {name:this.name,index,key}
    }
}
export class OrGrammar implements Grammar{
    rules: Grammar[]
    constructor(public name:string,...rules:Grammar[]) {
        this.rules=rules
    }
    error:boolean=true
    match(tool: ParseStream): MatchResult {
        tool.backup()
        //禁止报错
        this.rules=this.rules.map(rule=>typeof rule=='object' ? (()=>{
            rule.error=false
            return rule
        })() : rule)
        for(const rule of this.rules){
            const match=rule.match(tool)
            if(match){
                tool.clean()
                return match
            }
        }
        ToolError(tool,this.error)
        tool.restore()
        return null
    }
}
export class OptionalGrammar extends SeqGrammar{
    constructor(name:string,...rules:GrammarParam[]) {
        super(name,...rules)
    }
    match(tool: ParseStream): MatchResult {
        const match=super.match(tool)
        if(match)
            return match
        return {name:'',index:[],key:new Map()}
    }
}
export class RepeatGrammar extends SeqGrammar{
    constructor(public name:string,...rules:Grammar[]) {
        super(name,...rules)
    }
    match(tool: ParseStream): MatchResult {
        tool.backup()
        let index:(Token|MatchResult)[]=[]
        const key=new Map<string,MatchResult>()
        while(true){
            const match=super.match(tool)
            if(!match){
                tool.clean()
                return {name:this.name,index,key}
            }
            index.push(match)
            key.set(match.name,match)
        }
    }
}
export class WhileGrammar implements Grammar{
    constructor(public name:string,public data:Grammar,public split:Grammar) {}
    rules: GrammarParam[]=[]
    error: boolean=true
    match(tool: ParseStream): MatchResult {
        tool.backup()
        let index:(Token|MatchResult)[]=[]
        const key=new Map<string,MatchResult>()
        const match=this.data.match(tool)
        if(!match)
            return {name:this.name,index,key}
        index.push(match)
        key.set(match.name,match)
        while(true){
            const split=this.split.match(tool)
            if(!split){
                tool.clean()
                return {name:this.name,index,key}
            }
            const match=this.data.match(tool)
            if(!match){
                ToolError(tool,this.error)
                tool.restore()
                return null
            }
            index.push(match)
            key.set(match.name,match)
        }
    }
}
export const $={
    s:(name:string,...rules:GrammarParam[])=>new SeqGrammar(name,...rules),
    o:(name:string,...rules:Grammar[])=>new OrGrammar(name,...rules),
    c:(name:string,...rules:GrammarParam[])=>new OptionalGrammar(name,...rules),
    r:(name:string,...rules:Grammar[])=>new RepeatGrammar(name,...rules),
    w:(name:string,data:Grammar,split:Grammar)=>new WhileGrammar(name,data,split)
}