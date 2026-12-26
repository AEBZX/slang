import {$} from '../utils/grammar'
import {TokenType} from '../../lex/tokenizer/model'
import {TypeGrammar} from './type'
import {ExprGrammar} from './slang/expr'

export const GenericIden=$.c('generic',
    '<',
    $.w('generic',
        $.s('generic_item',$.t('name',TokenType.IDENTIFIER),
            $.c('extends','extends',$.u('type','type'))
        ),
        ','
    ),
    '>'
)
export const ParamIden=$.s('param',
    '(',
    $.w('param_list',
        $.s('param_item',$.t('name',TokenType.IDENTIFIER),':',$.u('type','type')),
        ','
    ),
    ')'
)
export const GenericData=$.c('generic',
    '<',
    $.w('generic_list',$.u('type','type'),$.s('',',')),
    '>'
)