import {AwaitStmt, ForStmt, IfStmt, LabelStmt, ListStmt, LockStmt, SwitchStmt, TryStmt, WhileStmt} from '../../../ast/slang/stmt'
import {Sema} from '../../model'
import {Stmt} from '../../../ast/decl'

function LabelFactory(node:LabelStmt,tool:Sema){
    if(tool.label.lookup(node.label)!=null)
        tool.logger.auto({message:`${node.label}已经存在了`,location:node.location,level:'error'})
    tool.label.insert(node.label,true)
}
function AwaitStmtFactory(node:AwaitStmt,tool:Sema,build:(node:Stmt)=>void){
    build(node.stmt)
}
function IfStmtFactory(node:IfStmt,tool:Sema,build:(node:Stmt)=>void){
    build(node.then)
    build(node.otherwise)
}
function WhileStmtFactory(node:WhileStmt,tool:Sema,build:(node:Stmt)=>void){
    build(node.body)
}
function ForStmtFactory(node:ForStmt,tool:Sema,build:(node:Stmt)=>void){
    build(node.step)
    build(node.body)
}
function SwitchStmtFactory(node:SwitchStmt,tool:Sema,build:(node:Stmt)=>void){
    for(const item of node.case_)
        build(item.stmt)
    build(node.default_)
}
function TryStmtFactory(node:TryStmt,tool:Sema,build:(node:Stmt)=>void){
    build(node.try_body)
    build(node.catch_body)
    build(node.finally_body)
}
function LockStmtFactory(node:LockStmt,tool:Sema,build:(node:Stmt)=>void){
    build(node.body)
}
function ListFactory(node:ListStmt,tool:Sema,build:(node:Stmt)=>void){
    for(const item of node.stmts)
        build(item)
}
export function SlangBuild(node:Stmt,tool:Sema){
    const build=(node_:Stmt)=>{SlangBuild(node_,tool)}
    if(node instanceof LabelStmt)
        LabelFactory(node,tool)
    if(node instanceof AwaitStmt)
        AwaitStmtFactory(node,tool,build)
    if(node instanceof IfStmt)
        IfStmtFactory(node,tool,build)
    if(node instanceof WhileStmt)
        WhileStmtFactory(node,tool,build)
    if(node instanceof ForStmt)
        ForStmtFactory(node,tool,build)
    if(node instanceof SwitchStmt)
        SwitchStmtFactory(node,tool,build)
    if(node instanceof TryStmt)
        TryStmtFactory(node,tool,build)
    if(node instanceof LockStmt)
        LockStmtFactory(node,tool,build)
    if(node instanceof ListStmt)
        ListFactory(node,tool,build)
}