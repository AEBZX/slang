import {describe, expect, test, vi} from 'vitest'
import {$, OrGrammar, OptionalGrammar, RepeatGrammar, SeqGrammar, WhileGrammar} from '../grammar'
import {Grammar, MatchResult, ParseStream} from '../../model'
import {Token, TokenType} from '../../../lex/tokenizer/model'
import {Logger, SourceLocation} from '../../../../infrastructure/logger'

function token(value:string,type:TokenType=TokenType.IDENTIFIER):Token{
    return {
        type,
        value,
        location:{file:'test',line:[1],text:value}
    }
}

function matchValue(data:Token|MatchResult):string|null{
    if(data==null)return null
    if('value' in data)return data.value
    const first=data.index[0]
    return first!=null&&'value' in first?first.value:null
}

class TestStream implements ParseStream{
    index=0
    private readonly backups:number[]=[]

    constructor(public readonly token_list:Token[],public readonly logger:Logger){}

    get backup_depth():number{
        return this.backups.length
    }

    now():Token{
        return this.token_list[this.index]
    }

    next():Token{
        return this.token_list[this.index++]
    }

    peek():Token{
        return this.token_list[this.index+1]
    }

    now_line():SourceLocation{
        return this.now().location
    }

    backup():void{
        this.backups.push(this.index)
    }

    restore():void{
        const index=this.backups.pop()
        if(index!==undefined)this.index=index
    }

    clean():void{
        this.backups.pop()
    }
}

function createStream(tokens:Token[]){
    const logger:Logger={
        error:vi.fn(),
        warn:vi.fn(),
        info:vi.fn(),
        log:vi.fn(),
        auto:vi.fn()
    }
    return {stream:new TestStream(tokens,logger),logger}
}

function makeRule(name:string,accept:(value:string)=>boolean):Grammar{
    return {
        name,
        rules:[],
        error:true,
        match(stream:ParseStream):MatchResult{
            const now=stream.now()
            if(now==null||!accept(now.value))return null
            return {name,index:[stream.next()],key:new Map()}
        }
    }
}

