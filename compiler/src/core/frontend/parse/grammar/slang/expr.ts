import {$} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {GenericData, GenericIden,ParamIden} from '../shared'
import {ParamData} from './shared'

const NumberLiteralGrammar=$.t('number',TokenType.NUMBER)
const StringLiteralGrammar=$.t('string',TokenType.STRING)
const BooleanLiteralGrammar=$.o('boolean',
    $.t('value','true'),
    $.t('value','false')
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
const IndexPostfixExprGrammar=$.s('index_postfix',
    $.u('expr','postfix'),
    '[',$.u('index','expr'),']'
)
const MemberPostfixExprGrammar=$.s('member_postfix',$.u('expr','postfix'),'.',$.t('name',TokenType.IDENTIFIER))
const ArgPostfixExprGrammar=$.s('arg_postfix',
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
const CastPrefixExprGrammar=$.s('cast_prefix','(',$.u('type','type'),')',$.u('expr','prefix'))
const NotExprGrammar=$.s('not','!',$.u('expr','prefix'))
const BitNotExprGrammar=$.s('bit_not','~',$.u('expr','prefix'))
const PlusExprGrammar=$.s('plus','+',$.u('expr','prefix'))
const MinusExprGrammar=$.s('minus','-',$.u('expr','prefix'))
const PrefixExprGrammar=$.o('prefix',
    IncPrefixExprGrammar,
    DecPrefixExprGrammar,
    CastPrefixExprGrammar,
    NotExprGrammar,
    BitNotExprGrammar,
    PlusExprGrammar,
    MinusExprGrammar,
    PostfixExprGrammar
)
const MulExprGrammar=$.o('mul',
    $.s('binary',PrefixExprGrammar,$.t('op','*'),PrefixExprGrammar),
    $.s('binary',PrefixExprGrammar,$.t('op','/'),PrefixExprGrammar),
    $.s('binary',PrefixExprGrammar,$.t('op','%'),PrefixExprGrammar)
)
const AddExprGrammar=$.o('add',
    $.s('binary',MulExprGrammar,$.t('op','+'),MulExprGrammar),
    $.s('binary',MulExprGrammar,$.t('op','-'),MulExprGrammar)
)
const ShiftExprGrammar=$.o('shift',
    $.s('binary',AddExprGrammar,$.t('op','<<'),AddExprGrammar),
    $.s('binary',AddExprGrammar,$.t('op','>>'),AddExprGrammar)
)
const RelationalExprGrammar=$.o('relational',
    $.s('binary',ShiftExprGrammar,$.t('op','<'),ShiftExprGrammar),
    $.s('binary',ShiftExprGrammar,$.t('op','>'),ShiftExprGrammar),
    $.s('binary',ShiftExprGrammar,$.t('op','<='),ShiftExprGrammar),
    $.s('binary',ShiftExprGrammar,$.t('op','>='),ShiftExprGrammar)
)
const EqualityExprGrammar=$.o('equality',
    $.s('binary',RelationalExprGrammar,$.t('op','=='),RelationalExprGrammar),
    $.s('binary',RelationalExprGrammar,$.t('op','!='),RelationalExprGrammar)
)
const AndExprGrammar=$.s('binary',EqualityExprGrammar,$.t('op','&'),EqualityExprGrammar)
const XorExprGrammar=$.s('binary',AndExprGrammar,$.t('op','^'),AndExprGrammar)
const OrExprGrammar=$.s('binary',XorExprGrammar,$.t('op','|'),XorExprGrammar)
const LogicAndExprGrammar=$.s('binary',OrExprGrammar,$.t('op','&&'),OrExprGrammar)
const LogicOrExprGrammar=$.s('binary',LogicAndExprGrammar,$.t('op','||'),LogicAndExprGrammar)
const TernaryExprGrammar=$.s('ternary',
    LogicOrExprGrammar,'?',$.u('then','expr'),':',$.u('else','expr')
)
export const ExprGrammar=$.o('expr',
    TernaryExprGrammar,
    LogicOrExprGrammar,
    LogicAndExprGrammar,
    OrExprGrammar,
    XorExprGrammar,
    AndExprGrammar,
    EqualityExprGrammar,
    RelationalExprGrammar,
    ShiftExprGrammar,
    AddExprGrammar,
    MulExprGrammar,
    PrefixExprGrammar
)