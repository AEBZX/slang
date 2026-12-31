import {$, CallGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {GenericData} from '../shared'
import {ParamData} from './shared'

const NumberLiteralGrammar=$.t('number',TokenType.NUMBER)
const StringLiteralGrammar=$.t('string',TokenType.STRING)
const BooleanLiteralGrammar=$.o('boolean',
    $.t('boolean','true'),
    $.t('boolean','false')
)
const NullLiteralGrammar=$.s('null','null')
const IdentifierGrammar=$.s('identifier','%',$.t('name',TokenType.IDENTIFIER))
const LiteralGrammar=$.o('literal',
    NumberLiteralGrammar,
    StringLiteralGrammar,
    BooleanLiteralGrammar,
    NullLiteralGrammar,
    IdentifierGrammar
)
const AddressOfGrammar=$.s('address',$.c('no_operation',$.s('no_operator','operator')),'address',$.a('operand',LiteralGrammar))
const DerefOfGrammar=$.s('deref',$.c('no_operation',$.s('no_operator','operator')),'deref',$.a('operand',LiteralGrammar))
const PlusGrammar=$.s('plus',$.c('no_operation',$.s('no_operator','operator')),'plus',$.a('operand',LiteralGrammar))
const MinusGrammar=$.s('minus',$.c('no_operation',$.s('no_operator','operator')),'minus',$.a('operand',LiteralGrammar))
const NotGrammar=$.s('not',$.c('no_operation',$.s('no_operator','operator')),'not',$.a('operand',LiteralGrammar))
const BitNotGrammar=$.s('bit_not',$.c('no_operation',$.s('no_operator','operator')),'bit_not',$.a('operand',LiteralGrammar))
const PostIncGrammar=$.s('post_inc',$.c('no_operation',$.s('no_operator','operator')),'post_inc',$.a('operand',LiteralGrammar))
const PostDecGrammar=$.s('post_dec',$.c('no_operation',$.s('no_operator','operator')),'post_dec',$.a('operand',LiteralGrammar))
const PreIncGrammar=$.s('pre_inc',$.c('no_operation',$.s('no_operator','operator')),'pre_inc',$.a('operand',LiteralGrammar))
const PreDecGrammar=$.s('pre_dec',$.c('no_operation',$.s('no_operator','operator')),'pre_dec',$.a('operand',LiteralGrammar))
const CastGrammar=$.s('cast','cast',$.u('type','type'),$.a('operand',LiteralGrammar))
const PopGrammar=$.s('pop','pop')
const OutGrammar=$.s('out','out')
const IntGetGrammar=$.s('int_get','int_get')
const AllocGrammar=$.s('alloc','alloc',$.u('size','literal_operand'))
const IndexGrammar=$.s('index',$.c('no_operation',$.s('no_operator','operator')),'index',$.a('operand',LiteralGrammar),$.u('index','operand'))
const MemberGrammar=$.s('member','member',$.u('operand','operand'),$.t('name',TokenType.IDENTIFIER))
const ArgGrammar=$.s('call',
    $.c('no_operation',$.s('no_operator','operator')),
    'call',
    $.a('operand',LiteralGrammar),
    GenericData,
    ParamData
)
const BinaryGrammar=$.s('binary',
    $.c('no_operation',$.s('no_operator','operator')),
    $.o('op',
        $.t('add','add'),
        $.t('sub','sub'),
        $.t('mul','mul'),
        $.t('div','div'),
        $.t('mod','mod'),
        $.t('eq','eq'),
        $.t('ne','ne'),
        $.t('lt','lt'),
        $.t('le','le'),
        $.t('gt','gt'),
        $.t('ge','ge'),
        $.t('and','and'),
        $.t('or','or'),
        $.t('xor','xor'),
        $.t('lsh','lsh'),
        $.t('rsh','rsh')
    ),
    $.u('left','operand'),
    $.u('right','operand')
)
const OperandGrammar=$.o('operand',
    NumberLiteralGrammar,
    StringLiteralGrammar,
    BooleanLiteralGrammar,
    NullLiteralGrammar,
    IdentifierGrammar,
    AddressOfGrammar,
    DerefOfGrammar,
    PlusGrammar,
    MinusGrammar,
    NotGrammar,
    BitNotGrammar,
    PostIncGrammar,
    PostDecGrammar,
    PreIncGrammar,
    PreDecGrammar,
    CastGrammar,
    PopGrammar,
    OutGrammar,
    IntGetGrammar,
    AllocGrammar,
    IndexGrammar,
    MemberGrammar,
    ArgGrammar,
    BinaryGrammar
)
export function operand_rule_register(rule:CallGrammar){
    return rule.set_rule('operand',OperandGrammar)
        .set_rule('literal_operand',LiteralGrammar)
}
