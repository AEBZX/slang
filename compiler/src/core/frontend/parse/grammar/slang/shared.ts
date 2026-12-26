import {$} from '../../utils/grammar'
import {ExprGrammar} from './expr'

export const ParamData=$.s('param',
    '(',
    $.w('param_list',$.u('param_item','expr'),','),
    ')'
)