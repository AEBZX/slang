import {$, OrGrammar} from '../../utils/grammar'
import {TokenType} from '../../../lex/tokenizer/model'
import {TypeGrammar} from '../type'
import {ExprGrammar} from './expr'
import {Expr} from '../../../ast/decl'

function VarDeclStmtGrammar(){
    return $.s('var_decl','var',TokenType.IDENTIFIER,':',TypeGrammar(),
        $.c('value',$.s('','='),ExprGrammar()))
}
function AssignStmtGrammar(){
    return $.s('assign',ExprGrammar(),
        $.o('op',
            $.s('op','='),
            $.s('op','+='),
            $.s('op','-='),
            $.s('op','*='),
            $.s('op','/='),
            $.s('op','%='),
            $.s('op','<<='),
            $.s('op','>>='),
            $.s('op','&='),
            $.s('op','^='),
            $.s('op','|='),
            $.s('op','&&=')),
        ExprGrammar())
}
function ExprStmtGrammar(){
    return $.s('expr_stmt',ExprGrammar())
}
function AwaitStmtGrammar(){
    return $.s('await_stmt','await',StmtGrammar())
}
function ReturnStmtGrammar(){
    return $.s('return_stmt','return',$.c('expr',ExprGrammar()))
}
function ThrowStmtGrammar(){
    return $.s('throw_stmt','throw',ExprGrammar())
}
function BreakStmtGrammar(){
    return $.s('break_stmt','break')
}
function ContinueStmtGrammar(){
    return $.s('continue_stmt','continue')
}
function LabelStmtGrammar(){
    return $.s('label_stmt',TokenType.IDENTIFIER,':')
}
function GotoStmtGrammar(){
    return $.s('goto_stmt','goto',TokenType.IDENTIFIER)
}
function DeleteStmtGrammar(){
    return $.s('delete_stmt','delete',ExprGrammar())
}
function IfStmtGrammar(){
    return $.s('if_stmt','if','(',ExprGrammar(),')',StmtGrammar(),
        $.c('else','else',StmtGrammar()))
}
function SwitchCaseStmtGrammar(){
    return $.s('switch_case_stmt','case',ExprGrammar(),'=>',StmtGrammar())
}
function SwitchStmtGrammar(){
    return $.s('switch_stmt','switch','(',ExprGrammar(),')',$.r('case',SwitchCaseStmtGrammar()),
        $.c('default','default','=>',StmtGrammar()))
}
function DoWhileStmtGrammar(){
    return $.s('do_while_stmt','do',StmtGrammar(),'while','(',ExprGrammar(),')',';')
}
function WhileStmtGrammar(){
    return $.s('while_stmt','while','(',ExprGrammar(),')',StmtGrammar())
}
function ForStmtGrammar(){
    return $.s('for_stmt','for','(',
        $.s('init',VarDeclStmtGrammar()),
        ';',
        $.s('cond',ExprGrammar()),
        ';',
        $.s('step',ExprGrammar()),')',StmtGrammar())
}
function ForeachStmtGrammar(){
    return $.s('foreach_stmt','foreach','(',TokenType.IDENTIFIER,':',ExprGrammar(),')',StmtGrammar())
}
function TryStmtGrammar(){
    return $.s('try_stmt','try',StmtGrammar(),
        $.c('catch','catch','(',TokenType.IDENTIFIER,':',TypeGrammar(),')',StmtGrammar()),
        $.c('finally','finally',StmtGrammar()))
}
function ListStmtGrammar(){
    return $.s('list_stmt','{',StmtGrammar(),'}')
}
export function StmtGrammar():OrGrammar{
    return $.o('stmt',
        $.s('stmt_line',
            $.o('stmt_data',
                GotoStmtGrammar(),
                DeleteStmtGrammar(),
                VarDeclStmtGrammar(),
                AssignStmtGrammar(),
                ExprStmtGrammar(),
                AwaitStmtGrammar(),
                ReturnStmtGrammar(),
                ThrowStmtGrammar(),
                BreakStmtGrammar(),
                ContinueStmtGrammar()
            ),';'),
        LabelStmtGrammar(),
        $.o('stmt_block',
            SwitchStmtGrammar(),
            IfStmtGrammar(),
            DoWhileStmtGrammar(),
            WhileStmtGrammar(),
            ForStmtGrammar(),
            ForeachStmtGrammar(),
            TryStmtGrammar(),
            ListStmtGrammar()
        )
    )
}