import {$, CallGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {GenericData, GenericIden, ParamIden} from '../shared'
import {ParamData} from './shared'
import {PrefixExpr} from '../../../ast/slang/expr'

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
const PostfixExprGrammar=$.s('postfix',
    $.c('no_operation',$.s('no_operator','operator')),
    $.a('primary',PrimaryExprGrammar),
    $.r('fix_list',
        $.o('fix',
            $.s('inc','++'),
            $.s('dec','--'),
            $.s('index','[',$.u('index','expr'),']'),
            $.s('member','.',$.t('name',TokenType.IDENTIFIER)),
            $.s('arg',GenericData,ParamData)
        )
    )
)
const PrefixExprGrammar=$.s('prefix',
    $.c('no_operation',$.s('no_operator','operator')),
    $.r('fix_list',
        $.o('fix',
            $.s('inc','++'),
            $.s('dec','--'),
            $.s('cast',$.u('type','type'),'to'),
            $.s('not','!'),
            $.s('bit_not','~'),
            $.s('plus','+'),
            $.s('minus','-'),
            $.s('new','new')
        )
    ),
    $.a('prefix',PostfixExprGrammar)
)
const MulExprGrammar=$.o('binary',
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',PrefixExprGrammar),$.t('op','*'),$.a('right',PrefixExprGrammar)),
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',PrefixExprGrammar),$.t('op','/'),$.a('right',PrefixExprGrammar)),
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',PrefixExprGrammar),$.t('op','%'),$.a('right',PrefixExprGrammar)),
    PrefixExprGrammar
)
const AddExprGrammar=$.o('binary',
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',MulExprGrammar),$.t('op','+'),$.a('right',MulExprGrammar)),
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',MulExprGrammar),$.t('op','-'),$.a('right',MulExprGrammar)),
    MulExprGrammar
)
const ShiftExprGrammar=$.o('binary',
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',AddExprGrammar),$.t('op','<<'),$.a('right',AddExprGrammar)),
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',AddExprGrammar),$.t('op','>>'),$.a('right',AddExprGrammar)),
    AddExprGrammar
)
const RelationalExprGrammar=$.o('binary',
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',ShiftExprGrammar),$.t('op','<'),$.a('right',ShiftExprGrammar)),
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',ShiftExprGrammar),$.t('op','>'),$.a('right',ShiftExprGrammar)),
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',ShiftExprGrammar),$.t('op','<='),$.a('right',ShiftExprGrammar)),
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',ShiftExprGrammar),$.t('op','>='),$.a('right',ShiftExprGrammar)),
    ShiftExprGrammar
)
const EqualityExprGrammar=$.o('binary',
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',RelationalExprGrammar),$.t('op','=='),$.a('right',RelationalExprGrammar)),
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',RelationalExprGrammar),$.t('op','!='),$.a('right',RelationalExprGrammar)),
    RelationalExprGrammar
)
const AndExprGrammar=$.o('binary',
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',EqualityExprGrammar),$.t('op','&'),$.a('right',EqualityExprGrammar)),
    EqualityExprGrammar
)
const XorExprGrammar=$.o('binary',
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',AndExprGrammar),$.t('op','^'),$.a('right',AndExprGrammar)),
    AndExprGrammar
)
const OrExprGrammar=$.o('binary',
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',XorExprGrammar),$.t('op','|'),$.a('right',XorExprGrammar)),
    XorExprGrammar
)
const LogicAndExprGrammar=$.o('binary',
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',OrExprGrammar),$.t('op','&&'),$.a('right',OrExprGrammar)),
    OrExprGrammar
)
const LogicOrExprGrammar=$.o('binary',
    $.s('binary',$.c('no_operation',$.s('no_operator','operator')),$.a('left',LogicAndExprGrammar),$.t('op','||'),$.a('right',LogicAndExprGrammar)),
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
}