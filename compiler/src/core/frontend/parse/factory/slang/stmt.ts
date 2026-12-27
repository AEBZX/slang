import {MatchResult, SlangASTFactory} from '../../model'
import {child_get, each_child, generate, has_child, token_get} from '../util'
import {Expr, Stmt, Type} from '../../../ast/decl'
import {AutoType} from '../../../ast/type'
import {
    ArgPostfixExpr,
    IdentifierExpr,
    MemberPostfixExpr,
    NullLiteralExpr,
    NumberLiteralExpr
} from '../../../ast/slang/expr'
import {location} from '../../utils/location'
import {
    AssignStmt,
    AwaitStmt,
    BreakStmt,
    ContinueStmt, DeleteStmt,
    ExprStmt, ForStmt, GotoStmt, IfStmt,
    LabelStmt, ListStmt, LockStmt, SwitchCaseStmt, SwitchStmt,
    ThrowStmt, TryStmt,
    VarDeclStmt, WhileStmt
} from '../../../ast/slang/stmt'
import {SlangFactory} from '../../utils/factory'

const VarDeclFactory:SlangASTFactory=(data, logger, build)=>{
    const name=token_get(data,'name')
    const type=generate<Type>(data,'type',build)!
    const has_value=has_child(data,'value')
    const value=has_value?generate<Expr>(child_get(data,'value'),'init',build)!:
        new NullLiteralExpr(location(data))
    if(value instanceof NullLiteralExpr&&type instanceof AutoType)
        logger.auto({
            level:'error',
            location:location(data),
            message:`变量${name}使用了auto类型,但是没初始化/赋值null,编译器无法占卜出你想要的类型`
        })
    return new VarDeclStmt(location(data),name,type,value)
}
const AssignFactory:SlangASTFactory=(data, logger, build)=>{
    const left=generate<Expr>(data,'left',build)!
    const right=generate<Expr>(data,'right',build)!
    const op=token_get(data,'op')
    return new AssignStmt(location(data),left,right,op)
}
const ExprStmtFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    return new ExprStmt(location(data),expr)
}
const AwaitFactory:SlangASTFactory=(data, logger, build)=>{
    const stmt=generate<Stmt>(data,'stmt',build)!
    return new AwaitStmt(location(data),stmt)
}
const ThrowFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    return new ThrowStmt(location(data),expr)
}
const BreakFactory:SlangASTFactory=(data, logger, build)=>{
    return new BreakStmt(location(data))
}
const ContinueFactory:SlangASTFactory=(data, logger, build)=>{
    return new ContinueStmt(location(data))
}
const LabelFactory:SlangASTFactory=(data, logger, build)=>{
    const name=token_get(data,'name')
    return new LabelStmt(location(data),name)
}
const GotoFactory:SlangASTFactory=(data, logger, build)=>{
    const name=token_get(data,'name')
    return new GotoStmt(location(data),name)
}
const DeleteFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    return new DeleteStmt(location(data),expr)
}
const IfFactory:SlangASTFactory=(data, logger, build)=>{
    const cond=generate<Expr>(data,'cond',build)!
    const then=generate<Stmt>(data,'then',build)!
    const has_else=has_child(data,'else')
    const _else=has_else?generate<Stmt>(child_get(data,'else'),'else',build)!:
        new ListStmt(location(data),[])
    return new IfStmt(location(data),cond,then,_else)
}
const SwitchCaseFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'value',build)!
    const stmt=generate<Stmt>(data,'stmt',build)!
    return new SwitchCaseStmt(location(data),expr,stmt)
}
const SwitchFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const cast_list=child_get<MatchResult>(data,'case')
    let cases:SwitchCaseStmt[]=[]
    each_child(cast_list,(index,item)=>{
        const case_stmt=build(item) as SwitchCaseStmt
        cases.push(case_stmt)
    })
    const has_default=has_child(data,'default')
    const _default=has_default?generate<Stmt>(child_get(data,'default'),'default',build)!:
        new ListStmt(location(data),[])
    return new SwitchStmt(location(data),expr,cases,_default)
}
const DoWhileFactory:SlangASTFactory=(data, logger, build)=>{
    const cond=generate<Expr>(data,'cond',build)!
    const stmt=generate<Stmt>(data,'stmt',build)!
    return new ListStmt(location(data),[
        stmt,
        new WhileStmt(location(data),cond,stmt)
    ])
}
const WhileFactory:SlangASTFactory=(data, logger, build)=>{
    const cond=generate<Expr>(data,'cond',build)!
    const stmt=generate<Stmt>(data,'stmt',build)!
    return new WhileStmt(location(data),cond,stmt)
}
const ForFactory:SlangASTFactory=(data, logger, build)=>{
    const init=generate<Stmt>(data,'init',build)!
    const cond=generate<Expr>(data,'cond',build)!
    const step=generate<Stmt>(data,'step',build)!
    const stmt=generate<Stmt>(data,'stmt',build)!
    if(!(init instanceof VarDeclStmt))
        logger.auto({
            level:'error',
            location:location(data),
            message:`for循环的init部分不是声明语句`
        })
    return new ForStmt(location(data),init as VarDeclStmt,cond,step,stmt)
}
const ForeachFactory:SlangASTFactory=(data, logger, build)=>{
    const name=token_get(data,'name')
    const expr=generate<Expr>(data,'expr',build)!
    const stmt=generate<Stmt>(data,'stmt',build)!
    //foreach(a:b){...}脱糖为
    //for(var it:auto=b.iter();it.hasNext();it.next()){var a:auto=it.value();...}
    ///
    //b.iter()
    const local=location(data)
    const iter=new ArgPostfixExpr(local,new MemberPostfixExpr(local,expr,name),[],[])
    //it.hasNext()
    const has_next=new ArgPostfixExpr(local,
        new MemberPostfixExpr(local,new IdentifierExpr(local,';it'),'hasNext'),
        [],[]
    )
    //it.next()
    const next=new ArgPostfixExpr(local,
        new MemberPostfixExpr(local,new IdentifierExpr(local,';it'),'next'),
        [],[]
    )
    //it.value()
    const value=new ArgPostfixExpr(local,
        new MemberPostfixExpr(local,new IdentifierExpr(local,';it'),'value'),
        [],[]
    )
    return new ForStmt(local,
        new VarDeclStmt(local,';it',new AutoType(local),iter),
        has_next,
        next,
        new ListStmt(local,[
            new VarDeclStmt(local,name,new AutoType(local),value),
            stmt
        ])
    )
}
const TryFactory:SlangASTFactory=(data, logger, build)=>{
    const try_stmt=generate<Stmt>(data,'try',build)!
    const catch_name=token_get(data,'name')
    const catch_type=generate<Type>(data,'type',build)!
    const catch_stmt=generate<Stmt>(data,'catch',build)!
    const finally_stmt=generate<Stmt>(data,'finally',build)!
    return new TryStmt(location(data),try_stmt,catch_name,catch_type,catch_stmt,finally_stmt)
}
const LockFactory:SlangASTFactory=(data, logger, build)=>{
    const expr=generate<Expr>(data,'expr',build)!
    const stmt=generate<Stmt>(data,'stmt',build)!
    return new LockStmt(location(data),expr,stmt)
}
const ListFactory:SlangASTFactory=(data, logger, build)=>{
    const stmt=generate<Stmt>(data,'stmt',build)!
    return new ListStmt(location(data),[stmt])
}
const StmtLineFactory:SlangASTFactory=(data, logger, build)=>{
    const stmt=generate<Stmt>(data,'stmt_data',build)!
    return new ListStmt(location(data),[stmt])
}
export function stmt_factory_register(factory:SlangFactory){
    return factory.Register('var_decl',VarDeclFactory)
        .Register('assign',AssignFactory)
        .Register('expr_stmt',ExprStmtFactory)
        .Register('await',AwaitFactory)
        .Register('throw',ThrowFactory)
        .Register('break',BreakFactory)
        .Register('continue',ContinueFactory)
        .Register('label',LabelFactory)
        .Register('goto',GotoFactory)
        .Register('delete',DeleteFactory)
        .Register('do_while',DoWhileFactory)
        .Register('switch',SwitchFactory)
        .Register('stmt_line',StmtLineFactory)
        .Register('switch_case',SwitchCaseFactory)
        .Register('switch',ForFactory)
        .Register('if',IfFactory)
        .Register('while',WhileFactory)
        .Register('for',ForFactory)
        .Register('foreach',ForeachFactory)
        .Register('try',TryFactory)
        .Register('lock',LockFactory)
        .Register('list',ListFactory)
}