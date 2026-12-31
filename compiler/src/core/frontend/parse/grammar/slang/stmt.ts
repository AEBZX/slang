import {$, CallGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'

const VarDeclStmtGrammar=$.s('var_decl',
    $.c('no_operation',$.s('no_operator','operator')),
    'var',$.t('name',TokenType.IDENTIFIER),':',$.u('type','type'),
    $.c('value','=',$.u('init','expr'))
)
const AssignStmtGrammar=$.s('assign',
    $.c('no_operation',$.s('no_operator','operator')),
    $.u('left','expr'),
    $.o('op',
        $.t('op','='),
        $.t('op','+='),
        $.t('op','-='),
        $.t('op','*='),
        $.t('op','/='),
        $.t('op','%='),
        $.t('op','<<='),
        $.t('op','>>='),
        $.t('op','&='),
        $.t('op','^='),
        $.t('op','|='),
        $.t('op','&&=')
    ),
    $.u('right','expr')
)
const ExprStmtGrammar=$.s('expr_stmt',$.u('expr','expr'))
const AwaitStmtGrammar=$.s('await','await',$.u('stmt','stmt'))
const ThrowStmtGrammar=$.s('throw','throw',$.u('expr','expr'))
const BreakStmtGrammar=$.s('break','break')
const ContinueStmtGrammar=$.s('continue','continue')
const LabelStmtGrammar=$.s('label',$.t('name',TokenType.IDENTIFIER),':')
const GotoStmtGrammar=$.s('goto','goto',$.t('name',TokenType.IDENTIFIER))
const DeleteStmtGrammar=$.s('delete','delete',$.u('expr','expr'))
const IfStmtGrammar=$.s('if',
    'if',
    '(',$.u('cond','expr'),')',
    $.u('then','stmt'),
    $.c('else','else',$.u('else','stmt'))
)
const SwitchCaseStmtGrammar=$.s('switch_case',
    'case',$.u('value','expr'),'=>',
    $.u('stmt','stmt')
)
const SwitchStmtGrammar=$.s('switch',
    'switch','(',$.u('expr','expr'),')',
    $.r('case',SwitchCaseStmtGrammar),
    $.c('default','default','=>',$.u('default','stmt'))
)
const DoWhileStmtGrammar=$.s('do_while',
        'do',
        $.u('stmt','stmt'),
        'while','(',$.u('cond','expr'),')'
    )
const WhileStmtGrammar=$.s('while',
    'while','(',$.u('cond','expr'),')',
    $.u('stmt','stmt')
)
const ForStmtGrammar=$.s('for',
    'for','(',
    $.a('init',VarDeclStmtGrammar),
    ';',
    $.u('cond','expr'),
    ';',
    $.u('step','stmt'),
    ')',
    $.u('stmt','stmt')
)
const ForeachStmtGrammar=$.s('foreach',
    'foreach','(',$.t('name',TokenType.IDENTIFIER),':',$.u('expr','expr'),')',
    $.u('stmt','stmt')
)
const TryStmtGrammar=$.s('try',
    'try',$.u('try','stmt'),
    'catch','(',$.t('name',TokenType.IDENTIFIER),':',$.u('type','type'),')',
    $.u('catch','stmt'),
    'finally',$.u('finally','stmt')
)
const LockStmtGrammar=$.s('lock',
    'lock','(',$.u('expr','expr'),')',
    $.u('stmt','stmt')
)
const ListStmtGrammar=$.s('list','{',$.u('stmt','stmt'),'}')
const StmtGrammar=
     $.o('stmt',
        $.s('stmt_line',
            $.o('stmt_data',
                GotoStmtGrammar,
                DeleteStmtGrammar,
                VarDeclStmtGrammar,
                AssignStmtGrammar,
                ExprStmtGrammar,
                AwaitStmtGrammar,
                $.u('stmt','stmt'),
                ThrowStmtGrammar,
                BreakStmtGrammar,
                ContinueStmtGrammar
            ),';'),
        LabelStmtGrammar,
        $.o('stmt_block',
            SwitchStmtGrammar,
            IfStmtGrammar,
            DoWhileStmtGrammar,
            WhileStmtGrammar,
            ForStmtGrammar,
            ForeachStmtGrammar,
            TryStmtGrammar,
            LockStmtGrammar,
            ListStmtGrammar
        )
    )
export function stmt_rule_register(rule:CallGrammar){
    return rule.set_rule('stmt',StmtGrammar)
}