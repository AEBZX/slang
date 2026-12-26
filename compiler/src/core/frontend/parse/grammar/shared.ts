import {$} from '../utils/grammar'
import {TokenType} from '../../lex/tokenizer/model'
import {TypeGrammar} from './type'
import {ExprGrammar} from './slang/expr'

export const GenericIden=
    $.c('generic',
        '<',
        $.w('generic',
            $.s('generic_item',TokenType.IDENTIFIER,
                $.c('extends','extends',TypeGrammar())
            ),
            $.s('',',')
        ),
        '>'
    )
export const ParamIden=
    $.s('param',
        '(',
        $.w('param_list',$.s('param_item',TokenType.IDENTIFIER,':',TypeGrammar()),$.s('',',')),
        ')'
    )
export const GenericData=
    $.c('generic',
        '<',
        $.w('generic_list',TypeGrammar(),$.s('',',')),
        '>'
    )