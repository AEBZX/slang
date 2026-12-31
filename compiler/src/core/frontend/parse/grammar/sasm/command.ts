import {$, CallGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'

const DeclGrammar=$.s('decl','decl',
    $.c('no_operation',$.s('no_operator','operator')),
    $.u('type','type'),
    $.t('name',TokenType.IDENTIFIER),
    $.c('operand',$.u('operand','operand'))
)
const AssignGrammar=$.s('assign',
    $.c('no_operation',$.s('no_operator','operator')),
    $.u('left','operand'),
    '=',
    $.u('right','operand')
)
const OperandGrammar=$.s('operand_command',$.u('operand','operand'))
const RetGrammar=$.s('ret','ret',$.u('operand','literal_operand'))
const PushGrammar=$.s('push','push',$.u('operand','literal_operand'))
const LockGrammar=$.s('lock','lock',$.u('operand','literal_operand'))
const UnlockGrammar=$.s('unlock','unlock')
const IntGrammar=$.s('int','int',$.u('operand','literal_operand'))
const IntSetGrammar=$.s('int_set','int_set',$.t('catch',TokenType.IDENTIFIER))
const JmpGrammar=$.s('jmp','jmp',$.t('label',TokenType.IDENTIFIER))
const JzGrammar=$.s('jz',
    'jz',
    $.u('cond','literal_operand'),
    $.t('true',TokenType.IDENTIFIER),
    $.t('false',TokenType.IDENTIFIER)
)
const AwaitGrammar=$.s('await','await',$.t('body',TokenType.IDENTIFIER))
const DeleteGrammar=$.s('delete','delete',$.u('operand','literal_operand'),$.u('size','literal_operand'))
const InGrammar=$.s('in','in',$.u('operand','literal_operand'))
const CommandGrammar=$.o('command',
    DeclGrammar,
    AssignGrammar,
    OperandGrammar,
    RetGrammar,
    PushGrammar,
    LockGrammar,
    UnlockGrammar,
    IntGrammar,
    IntSetGrammar,
    JmpGrammar,
    JzGrammar,
    AwaitGrammar,
    DeleteGrammar,
    InGrammar
)
export function command_rule_register(rule:CallGrammar){
    return rule.set_rule('command',CommandGrammar)
}