import {$, CallGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {GenericIden, ParamIden} from '../shared'

const LinkGrammar=$.s('link',
    'link',$.t('name',TokenType.IDENTIFIER),'as',
    $.w('as',$.s('name_chain',$.t('name',TokenType.IDENTIFIER)),',')
)
const ModifierGrammar=$.r('modifier',$.o('modifier_data',
    $.t('modifier','public'),
    $.t('modifier','static'),
    $.t('modifier','private'),
    $.t('modifier','instance')
))
const ModuleGrammar=$.s('module',
    ModifierGrammar,$.t('name',TokenType.IDENTIFIER),':','module',
    '{',$.r('children',$.u('children','block')),'}'
)
const InterfaceGrammar=$.s('interface',
    ModifierGrammar,$.t('name',TokenType.IDENTIFIER),':','interface',
    GenericIden,
    '{',$.r('children',$.u('children','block')),'}'
)
const ClassGrammar=$.s('class',
    ModifierGrammar,$.t('name',TokenType.IDENTIFIER),':','class',
    GenericIden,
    $.c('extends','extends',$.u('type','type')),
    $.c('implements','implements',$.u('type','type')),
    '{',$.r('children',$.u('children','block')),'}'
)
const FunctionGrammar=$.s('function',
    ModifierGrammar,$.t('name',TokenType.IDENTIFIER),':','function',
    GenericIden,
    $.u('type','type'),
    ParamIden,
    $.u('stmt','stmt')
)
const UsingGrammar=$.s('using',
    ModifierGrammar,$.t('name',TokenType.IDENTIFIER),':','using',
    GenericIden,
    $.u('type','type')
)
const EnumGrammar=$.s('enum',
    ModifierGrammar,$.t('name',TokenType.IDENTIFIER),':','enum',
    '{',$.w('children',$.s('children_item',$.t('name',TokenType.IDENTIFIER)),','),'}'
)
const VariableGrammar=$.s('variable',
    ModifierGrammar,$.t('name',TokenType.IDENTIFIER),':',$.u('type','type'),
    $.c('value','=',$.u('expr','expr'))
)
const OperationGrammar=$.s('operation',
    ModifierGrammar,$.t('name',TokenType.IDENTIFIER),':','operation',
    $.t('op',TokenType.IDENTIFIER),
    ParamIden,
    $.u('type','type'),$.u('stmt','stmt')
)
const CastGrammar=$.s('cast',
    ModifierGrammar,$.t('name',TokenType.IDENTIFIER),':','cast',
    $.u('type','type'),
    ParamIden,
    $.u('stmt','stmt')
)
const BlockGrammar=$.o('block',
    ModuleGrammar,
    InterfaceGrammar,
    ClassGrammar,
    FunctionGrammar,
    UsingGrammar,
    EnumGrammar,
    VariableGrammar,
    OperationGrammar,
    CastGrammar
)
export const SlangFileGrammar=$.s('file',$.r('link',LinkGrammar),$.r('children',$.u('children','block')))
export function block_rule_register(rule:CallGrammar){
    return rule.set_rule('block',BlockGrammar)
        .set_rule('file',SlangFileGrammar)
}