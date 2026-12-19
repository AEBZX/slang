import {$, OrGrammar, SeqGrammar} from '../utils/grammar'
import {TokenType} from '../../lex/tokenizer/model'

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
        $.w('array_data',$.r('expr'),$.s('',',')),
        $.s('',']'))
}
function LambdaExpGrammar(){
    return $.s('lambda')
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
    return $.s('inc_postfix',PostfixExprGrammar(),$.s('','++'))
}
function DecPostfixExprGrammar():SeqGrammar{
    return $.s('dec_postfix',PostfixExprGrammar(),$.s('','--'))
}
function IndexPostfixExprGrammar():SeqGrammar{
    return $.s('index_postfix',
        PostfixExprGrammar(),
        $.s('','['),
        ExprGrammar(),
        $.s('',']'))
}
function MemberPostfixExprGrammar():SeqGrammar{
    return $.s('member_postfix',PostfixExprGrammar(),$.s('','.'),TokenType.IDENTIFIER)
}
function ArgPostfixExprGrammar():SeqGrammar{
    return $.s('arg_postfix',
        PostfixExprGrammar(),
        $.s('','<'),$.w('generic',$.s(''),$.s('')),$.s('','>'),
        $.s('','('),$.w('param',ExprGrammar(),$.s('','')),$.s('',')'))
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
    return $.s('inc_prefix',$.s('','++'),PrefixExprGrammar())
}
function DecPrefixExprGrammar():SeqGrammar{
    return $.s('dec_prefix',$.s('','--'),PrefixExprGrammar())
}
function CastPrefixExprGrammar():SeqGrammar{
    return $.s('cast_prefix',$.s('','('),$.s(''),$.s('',')'),PrefixExprGrammar())
}
function NotExprGrammar():SeqGrammar{
    return $.s('not',$.s('','!'),PrefixExprGrammar())
}
function BitNotExprGrammar():SeqGrammar{
    return $.s('bit_not',$.s('','~'),PrefixExprGrammar())
}
function PlusExprGrammar():SeqGrammar{
    return $.s('plus',$.s('','+'),PrefixExprGrammar())
}
function MinusExprGrammar():SeqGrammar{
    return $.s('minus',$.s('','-'),PrefixExprGrammar())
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
        $.s('binary',PrefixExprGrammar(),$.s('','*'),PrefixExprGrammar()),
        $.s('binary',PrefixExprGrammar(),$.s('','/'),PrefixExprGrammar()),
        $.s('binary',PrefixExprGrammar(),$.s('','%'),PrefixExprGrammar()))
}
function AddExprGrammar(){
    return $.o('add',
        $.s('binary',MulExprGrammar(),$.s('','+'),MulExprGrammar()),
        $.s('binary',MulExprGrammar(),$.s('','-'),MulExprGrammar()))
}
function ShiftExprGrammar(){
    return $.o('shift',
        $.s('binary',AddExprGrammar(),$.s('','<<'),AddExprGrammar()),
        $.s('binary',AddExprGrammar(),$.s('','>>'),AddExprGrammar()))
}
function RelationalExprGrammar(){
    return $.o('relational',
        $.s('binary',ShiftExprGrammar(),$.s('','<'),ShiftExprGrammar()),
        $.s('binary',ShiftExprGrammar(),$.s('','>'),ShiftExprGrammar()),
        $.s('binary',ShiftExprGrammar(),$.s('','<='),ShiftExprGrammar()),
        $.s('binary',ShiftExprGrammar(),$.s('','>='),ShiftExprGrammar()))
}
function EqualityExprGrammar(){
    return $.o('equality',
        $.s('binary',RelationalExprGrammar(),$.s('','=='),RelationalExprGrammar()),
        $.s('binary',RelationalExprGrammar(),$.s('','!='),RelationalExprGrammar()))
}
function AndExprGrammar():SeqGrammar{
    return $.s('binary',EqualityExprGrammar(),$.s('','&'),EqualityExprGrammar())
}
function XorExprGrammar():SeqGrammar{
    return $.s('binary',AndExprGrammar(),$.s('','^'),AndExprGrammar())
}
function OrExprGrammar():SeqGrammar{
    return $.s('binary',XorExprGrammar(),$.s('','|'),XorExprGrammar())
}
function LogicAndExprGrammar():SeqGrammar{
    return $.s('binary',OrExprGrammar(),$.s('','&&'),OrExprGrammar())
}
function LogicOrExprGrammar():SeqGrammar{
    return $.s('binary',LogicAndExprGrammar(),$.s('','||'),LogicAndExprGrammar())
}
function TernaryExprGrammar():SeqGrammar{
    return $.s('ternary',ExprGrammar(),$.s('',':'),ExprGrammar(),$.s('','?'),ExprGrammar())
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