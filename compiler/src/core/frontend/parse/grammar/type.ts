import {$, CallGrammar} from '../utils/grammar'
import {TokenType} from '../../lex/tokenizer/model'
import {GenericData, GenericIden, ParamIden} from './shared'

const NumberTypeGrammar=$.s('number_type','number')
const BooleanTypeGrammar=$.s('boolean_type','boolean')
const VoidTypeGrammar=$.s('void_type','void')
const PointerTypeGrammar=$.s('pointer_type',$.u('type','type'),'*')
const RefTypeGrammar=$.s('ref_type',$.u('type','type'),'&')
const ArrayTypeGrammar=$.s('array_type',$.u('type','type'),'[',']')
const LambdaTypeGrammar=$.s('lambda_type',
    GenericIden,ParamIden,
    '=>',
    $.u('type','ret_type')
)
const CustomTypeGrammar=$.s('custom_type',
    $.w('custom_name',$.t('chain',TokenType.IDENTIFIER),','),
    GenericData
)
const AutoTypeGrammar=$.s('auto_type','auto')
const TypeGrammar=$.o('type',
    NumberTypeGrammar,
    BooleanTypeGrammar,
    VoidTypeGrammar,
    PointerTypeGrammar,
    RefTypeGrammar,
    ArrayTypeGrammar,
    LambdaTypeGrammar,
    AutoTypeGrammar,
    CustomTypeGrammar
)
export function type_rule_register(rule:CallGrammar){
    return rule.set_rule('type',TypeGrammar)
}
