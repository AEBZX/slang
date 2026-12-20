import {$, SeqGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {TypeGrammar} from './type'
import {ExprGrammar} from './expr'
import {Stmt, Type} from '../../../ast/decl'
import {StmtGrammar} from './stmt'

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
        $.c('generic',$.s('generic','<',$.w('generic',$.s('generic_item',TokenType.IDENTIFIER,$.c('extends','extends',TypeGrammar())),$.s('',',')),'>')),
        '{',$.r('children',BlockGrammar()),'}')
}
function ClassGrammar(){
    return $.s('class',ModifierGrammar(),TokenType.IDENTIFIER,':','class',
        $.c('generic',$.s('generic','<',$.w('generic',$.s('generic_item',TokenType.IDENTIFIER,$.c('extends','extends',TypeGrammar())),$.s('',',')),'>')),
        $.c('extends','extends',TypeGrammar()),
        $.c('implements','implements',TypeGrammar()),
        '{',$.r('children',BlockGrammar()),'}')
}
function FunctionGrammar(){
    return $.s('function',ModifierGrammar(),TokenType.IDENTIFIER,':','function',
        $.c('generic',$.s('generic','<',$.w('generic',$.s('generic_item',TokenType.IDENTIFIER,$.c('extends','extends',TypeGrammar())),$.s('',',')),'>')),
        TypeGrammar(),
        '(',$.w('param',$.s('param_item',TokenType.IDENTIFIER,':',TypeGrammar()),$.s('',',')),')',
        StmtGrammar())
}
function UsingGrammar(){
    return $.s('using',ModifierGrammar(),TokenType.IDENTIFIER,':','using',
        $.c('generic',$.s('generic','<',$.w('generic',$.s('generic_item',TokenType.IDENTIFIER,$.c('extends','extends',TypeGrammar()),'>'),$.s('',',')))),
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
        '(',$.w('param',$.s('param_item',TokenType.IDENTIFIER,':',TypeGrammar()),$.s('',',')),')',
        TypeGrammar(),StmtGrammar())
}
function CastGrammar():SeqGrammar{
    return $.s('cast',ModifierGrammar(),TokenType.IDENTIFIER,':','cast',
        TypeGrammar(),
        '(',$.w('param',$.s('param_item',TokenType.IDENTIFIER,':',TypeGrammar()),$.s('',',')),')',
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