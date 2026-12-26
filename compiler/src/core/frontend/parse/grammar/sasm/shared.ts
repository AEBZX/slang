import {$} from '../../utils/grammar'

export const ParamData=$.s('param',
    '(',
    $.w('param_list',$.u('param_item','operand'),','),
    ')'
)