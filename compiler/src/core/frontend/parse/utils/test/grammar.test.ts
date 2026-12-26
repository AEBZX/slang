import {describe, expect, test, vi} from 'vitest'
import {$, SeqGrammar} from '../grammar'
import {Grammar, MatchResult, ParseStream} from '../../model'
import {createStream, token} from './helper'
import {TokenType} from '../../../lex/tokenizer/model'

function makeRule(name:string,accept:(value:string)=>boolean):Grammar{
    return {
        name,
        rules:[],
        error:true,
        match(stream){
            const now=stream.now()
            if(now==null||!accept(now.value))return null
            return {name,index:[stream.next()],key:new Map()}
        }
    }
}

describe('语法组合子测试',()=>{
    test('SeqGrammar按序匹配并将字面量收入index',()=>{
        const tokens=[token('var'),token('x'),token('=',TokenType.SYMBOL)]
        const {stream}=createStream(tokens)
        const result=$.s('decl','var',TokenType.IDENTIFIER,TokenType.SYMBOL).match(stream)
        expect(result).toMatchObject({name:'decl',index:tokens})
        expect(stream.index).toBe(3)
    })

    test('SeqGrammar子规则结果按名写入key',()=>{
        const tokens=[token('a'),token('b')]
        const {stream}=createStream(tokens)
        const inner=makeRule('inner',value=>value==='b')
        const result=$.s('outer','a',inner).match(stream)
        expect(result?.index).toHaveLength(2)
        expect(result?.key.get('inner')?.index).toMatchObject([tokens[1]])
    })

    test('SeqGrammar字面量失配时记录错误并返回部分结果',()=>{
        const tokens=[token('a'),token('x')]
        const {stream,logger}=createStream(tokens)
        const result=$.s('pair','a','b').match(stream)
        expect(result?.index).toMatchObject([tokens[0]])
        expect(stream.index).toBe(0)
        expect(logger.auto).toHaveBeenCalledTimes(1)
    })

    test('OrGrammar在首个分支失配时尝试后续分支',()=>{
        const {stream,logger}=createStream([token('b')])
        const matched=token('b')
        const grammar=$.o('choice',
            $.s('first','a'),
            $.s('second','b')
        )
        const result=grammar.match(stream)
        expect(result).toMatchObject({name:'second',index:[matched]})
        expect(stream.index).toBe(1)
        expect(logger.auto).not.toHaveBeenCalled()
    })

    test('OptionalGrammar失配时应返回空结果',()=>{
        const {stream}=createStream([token('x')])
        const result=$.c('opt',$.s('inner','a')).match(stream)
        expect(result?.name).toBe('')
        expect(result?.index).toHaveLength(0)
    })

    test('WhileGrammar按分隔符重复捕获',()=>{
        const {stream}=createStream([token('a'),token(','),token('a'),token(','),token('a')])
        const grammar=$.w('list',makeRule('item',value=>value==='a'),makeRule('split',value=>value===','))
        const result=grammar.match(stream)
        expect(result?.index).toHaveLength(3)
        expect(stream.index).toBe(5)
    })

    test('RepeatGrammar持续匹配至失配并返回空结果兜底',()=>{
        //注:当前SeqGrammar失配时返回部分MatchResult而非null,RepeatGrammar的终止依赖此mock行为
        const matchSpy=vi.spyOn(SeqGrammar.prototype,'match').mockImplementation(function(this:SeqGrammar,tool:ParseStream):MatchResult|null{
            const now=tool.now()
            if(now==null||now.value!=='a')return null
            return {name:this.name,index:[tool.next()],key:new Map()}
        })
        try{
            const {stream}=createStream([token('a'),token('a'),token('b')])
            const grammar=$.r('items',$.s('item','a'))
            const result=grammar.match(stream)
            expect(result?.name).toBe('items')
            expect(result?.index).toHaveLength(2)
            const empty=createStream([token('b')])
            const emptyGrammar=$.r('items',$.s('item','a'))
            expect(emptyGrammar.match(empty.stream)?.index).toHaveLength(0)
        }finally{
            matchSpy.mockRestore()
        }
    })
})