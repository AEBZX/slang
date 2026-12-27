import {$, CallGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'

const DeclGrammar=$.s('decl','decl',
    $.u('type','type'),
    $.t('name',TokenType.IDENTIFIER),
    $.c('operand',$.u('operand','operand'))
)
const AssignGrammar=$.s('assign',
    $.u('left','operand'),
    '=',
    $.u('right','operand')
)
const OperandGrammar=$.o('operand_command',
    DeclGrammar,
    AssignGrammar
)
const RetGrammar=$.s('ret','ret',$.u('operand','operand'))
const PushGrammar=$.s('push','push',$.u('operand','operand'))
const LockGrammar=$.s('lock','lock',$.u('operand','operand'))
const UnlockGrammar=$.s('unlock','unlock')
const IntGrammar=$.s('int','int',$.u('operand','operand'))
const IntSetGrammar=$.s('int_set','int_set',$.u('operand','operand'))
const IntGetGrammar=$.s('int_get','int_get',$.u('operand','operand'))
const JmpGrammar=$.s('jmp','jmp',$.t('label',TokenType.IDENTIFIER))
const JzGrammar=$.s('jz',
    'jz',
    $.u('cond','operand'),
    $.t('true',TokenType.IDENTIFIER),
    $.t('false',TokenType.IDENTIFIER)
)
const AwaitGrammar=$.s('await','await',TokenType.IDENTIFIER)
const AllocGrammar=$.s('alloc','alloc',$.u('operand','operand'),$.u('size','operand'))
const DeleteGrammar=$.s('delete','delete',$.u('operand','operand'),$.u('size','operand'))
const CommandGrammar=$.o('command',
    OperandGrammar,
    RetGrammar,
    PushGrammar,
    LockGrammar,
    UnlockGrammar,
    IntGrammar,
    IntSetGrammar,
    IntGetGrammar,
    JmpGrammar,
    JzGrammar,
    AwaitGrammar,
    AllocGrammar,
    DeleteGrammar
)
export function command_rule_register(rule:CallGrammar){
    return rule.set_rule('command',CommandGrammar)
}