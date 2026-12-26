import {SlangFactory} from '../../utils/factory'
import {MatchResult, SlangASTFactory} from '../../model'
import {Token} from '../../../lex/tokenizer/model'
import {Expr, Stmt, Type} from '../../../ast/decl'
import {AnyType, AutoType} from '../../../ast/slang/type'
import {location} from '../../utils/location'
import {
    ArgPostfixExpr,
    BinaryExpr,
    IdentifierExpr,
    MemberPostfixExpr,
    NotPrefixExpr,
    NullLiteralExpr
} from '../../../ast/slang/expr'
import {
    AssignStmt,
    AwaitStmt, BreakStmt,
    ContinueStmt, DeleteStmt,
    ExprStmt, ForStmt, GotoStmt, IfStmt, LabelStmt, ListStmt,
    ReturnStmt, SwitchCaseStmt, SwitchStmt,
    ThrowStmt, TryStmt,
    VarDeclStmt, WhileStmt
} from '../../../ast/slang/stmt'

const VarDeclFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const name=(data.index[1] as Token).value
    const type=build(data.index[3] as MatchResult) as Type
    const init:boolean=data.key.has('value')
    if(type instanceof AutoType&&!init)logger.auto({
        location:location(data),
        message:'在此处使用了auto类型,但是没有初始化,编译器无法占卜出你想要的类型',
        level:'error'
    })
    const value=init?build(data.key.get('value') as MatchResult) as Expr:new NullLiteralExpr(location(data))
    return new VarDeclStmt(location(data),name,type,value)
}
const AssignStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const left=build(data.index[0] as MatchResult) as Expr
    const right=build(data.index[2] as MatchResult) as Expr
    const op=(data.key.get('op')?.index[0] as Token).value
    return new AssignStmt(location(data),left,right,op)
}
const ExprStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    return new ExprStmt(location(data),build(data.index[0] as MatchResult) as Expr)
}
const AwaitStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    return new AwaitStmt(location(data),build(data.index[1] as MatchResult) as Stmt)
}
const ReturnStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const has_expr=data.key.has('expr')
    const expr=has_expr?build(data.key.get('expr')?.index[0] as MatchResult) as Expr:new NullLiteralExpr(location(data))
    return new ReturnStmt(location(data),expr)
}
const ThrowStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    return new ThrowStmt(location(data),build(data.index[1] as MatchResult) as Expr)
}
const BreakStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    return new BreakStmt(location(data))
}
const ContinueStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    return new ContinueStmt(location(data))
}
const LabelStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const name=(data.index[0] as Token).value
    return new LabelStmt(location(data),name)
}
const GotoStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const name=(data.index[1] as Token).value
    return new GotoStmt(location(data),name)
}
const DeleteStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    return new DeleteStmt(location(data),build(data.index[1] as MatchResult) as Expr)
}
const IfStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const cond=build(data.index[2] as MatchResult) as Expr
    const then=build(data.index[4] as MatchResult) as Stmt
    const _else=data.key.has('else')?build(data.key.get('else') as MatchResult) as Stmt:new ListStmt(location(data),[])
    return new IfStmt(location(data),cond,then,_else)
}
const SwitchCaseStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const cond=build(data.index[1] as MatchResult) as Expr
    const stmt=build(data.index[3] as MatchResult) as Stmt
    return new SwitchCaseStmt(location(data),cond,stmt)
}
const SwitchStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const expr=build(data.index[1] as MatchResult) as Expr
    const cases:SwitchCaseStmt[]=[]
    for(const case_item of (data.key.get('case') as MatchResult)!.index as MatchResult[])
        cases.push(build(case_item) as SwitchCaseStmt)
    const _default=data.key.has('default')?build(data.key.get('default') as MatchResult) as Stmt:new ListStmt(location(data),[])
    return new SwitchStmt(location(data),expr,cases,_default)
}
const DoWhileStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const cond=build(data.index[1] as MatchResult) as Expr
    const stmt=build(data.index[3] as MatchResult) as Stmt
    return new ListStmt(location(data),[
        stmt,
        new WhileStmt(location(data),cond,stmt)
    ])
}
const WhileStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const cond=build(data.index[1] as MatchResult) as Expr
    const stmt=build(data.index[3] as MatchResult) as Stmt
    return new WhileStmt(location(data),cond,stmt)
}
const ForStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const init=build(data.index[2] as MatchResult) as Stmt
    const cond=build(data.index[4] as MatchResult) as Expr
    const step=build(data.index[6] as MatchResult) as Stmt
    const stmt=build(data.index[8] as MatchResult) as Stmt
    if(!(init instanceof VarDeclStmt))logger.auto({
        location:location(data.index[2] as MatchResult),
        message:'for循环语句里的初始化语句不是初始化',
        level:'error'
    })
    return new ForStmt(location(data),
        init instanceof VarDeclStmt?init:
            new VarDeclStmt(location(data.index[2] as MatchResult),
                ';错误容错',
                new AnyType(location(data.index[2] as MatchResult)),
                new NullLiteralExpr(location(data.index[2] as MatchResult))
            )
        ,cond,step,stmt)
}
const ForeachStmtFactory:SlangASTFactory=(data:MatchResult,logger,build)=>{
    if(data==null)return null
    const name=(data.index[1] as Token).value
    const type=build(data.index[3] as MatchResult) as Type
    const expr=build(data.index[5] as MatchResult) as Expr
    const stmt=build(data.index[7] as MatchResult) as Stmt
    const _location=location(data)
    //foreach(x:y)脱糖为类似for(var FOR_VAR:auto=y.__iter();!FOR_VAR.hasNext();FOR_VAR.next()){var x=FOR_VAR.now();...}
    return new ForStmt(_location,
        new VarDeclStmt(_location,
            ';Foreach变量',
            new AutoType(_location),
            new ArgPostfixExpr(_location,new MemberPostfixExpr(_location,expr,'__iter'),[],[])),
        new NotPrefixExpr(_location,
            new ArgPostfixExpr(_location,
                new MemberPostfixExpr(_location,
                    new IdentifierExpr(_location,';Foreach变量'),'hasNext'
                ),[],[]
            )
        ),
        new ExprStmt(_location,
            new ArgPostfixExpr(_location,
                new MemberPostfixExpr(_location,new IdentifierExpr(_location,';Foreach变量'),'next'),
                [],[]
            )),
        new ListStmt(_location,[
            new VarDeclStmt(_location,name,new AutoType(_location),
                new ArgPostfixExpr(_location,
                    new MemberPostfixExpr(_location,new IdentifierExpr(_location,';Foreach变量'),'now'),
                    [],[]
                )
            ),
            stmt
        ])
    )
}
const TryStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const try_stmt=build(data.index[1] as MatchResult) as Stmt
    const has_catch=data.key.has('catch')
    const has_finally=data.key.has('finally')
    if(!has_catch&&!has_finally)return try_stmt
    const catch_name=has_catch?((data.key.get('catch') as MatchResult)?.index[2] as Token).value:''
    const catch_type=has_catch?build((data.key.get('catch') as MatchResult)?.index[4] as MatchResult) as Type:new AnyType(location(data))
    const catch_stmt=has_catch?build((data.key.get('catch') as MatchResult)?.index[6] as MatchResult) as Stmt:new ListStmt(location(data),[])
    const finally_stmt=has_finally?build((data.key.get('finally') as MatchResult)?.index[1] as MatchResult) as Stmt:new ListStmt(location(data),[])
    return new TryStmt(location(data),try_stmt,catch_name,catch_type,catch_stmt,finally_stmt)
}
const ListStmtFactory:SlangASTFactory=(data,logger,build)=>{
    if(data==null)return null
    const stmts:Stmt[]=[]
    for(const stmt of ((data.key.get('stmts') as MatchResult)?.index ?? []) as MatchResult[])
        stmts.push(build(stmt) as Stmt)
    return new ListStmt(location(data),stmts)
}
export function StmtFactory(factory:SlangFactory){
    return factory.Register('var_decl',VarDeclFactory)
        .Register('assign',AssignStmtFactory)
        .Register('expr_stmt',ExprStmtFactory)
        .Register('await_stmt',AwaitStmtFactory)
        .Register('return_stmt',ReturnStmtFactory)
        .Register('throw_stmt',ThrowStmtFactory)
        .Register('break_stmt',BreakStmtFactory)
        .Register('continue_stmt',ContinueStmtFactory)
        .Register('label_stmt',LabelStmtFactory)
        .Register('goto_stmt',GotoStmtFactory)
        .Register('delete_stmt',DeleteStmtFactory)
        .Register('if_stmt',IfStmtFactory)
        .Register('switch_case_stmt',SwitchCaseStmtFactory)
        .Register('switch_stmt',SwitchStmtFactory)
        .Register('do_while_stmt',DoWhileStmtFactory)
        .Register('while_stmt',WhileStmtFactory)
        .Register('for_stmt',ForStmtFactory)
        .Register('foreach_stmt',ForeachStmtFactory)
        .Register('try_stmt',TryStmtFactory)
        .Register('list_stmt',ListStmtFactory)
}