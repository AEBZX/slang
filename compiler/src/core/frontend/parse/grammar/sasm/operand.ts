import {$, CallGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {GenericData} from '../shared'
import {ParamData} from './shared'

const NumberLiteralGrammar=$.t('number',TokenType.NUMBER)
const StringLiteralGrammar=$.t('string',TokenType.STRING)
const BooleanLiteralGrammar=$.o('boolean',
    $.t('value','true'),
    $.t('value','false')
)
const NullLiteralGrammar=$.s('null','null')
const IdentifierGrammar=$.s('identifier','%',$.t('name',TokenType.IDENTIFIER))
const AddressOfGrammar=$.s('address','address',$.u('operand','operand'))
const DerefOfGrammar=$.s('deref','deref',$.u('operand','operand'))
const PlusGrammar=$.s('plus','plus',$.u('operand','operand'))
const MinusGrammar=$.s('minus','minus',$.u('operand','operand'))
const NotGrammar=$.s('not','not',$.u('operand','operand'))
const BitNotGrammar=$.s('bit_not','bit_not',$.u('operand','operand'))
const PostIncGrammar=$.s('post_inc','post_inc',$.u('operand','operand'))
const PostDecGrammar=$.s('post_dec','post_dec',$.u('operand','operand'))
const PreIncGrammar=$.s('pre_inc','pre_inc',$.u('operand','operand'))
const PreDecGrammar=$.s('pre_dec','pre_dec',$.u('operand','operand'))
const CastGrammar=$.s('cast','cast',$.u('type','type'),$.u('operand','operand'))
const PopGrammar=$.s('pop','pop')
const IndexGrammar=$.s('index','index',$.u('operand','operand'),$.u('index','operand'))
const ArgGrammar=$.s('call',
    'call',
    $.u('operand','operand'),
    GenericData,
    ParamData
)
const BinaryGrammar=$.s('binary',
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
    IndexGrammar,
    ArgGrammar,
    BinaryGrammar
)
export function operand_rule_register(rule:CallGrammar){
    return rule.set_rule('operand',OperandGrammar)
}
