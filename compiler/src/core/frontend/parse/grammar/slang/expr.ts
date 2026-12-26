import {$, OrGrammar, SeqGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {TypeGrammar} from './type'
import {StmtGrammar} from './stmt'

function NumberLiteralGrammar(){
    return $.s('number',TokenType.NUMBER)
}
function StringLiteralGrammar(){
    return $.s('string',TokenType.STRING)
}
function BooleanLiteralGrammar(){
    return $.o('boolean',$.s('boolean','true'),$.s('boolean','false'))
}
function NullLiteralGrammar(){
    return $.s('null','null')
}
function IdentifierExprGrammar(){
    return $.s('identifier',TokenType.IDENTIFIER)
}
function ParenthesizedExprGrammar(){
    return $.s('parenthesized',
        $.s('','('),
        ExprGrammar(),
        $.s('',')'))
}
function ArrayExprGrammar(){
    return $.s('array',$.s('','['),
        $.w('array_data',ExprGrammar(),$.s('',',')),
        $.s('',']'))
}
function LambdaExpGrammar(){
    return $.s('lambda',
        $.c('generic','<',
            $.w('generic_list',
                $.s('generic_data',TokenType.IDENTIFIER,$.c('extends','extends',TypeGrammar())),
                $.s('',',')
            ),
            '>'),
        '(',$.w('param',$.s('param_iden',TokenType.IDENTIFIER,':',TypeGrammar()),$.s('',',')),')',
        '=>',TypeGrammar(),StmtGrammar())
}
function PrimaryExprGrammar(){
    return $.o('primary',
        NumberLiteralGrammar(),
        StringLiteralGrammar(),
        BooleanLiteralGrammar(),
        NullLiteralGrammar(),
        IdentifierExprGrammar(),
        ParenthesizedExprGrammar(),
        ArrayExprGrammar(),
        LambdaExpGrammar()
    )
}
function IncPostfixExprGrammar():SeqGrammar{
    return $.s('inc_postfix',PostfixExprGrammar(),'++')
}
function DecPostfixExprGrammar():SeqGrammar{
    return $.s('dec_postfix',PostfixExprGrammar(),'--')
}
function IndexPostfixExprGrammar():SeqGrammar{
    return $.s('index_postfix',
        PostfixExprGrammar(),
        '[',
        ExprGrammar(),
        ']')
}
function MemberPostfixExprGrammar():SeqGrammar{
    return $.s('member_postfix',PostfixExprGrammar(),'.',TokenType.IDENTIFIER)
}
function ArgPostfixExprGrammar():SeqGrammar{
    return $.s('arg_postfix',
        PostfixExprGrammar(),
        '<',$.w('generic',TypeGrammar(),$.s('',',')),'>',
        '(',$.w('param',ExprGrammar(),$.s('',',')),')')
}
function PostfixExprGrammar(){
    return $.o('postfix',
        IncPostfixExprGrammar(),
        DecPostfixExprGrammar(),
        IndexPostfixExprGrammar(),
        MemberPostfixExprGrammar(),
        ArgPostfixExprGrammar(),
        PrimaryExprGrammar())
}
function IncPrefixExprGrammar():SeqGrammar{
    return $.s('inc_prefix','++',PrefixExprGrammar())
}
function DecPrefixExprGrammar():SeqGrammar{
    return $.s('dec_prefix','--',PrefixExprGrammar())
}
function CastPrefixExprGrammar():SeqGrammar{
    return $.s('cast_prefix','(',TypeGrammar(),')',PrefixExprGrammar())
}
function NotExprGrammar():SeqGrammar{
    return $.s('not','!',PrefixExprGrammar())
}
function BitNotExprGrammar():SeqGrammar{
    return $.s('bit_not','~',PrefixExprGrammar())
}
function PlusExprGrammar():SeqGrammar{
    return $.s('plus','+',PrefixExprGrammar())
}
function MinusExprGrammar():SeqGrammar{
    return $.s('minus','-',PrefixExprGrammar())
}
function PrefixExprGrammar(){
    return $.o('prefix',
        IncPrefixExprGrammar(),
        DecPrefixExprGrammar(),
        CastPrefixExprGrammar(),
        NotExprGrammar(),
        BitNotExprGrammar(),
        PlusExprGrammar(),
        MinusExprGrammar(),
        PostfixExprGrammar())
}
function MulExprGrammar(){
    return $.o('mul',
        $.s('binary',PrefixExprGrammar(),'*',PrefixExprGrammar()),
        $.s('binary',PrefixExprGrammar(),'/',PrefixExprGrammar()),
        $.s('binary',PrefixExprGrammar(),'%',PrefixExprGrammar()))
}
function AddExprGrammar(){
    return $.o('add',
        $.s('binary',MulExprGrammar(),'+',MulExprGrammar()),
        $.s('binary',MulExprGrammar(),'-',MulExprGrammar()))
}
function ShiftExprGrammar(){
    return $.o('shift',
        $.s('binary',AddExprGrammar(),'<<',AddExprGrammar()),
        $.s('binary',AddExprGrammar(),'>>',AddExprGrammar()))
}
function RelationalExprGrammar(){
    return $.o('relational',
        $.s('binary',ShiftExprGrammar(),'<',ShiftExprGrammar()),
        $.s('binary',ShiftExprGrammar(),'>',ShiftExprGrammar()),
        $.s('binary',ShiftExprGrammar(),'<=',ShiftExprGrammar()),
        $.s('binary',ShiftExprGrammar(),'>=',ShiftExprGrammar()))
}
function EqualityExprGrammar(){
    return $.o('equality',
        $.s('binary',RelationalExprGrammar(),'==',RelationalExprGrammar()),
        $.s('binary',RelationalExprGrammar(),'!=',RelationalExprGrammar()))
}
function AndExprGrammar():SeqGrammar{
    return $.s('binary',EqualityExprGrammar(),'&',EqualityExprGrammar())
}
function XorExprGrammar():SeqGrammar{
    return $.s('binary',AndExprGrammar(),'^',AndExprGrammar())
}
function OrExprGrammar():SeqGrammar{
    return $.s('binary',XorExprGrammar(),'|',XorExprGrammar())
}
function LogicAndExprGrammar():SeqGrammar{
    return $.s('binary',OrExprGrammar(),'&&',OrExprGrammar())
}
function LogicOrExprGrammar():SeqGrammar{
    return $.s('binary',LogicAndExprGrammar(),'||',LogicAndExprGrammar())
}
function TernaryExprGrammar():SeqGrammar{
    return $.s('ternary',LogicOrExprGrammar(),'?',ExprGrammar(),':',ExprGrammar())
}
export function ExprGrammar():OrGrammar{
    return $.o('expr',
        TernaryExprGrammar(),
        LogicOrExprGrammar(),
        LogicAndExprGrammar(),
        OrExprGrammar(),
        XorExprGrammar(),
        AndExprGrammar(),
        EqualityExprGrammar(),
        RelationalExprGrammar(),
        ShiftExprGrammar(),
        AddExprGrammar(),
        MulExprGrammar(),
        PrefixExprGrammar()
    )
}