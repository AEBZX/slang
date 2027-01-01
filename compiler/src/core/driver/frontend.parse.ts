import {LexResult} from '../frontend/lex/model'
import {CallGrammar} from '../frontend/parse/utils/grammar'
import {Factory, Grammar, MatchResult, ParseResult} from '../frontend/parse/model'
import {Token} from '../frontend/lex/tokenizer/model'
import {ParseTool, ToolError} from '../frontend/parse/utils/tool'
import {ParseLogger} from '../frontend/parse/utils/logger'
import {SAsmFile, SlangFile} from '../frontend/ast/decl'
import {SFactory} from '../frontend/parse/utils/factory'
import {block_rule_register, SlangFileGrammar} from '../frontend/parse/grammar/slang/block'
import {SAsmFileGrammar, zone_rule_register} from '../frontend/parse/grammar/sasm/zone'
import {operand_rule_register} from '../frontend/parse/grammar/sasm/operand'
import {command_rule_register} from '../frontend/parse/grammar/sasm/command'
import {expr_rule_register} from '../frontend/parse/grammar/slang/expr'
import {stmt_rule_register} from '../frontend/parse/grammar/slang/stmt'
import {type_rule_register} from '../frontend/parse/grammar/type'
import {type_factory_register} from '../frontend/parse/factory/type'
import {command_factory_register} from '../frontend/parse/factory/sasm/command'
import {operand_factory_register} from '../frontend/parse/factory/sasm/operand'
import {zone_factory_register} from '../frontend/parse/factory/sasm/zone'
import {stmt_factory_register} from '../frontend/parse/factory/slang/stmt'
import {expr_factory_register} from '../frontend/parse/factory/slang/expr'
import {block_factory_register} from '../frontend/parse/factory/slang/block'

function GrammarDriver(register:((data:CallGrammar)=>CallGrammar)[],FileGrammar:Grammar,files:Map<string,Token[]>,logger:ParseLogger){
    let std=new CallGrammar('std','std')
    for(const item of register)
        std=item(std)
    const previous=CallGrammar.std
    CallGrammar.std=std
    try{
        const ret:Map<string,MatchResult>=new Map()
        for(const [key,value] of files){
            const tool:ParseTool=new ParseTool(value,logger)
            const result=FileGrammar.match(tool)
            if(tool.index<value.length)ToolError(tool,true)
            ret.set(key,result)
        }
        return ret
    }finally{
        CallGrammar.std=previous
    }
}
function FactoryDriver(register:((data:Factory)=>Factory)[],files:Map<string,MatchResult>,logger:ParseLogger){
    let std:Factory=new SFactory(logger)
    for(const item of register)
        std=item(std)
    const ret:(SlangFile|SAsmFile)[]=[]
    for(const [key,value] of files) {
        const data=std.Build(value) as SlangFile|SAsmFile
        data.filename=key
        ret.push(data)
    }
    return ret
}
export function ParseDriver(input:LexResult):ParseResult{
    const logger=new ParseLogger()
    const sasm_grammar_register=[
        zone_rule_register,
        operand_rule_register,
        command_rule_register,
        type_rule_register
    ]
    const slang_grammar_register=[
        block_rule_register,
        expr_rule_register,
        stmt_rule_register,
        type_rule_register
    ]
    const sasm_factory_register=[
        zone_factory_register,
        operand_factory_register,
        command_factory_register,
        type_factory_register
    ]
    const slang_factory_register=[
        block_factory_register,
        expr_factory_register,
        stmt_factory_register,
        type_factory_register
    ]
    let slang_ast:SlangFile[]
    {
        const files=GrammarDriver(slang_grammar_register,SlangFileGrammar,input.slang_source,logger)
        slang_ast=FactoryDriver(slang_factory_register,files,logger) as SlangFile[]
    }
    let sasm_ast:SAsmFile[]
    {
        const files=GrammarDriver(sasm_grammar_register,SAsmFileGrammar,input.sasm_source,logger)
        sasm_ast=FactoryDriver(sasm_factory_register,files,logger) as SAsmFile[]
    }
    let slib_symbol:SlangFile[]
    {
        const input_data:Map<string,Token[]>=new Map()
        for(const [key,value] of input.slib_data)
            input_data.set(key,value.symbol)
        const files=GrammarDriver(slang_grammar_register,SlangFileGrammar,input_data,logger)
        slib_symbol=FactoryDriver(slang_factory_register,files,logger) as SlangFile[]
        slib_symbol.map(i=>{
            i.children=i.children.map(j=>{
                j.lib_ref=true
                return j
            })
            return i
        })
    }
    logger.flush()
    return {
        slang_ast,
        sasm_ast,
        slib_symbol
    }
}