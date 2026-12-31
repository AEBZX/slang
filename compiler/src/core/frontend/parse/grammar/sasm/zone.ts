import {$, CallGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {GenericIden, ParamIden} from '../shared'

const ZoneGrammar=$.s('zone',
    $.t('name',TokenType.IDENTIFIER),':',
    $.r('body',$.u('command','command'))
)
const DefineGrammar=$.s('define',
    $.w('name',$.t('chain',TokenType.IDENTIFIER),'.'),
    GenericIden,
    ParamIden,
    '{',$.r('zones',ZoneGrammar),'}'
)
export const SAsmFileGrammar=$.s('file',$.r('defines',DefineGrammar))
export function zone_rule_register(rule:CallGrammar){
    return rule.set_rule('file',SAsmFileGrammar)
}