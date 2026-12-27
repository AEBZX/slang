import {$, CallGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {GenericData, GenericIden, ParamIden} from '../shared'
import {ParamData} from './shared'

const NumberLiteralGrammar=$.t('number',TokenType.NUMBER)
const StringLiteralGrammar=$.t('string',TokenType.STRING)
const BooleanLiteralGrammar=$.o('boolean',
    $.t('boolean','true'),
    $.t('boolean','false')
)
const NullLiteralGrammar=$.s('null','null')
const IdentifierExprGrammar=$.s('identifier',$.t('name',TokenType.IDENTIFIER))
const ParenthesizedExprGrammar=$.s('parenthesized',
    '(',$.u('expr','expr'),')'
)
const ArrayExprGrammar=$.s('array',
    '[',
    $.w('array_data',$.u('expr','expr'),','),
    ']'
)
const LambdaExpGrammar=$.s('lambda',
    GenericIden,
    ParamIden,
    '=>',$.u('type','type'),$.u('stmt','stmt')
)
const PrimaryExprGrammar=$.o('primary',
    NumberLiteralGrammar,
    StringLiteralGrammar,
    BooleanLiteralGrammar,
    NullLiteralGrammar,
    IdentifierExprGrammar,
    ParenthesizedExprGrammar,
    ArrayExprGrammar,
    LambdaExpGrammar
)
const IncPostfixExprGrammar=$.s('inc_postfix',$.u('expr','postfix'),'++')
const DecPostfixExprGrammar=$.s('dec_postfix',$.u('expr','postfix'),'--')
const IndexPostfixExprGrammar=$.s('index',
    $.u('expr','postfix'),
    '[',$.u('index','expr'),']'
)
const MemberPostfixExprGrammar=$.s('member',$.u('expr','postfix'),'.',$.t('name',TokenType.IDENTIFIER))
const ArgPostfixExprGrammar=$.s('arg',
    $.u('expr','postfix'),
    GenericData,
    ParamData
)
const PostfixExprGrammar=$.o('postfix',
    IncPostfixExprGrammar,
    DecPostfixExprGrammar,
    IndexPostfixExprGrammar,
    MemberPostfixExprGrammar,
    ArgPostfixExprGrammar,
    PrimaryExprGrammar
)
const IncPrefixExprGrammar=$.s('inc_prefix','++',$.u('expr','prefix'))
const DecPrefixExprGrammar=$.s('dec_prefix','--',$.u('expr','prefix'))
const CastPrefixExprGrammar=$.s('cast_prefix',$.u('type','type'),'(',$.u('expr','prefix'),')')
const NotExprGrammar=$.s('not','!',$.u('expr','prefix'))
const BitNotExprGrammar=$.s('bit_not','~',$.u('expr','prefix'))
const PlusExprGrammar=$.s('plus','+',$.u('expr','prefix'))
const MinusExprGrammar=$.s('minus','-',$.u('expr','prefix'))
const NewPrefixGrammar=$.s('new','new',$.u('expr','prefix'))
const PrefixExprGrammar=$.o('prefix',
    IncPrefixExprGrammar,
    DecPrefixExprGrammar,
    CastPrefixExprGrammar,
    NotExprGrammar,
    BitNotExprGrammar,
    PlusExprGrammar,
    MinusExprGrammar,
    NewPrefixGrammar,
    PostfixExprGrammar
)
const MulExprGrammar=$.o('binary',
    $.s('binary',$.a('left',PrefixExprGrammar),$.t('op','*'),$.a('right',PrefixExprGrammar)),
    $.s('binary',$.a('left',PrefixExprGrammar),$.t('op','/'),$.a('right',PrefixExprGrammar)),
    $.s('binary',$.a('left',PrefixExprGrammar),$.t('op','%'),$.a('right',PrefixExprGrammar)),
    PrefixExprGrammar
)
const AddExprGrammar=$.o('binary',
    $.s('binary',$.a('left',MulExprGrammar),$.t('op','+'),$.a('right',MulExprGrammar)),
    $.s('binary',$.a('left',MulExprGrammar),$.t('op','-'),$.a('right',MulExprGrammar)),
    MulExprGrammar
)
const ShiftExprGrammar=$.o('binary',
    $.s('binary',$.a('left',AddExprGrammar),$.t('op','<<'),$.a('right',AddExprGrammar)),
    $.s('binary',$.a('left',AddExprGrammar),$.t('op','>>'),$.a('right',AddExprGrammar)),
    AddExprGrammar
)
const RelationalExprGrammar=$.o('binary',
    $.s('binary',$.a('left',ShiftExprGrammar),$.t('op','<'),$.a('right',ShiftExprGrammar)),
    $.s('binary',$.a('left',ShiftExprGrammar),$.t('op','>'),$.a('right',ShiftExprGrammar)),
    $.s('binary',$.a('left',ShiftExprGrammar),$.t('op','<='),$.a('right',ShiftExprGrammar)),
    $.s('binary',$.a('left',ShiftExprGrammar),$.t('op','>='),$.a('right',ShiftExprGrammar)),
    ShiftExprGrammar
)
const EqualityExprGrammar=$.o('binary',
    $.s('binary',$.a('left',RelationalExprGrammar),$.t('op','=='),$.a('right',RelationalExprGrammar)),
    $.s('binary',$.a('left',RelationalExprGrammar),$.t('op','!='),$.a('right',RelationalExprGrammar)),
    RelationalExprGrammar
)
const AndExprGrammar=$.o('binary',
    $.s('binary',$.a('left',EqualityExprGrammar),$.t('op','&'),$.a('right',EqualityExprGrammar)),
    EqualityExprGrammar
)
const XorExprGrammar=$.o('binary',
    $.s('binary',$.a('left',AndExprGrammar),$.t('op','^'),$.a('right',AndExprGrammar)),
    AndExprGrammar
)
const OrExprGrammar=$.o('binary',
    $.s('binary',$.a('left',XorExprGrammar),$.t('op','|'),$.a('right',XorExprGrammar)),
    XorExprGrammar
)
const LogicAndExprGrammar=$.o('binary',
    $.s('binary',$.a('left',OrExprGrammar),$.t('op','&&'),$.a('right',OrExprGrammar)),
    OrExprGrammar
)
const LogicOrExprGrammar=$.o('binary',
    $.s('binary',$.a('left',LogicAndExprGrammar),$.t('op','||'),$.a('right',LogicAndExprGrammar)),
    LogicAndExprGrammar
)
const TernaryExprGrammar=$.s('ternary',
    $.a('cond',LogicOrExprGrammar),'?',$.u('left','expr'),':',$.u('right','expr')
)
const ExprGrammar=$.o('expr',
    TernaryExprGrammar,
    LogicOrExprGrammar
)
export function expr_rule_register(rule:CallGrammar){
    return rule.set_rule('expr',ExprGrammar)
        .set_rule('postfix',PostfixExprGrammar)
        .set_rule('prefix',PrefixExprGrammar)
}