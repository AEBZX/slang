import {$, OrGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {TypeGrammar} from '../type'
import {ExprGrammar} from './expr'
import {Expr} from '../../../ast/decl'

const VarDeclStmtGrammar=$.s('var_decl',
    'var',$.t('name',TokenType.IDENTIFIER),':',$.t('type','type'),
    $.c('value','=',$.u('init','expr'))
)
const AssignStmtGrammar=$.s('assign',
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
    $.u('right','expr'))
const ExprStmtGrammar=$.s('expr_stmt',$.u('expr','expr'))
const AwaitStmtGrammar=$.s('await_stmt','await',$.u('stmt','stmt'))
const ThrowStmtGrammar=$.s('throw_stmt','throw',$.u('expr','expr'))
const BreakStmtGrammar=$.s('break_stmt','break')
const ContinueStmtGrammar=$.s('continue_stmt','continue')
const LabelStmtGrammar=$.s('label_stmt',$.t('name',TokenType.IDENTIFIER),':')
const GotoStmtGrammar=$.s('goto_stmt','goto',$.t('name',TokenType.IDENTIFIER))
const DeleteStmtGrammar=$.s('delete_stmt','delete',$.u('expr','expr'))
const IfStmtGrammar=$.s('if_stmt',
    'if',
    '(',$.u('cond','expr'),')',
    $.u('then','stmt'),
    $.c('else','else',$.u('else','stmt'))
)
const SwitchCaseStmtGrammar=$.s('switch_case_stmt', 
    'case',$.u('value','expr'),'=>',
    $.u('stmt','stmt')
)
const SwitchStmtGrammar=$.s('switch_stmt', 
    'switch','(',$.u('expr','expr'),')',
    $.r('case',SwitchCaseStmtGrammar),
    $.c('default','default','=>',$.u('stmt','stmt'))
)
const DoWhileStmtGrammar=$.s('do_while_stmt',
        'do',
        $.u('stmt','stmt'),
        'while','(',$.u('cond','expr'),')'
    )
const WhileStmtGrammar=$.s('while_stmt',
    'while','(',$.u('cond','expr'),')',
    $.u('stmt','stmt')
)
const ForStmtGrammar=$.s('for_stmt',
    'for','(',
    $.s('init',VarDeclStmtGrammar),
    ';',
    $.s('cond',$.u('cond','expr')),
    ';',
    $.s('step',$.u('step','stmt')),
    ')',
    $.u('stmt','stmt')
)
const ForeachStmtGrammar=$.s('foreach_stmt',
    'foreach','(',$.t('name',TokenType.IDENTIFIER),':',$.u('expr','expr'),')',
    $.u('stmt','stmt')
)
const TryStmtGrammar=$.s('try_stmt',
    'try',$.u('try','stmt'),
    $.c('catch',
        'catch','(',TokenType.IDENTIFIER,':',$.u('type','type'),')',
        $.u('catch','stmt')
    ),
    $.c('finally','finally',$.u('finally','stmt'))
)
const ListStmtGrammar=$.s('list_stmt','{',$.u('stmt','stmt'),'}')
export const StmtGrammar=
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
            ListStmtGrammar
        )
    )