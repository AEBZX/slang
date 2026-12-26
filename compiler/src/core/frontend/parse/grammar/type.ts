import {$, SeqGrammar} from '../utils/grammar'
import {TokenType} from '../../lex/tokenizer/model'
import {GenericData, GenericIden, ParamIden} from './shared'

function NumberTypeGrammar(){
    return $.s('number_type','number')
}
function BooleanTypeGrammar(){
    return $.s('boolean_type','boolean')
}
function VoidTypeGrammar(){
    return $.s('void_type','void')
}
function PointerTypeGrammar():SeqGrammar{
    return $.s('pointer_type',TypeGrammar(),'*')
}
function RefTypeGrammar():SeqGrammar{
    return $.s('ref_type',TypeGrammar(),'&')
}
function ArrayTypeGrammar():SeqGrammar{
    return $.s('array_type',TypeGrammar(),'[]')
}
function LambdaTypeGrammar():SeqGrammar{
    return $.s('lambda_type',
        GenericIden,
        ParamIden,
        '=>',TypeGrammar())
}
function CustomTypeGrammar():SeqGrammar{
    return $.s('custom_type',
        $.w('custom_name',$.s('chain',TokenType.IDENTIFIER),$.s('',',')),
        GenericData
    )
}
function AutoTypeGrammar(){
    return $.s('auto_type','auto')
}
export function TypeGrammar(){
    return $.o('type',
        NumberTypeGrammar(),
        BooleanTypeGrammar(),
        VoidTypeGrammar(),
        PointerTypeGrammar(),
        RefTypeGrammar(),
        ArrayTypeGrammar(),
        LambdaTypeGrammar(),
        AutoTypeGrammar(),
        CustomTypeGrammar()
    )
}