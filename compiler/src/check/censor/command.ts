import {slang_check_visitor} from '../tool'
import {
    Assign,
    Await,
    Break,
    Continue,
    Delete,
    DoWhileStatement,
    ExprCommand,
    ForeachStatement,
    ForStatement,
    IfStatement,
    ListCommand,
    ReferenceType,
    Return,
    SwitchStatement,
    Throw,
    TryStatement,
    VarDecl,
    VM,
    WhileStatement
} from '../../utils'

const Censor_Assign:slang_check_visitor=(ast:Assign,scope,call)=>{
    call(ast.data,0,scope)
    call(ast.value,0,scope)
}
const Censor_VarDecl:slang_check_visitor=(ast:VarDecl,scope,call)=>{
    if(ast.t instanceof ReferenceType&&ast.value==null)
        scope.thr('引用类型必须初始化',ast)
    call(ast.t,0,scope)
    call(ast.value,0,scope)
}
const Censor_Await:slang_check_visitor=(ast:Await,scope,call)=>{
    call(ast.command,0,scope)
}
const Censor_ExprCommand:slang_check_visitor=(ast:ExprCommand,scope,call)=>{
    call(ast.data,0,scope)
}
const Censor_Return:slang_check_visitor=(ast:Return,scope,call)=>{
    call(ast.data,0,scope)
}
const Censor_Break_Continue:slang_check_visitor=(ast:Break|Continue,scope,call)=>{
    if(!scope.loop())
        scope.thr('break/continue只能在循环中使用',ast)
}
const Censor_Throw:slang_check_visitor=(ast:Throw,scope,call)=>{
    call(ast.data,0,scope)
}
const Censor_VM:slang_check_visitor=(ast:VM,scope,call)=>{
    for(const param of ast.param)
        call(param,0,scope)
}
const Censor_Delete:slang_check_visitor=(ast:Delete,scope,call)=>{
    call(ast.expr,0,scope)
}
const Censor_If:slang_check_visitor=(ast:IfStatement,scope,call)=>{
    call(ast.condition,0,scope)
    call(ast.commands,0,scope)
    call(ast.else_,0,scope)
}
const Censor_Switch:slang_check_visitor=(ast:SwitchStatement,scope,call)=>{
    call(ast.condition,0,scope)
    for(const case_ of ast.case_list){
        call(case_.condition,0,scope)
        call(case_.commands,0,scope)
    }
    call(ast.default_,0,scope)
}
const Censor_While_DoWhile:slang_check_visitor=(ast:DoWhileStatement|WhileStatement,scope,call)=>{
    call(ast.condition,0,scope)
    const prev_loop=scope._loop
    scope._loop=true
    call(ast.commands,0,scope)
    scope._loop=prev_loop
}
const Censor_For:slang_check_visitor=(ast:ForStatement,scope,call)=>{
    for(const init of ast.init)
        call(init,0,scope)
    call(ast.condition,0,scope)
    for(const step of ast.step)
        call(step,0,scope)
    const prev_loop=scope._loop
    scope._loop=true
    call(ast.commands,0,scope)
    scope._loop=prev_loop
}
const Censor_Foreach:slang_check_visitor=(ast:ForeachStatement,scope,call)=>{
    call(ast.data,0,scope)
    const prev_loop=scope._loop
    scope._loop=true
    call(ast.commands,0,scope)
    scope._loop=prev_loop
}
const Censor_Try:slang_check_visitor=(ast:TryStatement,scope,call)=>{
    call(ast.commands,0,scope)
    call(ast.catch_.type,0,scope)
    call(ast.catch_.command,0,scope)
    call(ast.finally_,0,scope)
}
const Censor_List:slang_check_visitor=(ast:ListCommand,scope,call)=>{
    for(const command of ast.commands)
        call(command,0,scope)
}
export default new Map<any,slang_check_visitor>([
    [Assign,Censor_Assign],
    [VarDecl,Censor_VarDecl],
    [Await,Censor_Await],
    [ExprCommand,Censor_ExprCommand],
    [Return,Censor_Return],
    [Break,Censor_Break_Continue],
    [Continue,Censor_Break_Continue],
    [Throw,Censor_Throw],
    [VM,Censor_VM],
    [Delete,Censor_Delete],
    [IfStatement,Censor_If],
    [SwitchStatement,Censor_Switch],
    [DoWhileStatement,Censor_While_DoWhile],
    [WhileStatement,Censor_While_DoWhile],
    [ForStatement,Censor_For],
    [ForeachStatement,Censor_Foreach],
    [TryStatement,Censor_Try],
    [ListCommand,Censor_List]
])