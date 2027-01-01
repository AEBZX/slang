import {Command, Stmt, Zone} from '../../../ast/decl'
import {
    AwaitStmt,
    ForStmt,
    GotoStmt,
    IfStmt,
    LabelStmt,
    ListStmt,
    LockStmt,
    SwitchCaseStmt,
    SwitchStmt,
    TryStmt,
    VarDeclStmt,
    WhileStmt
} from '../../../ast/slang/stmt'
import {AnyType, NumberType} from '../../../ast/type'
import {JmpCommand, JzCommand} from '../../../ast/sasm/command'
import {LiteralOperand} from '../../../ast/sasm/operand'
import {TEST_LOCATION, nullExpr} from '../../utils/test/helper'

export function labelOf(label:string):LabelStmt{
    return new LabelStmt(TEST_LOCATION,label)
}

export function gotoOf(label:string):GotoStmt{
    return new GotoStmt(TEST_LOCATION,label)
}

export function listOf(...stmts:Stmt[]):ListStmt{
    return new ListStmt(TEST_LOCATION,stmts)
}

export function ifOf(then:Stmt,otherwise:Stmt=listOf()):IfStmt{
    return new IfStmt(TEST_LOCATION,nullExpr(),then,otherwise)
}

export function whileOf(body:Stmt):WhileStmt{
    return new WhileStmt(TEST_LOCATION,nullExpr(),body)
}

export function forOf(step:Stmt,body:Stmt):ForStmt{
    const init=new VarDeclStmt(TEST_LOCATION,'i',new NumberType(TEST_LOCATION),nullExpr(),false)
    return new ForStmt(TEST_LOCATION,init,nullExpr(),step,body)
}

export function switchOf(case_stmt:Stmt,default_stmt:Stmt):SwitchStmt{
    const item=new SwitchCaseStmt(TEST_LOCATION,nullExpr(),case_stmt)
    return new SwitchStmt(TEST_LOCATION,nullExpr(),[item],default_stmt)
}

export function tryOf(try_body:Stmt,catch_body:Stmt,finally_body:Stmt):TryStmt{
    return new TryStmt(TEST_LOCATION,try_body,'e',new AnyType(TEST_LOCATION),catch_body,finally_body)
}

export function lockOf(body:Stmt):LockStmt{
    return new LockStmt(TEST_LOCATION,nullExpr(),body)
}

export function awaitOf(stmt:Stmt):AwaitStmt{
    return new AwaitStmt(TEST_LOCATION,stmt)
}

export function zoneOf(name:string,command:Command[]=[]):Zone{
    return new Zone(TEST_LOCATION,name,command)
}

export function jmpOf(label:string):JmpCommand{
    return new JmpCommand(TEST_LOCATION,label)
}

export function jzOf(cond:string,true_goto:string,false_goto:string):JzCommand{
    return new JzCommand(TEST_LOCATION,new LiteralOperand(TEST_LOCATION,cond),true_goto,false_goto)
}
