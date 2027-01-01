import {Token, TokenType} from '../../lex/tokenizer/model'
import {Grammar, GrammarParam, MatchResult, ParseStream} from '../model'
import {SuppressError, ToolError} from './tool'

function match(data:GrammarParam,tool:ParseStream){
    if(typeof data=='object')
        return data.match(tool)
    const now=tool.now()
    if(now==null)return null
    if(typeof data=='string')return now.value==data?tool.next():null
    return now.type==data?tool.next():null
}
export class TokenGrammar implements Grammar{
    rules:GrammarParam[]=[]
    error:boolean=true
    constructor(public name:string,public data:TokenType|string) {}
    match(tool: ParseStream): MatchResult {
        const data=match(this.data,tool)
        if(data!=null)return {
            name:this.name,
            alias:this.name,
            data:data as Token,
            token:new Map(),
            child:new Map()
        }
        ToolError(tool,this.error)
        this.error=true
        return null
    }
}
export class SeqGrammar implements Grammar{
    rules: GrammarParam[]
    constructor(public name:string,...rules:GrammarParam[]) {
        this.rules=rules
    }
    error: boolean=true
    match(tool: ParseStream): MatchResult {
        tool.backup()
        let token_list:Map<string,Token> =new Map()
        let child_list:Map<string,MatchResult> =new Map()
        for(const rule of this.rules){
            const data=match(rule,tool)
            if(data==null){
                tool.restore()
                ToolError(tool,this.error)
                this.error=true
                return null
            }
            if(typeof rule!='object')continue
            const res=(data as MatchResult)!
            if(res.data!=null){
                token_list.set(res.name,res.data)
                if(res.alias!='')
                    token_list.set(res.alias,res.data)
                if(res.alias!=''&&res.alias!=res.name)
                    child_list.set(res.alias,res)
            }else{
                child_list.set(res.name,res)
                if(res.alias!='')
                    child_list.set(res.alias,res)
            }
        }
        tool.clean()
        return {
            name:this.name,
            alias:this.name,
            data:null,
            token:token_list,
            child:child_list
        }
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
        const data=SuppressError(tool,()=>{
            for(const rule of this.rules){
                const match=rule.match(tool)
                if(match!=null){
                    tool.clean()
                    match.alias=this.name
                    return match
                }
            }
            return null
        })
        if(data!=null)return data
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
        tool.backup()
        const match=SuppressError(tool,()=>super.match(tool))
        if(match!=null){
            tool.clean()
            return match
        }
        tool.restore()
        return {
            name:this.name,
            alias:this.name,
            data:null,
            token:new Map(),
            child:new Map()
        }
    }
}
export class RepeatGrammar extends SeqGrammar{
    constructor(public name:string,...rules:Grammar[]) {
        super(name,...rules)
    }
    match(tool: ParseStream): MatchResult {
        tool.backup()
        let index=0
        let child_list:Map<string,MatchResult> =new Map()
        SuppressError(tool,()=>{
            while(true){
                const rule=this.rules[0]
                const data=this.rules.length==1&&typeof rule=='object'
                    ?(rule as Grammar).match(tool)
                    :super.match(tool)
                if(data==null)break
                child_list.set(''+index++,data)
                child_list.set(data.alias,data)
                child_list.set(data.name,data)
            }
        })
        tool.clean()
        return {
            name:this.name,
            alias:this.name,
            data:null,
            token:new Map(),
            child:child_list
        }
    }
}
export class WhileGrammar implements Grammar{
    constructor(public name:string,public data:Grammar,public split:GrammarParam) {}
    rules: GrammarParam[]=[]
    error: boolean=true
    match(tool: ParseStream): MatchResult {
        const data=SuppressError(tool,()=>match(this.data,tool))
        if(data==null)return {
            name:this.name,
            alias:this.name,
            data:null,
            token:new Map(),
            child:new Map()
        }
        let index=0
        let child_list:Map<string,MatchResult> =new Map()
        let token_list:Map<string,Token> =new Map()
        const set=(data:MatchResult|Token)=>{
            if(data==null)return
            if('value' in data)
                token_list.set(''+index++,data)
            else{
                child_list.set(data.name,data)
                child_list.set(data.alias,data)
                child_list.set(''+index++,data)
            }
        }
        set(data)
        tool.backup()
        while(true){
            if(!SuppressError(tool,()=>match(this.split,tool))){
                tool.clean()
                return {
                    name:this.name,
                    alias:this.name,
                    data:null,
                    token:token_list,
                    child:child_list
                }
            }
            const next=SuppressError(tool,()=>match(this.data,tool))
            if(next==null){
                tool.restore()
                ToolError(tool,this.error)
                return null
            }
            set(next)
        }
    }
}
export class CallGrammar implements Grammar{
    rules: GrammarParam[]=[]
    error: boolean=true
    rule_list:Map<string,Grammar>
    static std:CallGrammar|null
    private static readonly active:WeakMap<ParseStream,Set<string>> =new WeakMap()
    constructor(public name:string,public rule_name:string) {
        this.rule_list=new Map()
    }
    set_rule(name:string,rule:Grammar){
        this.rule_list.set(name,rule)
        return this
    }
    match(tool: ParseStream): MatchResult {
        if(CallGrammar.std!=null)this.rule_list=CallGrammar.std.rule_list
        const rule=this.rule_list.get(this.rule_name)
        if(rule==undefined)return null
        let active=CallGrammar.active.get(tool)
        if(active==null){
            active=new Set()
            CallGrammar.active.set(tool,active)
        }
        const key=`${this.rule_name}:${tool.index}`
        if(active.has(key))return null
        active.add(key)
        try{
            const data=rule.match(tool)
            if(data==null)return null
            data.alias=this.name
            return data
        }finally{
            active.delete(key)
        }
    }
}
export class AliasGrammar implements Grammar{
    rules: GrammarParam[]=[]
    error: boolean=true
    name:string=''
    constructor(public alias:string,public rule:Grammar) {}
    match(tool: ParseStream): MatchResult {
        const data=this.rule.match(tool)
        if(data==null)return null
        data.alias=this.alias
        return data
    }
}
export const $={
    a:(alias:string,rule:Grammar)=>new AliasGrammar(alias,rule),
    t:(name:string,data:TokenType|string)=>new TokenGrammar(name,data),
    s:(name:string,...rules:GrammarParam[])=>new SeqGrammar(name,...rules),
    o:(name:string,...rules:Grammar[])=>new OrGrammar(name,...rules),
    c:(name:string,...rules:GrammarParam[])=>new OptionalGrammar(name,...rules),
    r:(name:string,...rules:Grammar[])=>new RepeatGrammar(name,...rules),
    w:(name:string,data:Grammar,split:GrammarParam)=>new WhileGrammar(name,data,split),
    u:(name:string,rule_name:string)=>new CallGrammar(name,rule_name)
}