describe('语法组合子测试',()=>{
    describe('SeqGrammar',()=>{
        test('按序匹配字符串与 token 类型',()=>{
            const tokens=[token('var'),token('x'),token('=',TokenType.SYMBOL)]
            const {stream,logger}=createStream(tokens)
            const grammar=$.s('decl','var',TokenType.IDENTIFIER,TokenType.SYMBOL)

            expect(grammar.match(stream)).toMatchObject({name:'decl',index:tokens,key:new Map()})
            expect(stream.index).toBe(3)
            expect(logger.auto).not.toHaveBeenCalled()
        })

        test('子规则按名称写入 key 并按顺序写入 index',()=>{
            const tokens=[token('a'),token('b')]
            const {stream}=createStream(tokens)
            const inner=makeRule('inner',value=>value==='b')
            const grammar=$.s('outer','a',inner)

            const result=grammar.match(stream)
            expect(result?.index).toHaveLength(2)
            expect(result?.index[0]).toBe(tokens[0])
            expect(result?.key.get('inner')).toBe(result?.index[1])
            expect(result?.key.get('inner')?.index).toMatchObject([tokens[1]])
        })

        test('字面量失配时记录错误并回退',()=>{
            const tokens=[token('a'),token('x')]
            const {stream,logger}=createStream(tokens)

            expect($.s('pair','a','b').match(stream)?.index).toMatchObject([tokens[0]])
            expect(stream.index).toBe(0)
            expect(stream.backup_depth).toBe(0)
            expect(logger.auto).toHaveBeenCalledTimes(1)
            expect(logger.auto).toHaveBeenCalledWith({
                level:'error',
                message:'无法解析的token:x',
                location:tokens[1].location
            })
        })

        test('关闭 error 后失配不报错但仍回退',()=>{
            const tokens=[token('a'),token('x')]
            const {stream,logger}=createStream(tokens)
            const grammar=$.s('pair','a','b')
            grammar.error=false

            grammar.match(stream)
            expect(stream.index).toBe(0)
            expect(logger.auto).not.toHaveBeenCalled()
        })

        test('子规则返回 null 时不重复报错且不回退',()=>{
            const tokens=[token('a'),token('b')]
            const {stream,logger}=createStream(tokens)
            const grammar=$.s('g','a',makeRule('failing',()=>false))

            expect(grammar.match(stream)?.index).toMatchObject([tokens[0]])
            expect(stream.index).toBe(1)
            expect(logger.auto).not.toHaveBeenCalled()
        })
    })

    describe('OrGrammar',()=>{
        test('选择第一个匹配成功的分支',()=>{
            const matched=token('b')
            const {stream,logger}=createStream([matched])
            const grammar=$.o('choice',
                makeRule('first',value=>value==='a'),
                makeRule('second',value=>value==='b')
            )

            expect(grammar.match(stream)).toMatchObject({name:'second',index:[matched],key:new Map()})
            expect(stream.index).toBe(1)
            expect(logger.auto).not.toHaveBeenCalled()
            expect(grammar.rules.every(rule=>rule.error===false)).toBe(true)
        })

        test('全部失配时返回 null、回退并报错',()=>{
            const {stream,logger}=createStream([token('c')])
            const grammar=$.o('choice',
                makeRule('first',value=>value==='a'),
                makeRule('second',value=>value==='b')
            )

            expect(grammar.match(stream)).toBeNull()
            expect(stream.index).toBe(0)
            expect(logger.auto).toHaveBeenCalledWith({
                level:'error',
                message:'无法解析的token:c',
                location:token('c').location
            })
        })

        test('关闭 error 后全部失配不报错',()=>{
            const {stream,logger}=createStream([token('c')])
            const grammar=$.o('choice',makeRule('first',()=>false))
            grammar.error=false

            expect(grammar.match(stream)).toBeNull()
            expect(logger.auto).not.toHaveBeenCalled()
        })
    })

    describe('OptionalGrammar',()=>{
        test('规则匹配成功时返回捕获结果',()=>{
            const matched=token('a')
            const {stream}=createStream([matched])

            expect($.c('opt','a').match(stream)).toMatchObject({name:'opt',index:[matched],key:new Map()})
            expect(stream.index).toBe(1)
        })

        test('规则失配时返回空结果并回退',()=>{
            const {stream}=createStream([token('x')])

            expect($.c('opt','a').match(stream)).toMatchObject({name:'opt',index:[],key:new Map()})
            expect(stream.index).toBe(0)
        })
    })

    describe('WhileGrammar',()=>{
        test('首个 data 失配时返回空结果',()=>{
            const {stream}=createStream([token('b')])
            const grammar=$.w('list',makeRule('item',value=>value==='a'),makeRule('split',value=>value===','))

            expect(grammar.match(stream)).toMatchObject({name:'list',index:[],key:new Map()})
            expect(stream.index).toBe(0)
        })

        test('按 split 分隔重复捕获 data',()=>{
            const {stream,logger}=createStream([token('a'),token(','),token('a'),token(','),token('a')])
            const grammar=$.w('list',makeRule('item',value=>value==='a'),makeRule('split',value=>value===','))

            const result=grammar.match(stream)
            expect(result?.index).toHaveLength(3)
            expect(result?.index.map(item=>matchValue(item))).toMatchObject(['a','a','a'])
            expect(stream.index).toBe(5)
            expect(logger.auto).not.toHaveBeenCalled()
        })

        test('split 之后 data 失配时返回 null、回退并报错',()=>{
            const {stream,logger}=createStream([token('a'),token(','),token('b')])
            const grammar=$.w('list',makeRule('item',value=>value==='a'),makeRule('split',value=>value===','))

            expect(grammar.match(stream)).toBeNull()
            expect(stream.index).toBe(0)
            expect(logger.auto).toHaveBeenCalledWith({
                level:'error',
                message:'无法解析的token:b',
                location:token('b').location
            })
        })
    })

    describe('RepeatGrammar',()=>{
        test('子规则持续匹配直到返回 null',()=>{
            const matchSpy=vi.spyOn(SeqGrammar.prototype,'match').mockImplementation(function(this:SeqGrammar,tool:ParseStream):MatchResult{
                if(tool.now()?.value!=='a')return null
                return {name:this.name,index:[tool.next()],key:new Map()}
            })
            try{
                const {stream}=createStream([token('a'),token('a'),token('b')])
                const grammar=$.r('items',$.s('item','a'))

                const result=grammar.match(stream)
                expect(result?.name).toBe('items')
                expect(result?.index).toHaveLength(2)
                expect(result?.index[1]).toMatchObject({index:[token('a')]})
                expect(result?.key.get('items')?.index).toMatchObject([token('a')])
                expect(stream.index).toBe(2)
                expect(matchSpy).toHaveBeenCalledTimes(3)
            }finally{
                matchSpy.mockRestore()
            }
        })
    })

    describe('语法工厂',()=>{
        test('各工厂函数创建对应组合子实例',()=>{
            const data=makeRule('data',()=>true)
            const split=makeRule('split',()=>false)

            expect($.s('seq','a',TokenType.IDENTIFIER)).toBeInstanceOf(SeqGrammar)
            expect($.o('or',data)).toBeInstanceOf(OrGrammar)
            expect($.c('optional','a')).toBeInstanceOf(OptionalGrammar)
            expect($.r('repeat',data)).toBeInstanceOf(RepeatGrammar)
            expect($.w('while',data,split)).toBeInstanceOf(WhileGrammar)
            expect($.s('seq','a').rules).toMatchObject(['a'])
            expect($.w('while',data,split).name).toBe('while')
        })
    })
})
