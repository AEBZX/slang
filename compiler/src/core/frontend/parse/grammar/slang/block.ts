import {$, SeqGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {TypeGrammar} from '../type'
import {ExprGrammar} from './expr'
import {Stmt, Type} from '../../../ast/decl'
import {StmtGrammar} from './stmt'
import {GenericIden, ParamIden} from '../shared'

function LinkGrammar(){
    return $.s('link','link',TokenType.IDENTIFIER,'as',$.w('as',$.s('name_chain',TokenType.IDENTIFIER),$.s('',',')))
}
function ModifierGrammar(){
    return $.r('modifier',$.o('modifier_data',
        $.s('','public'),
        $.s('','static'),
        $.s('','private'),
        $.s('','instance')
    ))
}
function ModuleGrammar(){
    return $.s('module',ModifierGrammar(),TokenType.IDENTIFIER,':','module','{',$.r('children',BlockGrammar()),'}')
}
function InterfaceGrammar(){
    return $.s('interface',ModifierGrammar(),TokenType.IDENTIFIER,':','interface',
        GenericIden,
        '{',$.r('children',BlockGrammar()),'}')
}
function ClassGrammar(){
    return $.s('class',ModifierGrammar(),TokenType.IDENTIFIER,':','class',
        GenericIden,
        $.c('extends','extends',TypeGrammar()),
        $.c('implements','implements',TypeGrammar()),
        '{',$.r('children',BlockGrammar()),'}')
}
function FunctionGrammar(){
    return $.s('function',ModifierGrammar(),TokenType.IDENTIFIER,':','function',
        GenericIden,
        TypeGrammar(),
        ParamIden,
        StmtGrammar())
}
function UsingGrammar(){
    return $.s('using',ModifierGrammar(),TokenType.IDENTIFIER,':','using',
        GenericIden,
        TypeGrammar())
}
function EnumGrammar(){
    return $.s('enum',ModifierGrammar(),TokenType.IDENTIFIER,':','enum',
        '{',$.w('children',$.s('children_item',TokenType.IDENTIFIER),$.s('',',')),'}')
}
function VariableGrammar(){
    return $.s('variable',ModifierGrammar(),TokenType.IDENTIFIER,':',TypeGrammar(),$.c('value',$.s('value','='),ExprGrammar()))
}
function OperationGrammar():SeqGrammar{
    return $.s('operation',ModifierGrammar(),TokenType.IDENTIFIER,':','operation',
        $.o('op',$.s('op',TokenType.SYMBOL),$.s('op',TokenType.IDENTIFIER)),
        ParamIden,
        TypeGrammar(),StmtGrammar())
}
function CastGrammar():SeqGrammar{
    return $.s('cast',ModifierGrammar(),TokenType.IDENTIFIER,':','cast',
        TypeGrammar(),
        ParamIden,
        StmtGrammar())
}
function BlockGrammar():SeqGrammar{
    return $.o('block',
        ModuleGrammar(),
        InterfaceGrammar(),
        ClassGrammar(),
        FunctionGrammar(),
        UsingGrammar(),
        EnumGrammar(),
        VariableGrammar(),
        OperationGrammar(),
        CastGrammar()
    )
}
export function FileGrammar(){
    return $.s('file',$.r('link',LinkGrammar()),$.r('children',BlockGrammar()))
}