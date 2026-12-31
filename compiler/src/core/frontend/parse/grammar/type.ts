import {$, CallGrammar} from '../utils/grammar'
import {TokenType} from '../../lex/tokenizer/model'
import {GenericData, GenericIden, ParamIden} from './shared'

const NumberTypeGrammar=$.s('number_type','number')
const BooleanTypeGrammar=$.s('boolean_type','boolean')
const VoidTypeGrammar=$.s('void_type','void')
const LambdaTypeGrammar=$.s('lambda_type',
    GenericIden,ParamIden,
    '=>',
    $.u('type','ret_type')
)
const CustomTypeGrammar=$.s('custom_type',
    $.w('custom_name',$.t('chain',TokenType.IDENTIFIER),','),
    GenericData
)
const FixTypeGrammar=$.s('fix_type',
    $.o('type',
        NumberTypeGrammar,
        BooleanTypeGrammar,
        VoidTypeGrammar,
        LambdaTypeGrammar,
        CustomTypeGrammar
    ),
    $.r('fix_list',
        $.o('fix',
            $.s('pointer','*'),
            $.s('reference','&'),
            $.s('array','[',']')
        )
    )
)
const AutoTypeGrammar=$.s('auto_type','auto')
const TypeGrammar=$.o('type',
    AutoTypeGrammar,
    FixTypeGrammar
)
export function type_rule_register(rule:CallGrammar){
    return rule.set_rule('type',TypeGrammar)
}
