import {current_loop, de_cond, de_operation, loop_name, pop_loop, push_loop, slang_desugar_visitor} from './tool'

import {
    AAssign,
    AddAssign,
    AddExpression,
    AndAssign,
    AndExpression,
    ArrayExpression,
    ArrayType,
    Assign,
    Await,
    BooleanType,
    Break,
    Command,
    Continue,
    Delete,
    DivAssign,
    DivExpression,
    DoWhileStatement,
    EqualExpression,
    ExprCommand,
    Expression,
    ForeachStatement,
    ForStatement,
    GotoCommand,
    IdentifierExpr,
    IfStatement,
    IncrementPrefix,
    IndexPostfix,
    InequalExpression,
    LabelCommand,
    LessExpression,
    ListCommand,
    ModAssign,
    ModExpression,
    MulAssign,
    MulExpression,
    NullLiteral,
    NumberLiteral,
    NumberType,
    OrAssign,
    OrExpression,
    ReferencePrefix,
    ReferenceType,
    Return,
    ShlAssign,
    ShlExpression,
    ShrAssign,
    ShrExpression,
    SubAssign,
    SubExpression,
    SwitchStatement,
    Throw,
    VarDecl,
    VM,
    VoidType,
    WhileStatement,
    XorAssign,
    XorExpression
} from '../utils'

const D_Assign:slang_desugar_visitor=(node:Assign,call)=>{
    node.data=call(node.data) as Expression
    node.value=call(node.value) as Expression
    if(node.oper!=null)
        return call(new ExprCommand(de_operation(node,node.data,node.oper,node.value) as Expression)) as Expression
    if(node instanceof AddAssign)node.value=new AddExpression(node.data,node.value)
    if(node instanceof SubAssign)node.value=new SubExpression(node.data,node.value)
    if(node instanceof MulAssign)node.value=new MulExpression(node.data,node.value)
    if(node instanceof DivAssign)node.value=new DivExpression(node.data,node.value)
    if(node instanceof ModAssign)node.value=new ModExpression(node.data,node.value)
    if(node instanceof AndAssign)node.value=new AndExpression(node.data,node.value)
    if(node instanceof OrAssign)node.value=new OrExpression(node.data,node.value)
    if(node instanceof XorAssign)node.value=new XorExpression(node.data,node.value)
    if(node instanceof ShlAssign)node.value=new ShlExpression(node.data,node.value)
    if(node instanceof ShrAssign)node.value=new ShrExpression(node.data,node.value)
    return new AAssign(node.data,node.value)
}
const D_VarDecl:slang_desugar_visitor=(node:VarDecl,call)=>{
    if(node.value==null){
        if(node.name=='this')return new AAssign(new IdentifierExpr('this'),new NullLiteral(null))
        return new ListCommand([])
    }
    //如果是需要处理ref需要撤销de_ref
    const is_ref=node.value.type instanceof ReferenceType&&node.value.type.literal=='call'
    node.value=call(node.value) as Expression
    //operation
    if(node.oper!=null){
        const ret=de_operation(node,(()=>{const id=new IdentifierExpr(node.name);id.type=node.t;return id})(),node.oper,node.value,new NumberLiteral('0'))
        if(ret instanceof Expression)return new AAssign(new IdentifierExpr(node.name),call(ret) as Expression)
        if(ret instanceof VarDecl)return new AAssign(new IdentifierExpr(ret.name),ret.value)
    }
    if(is_ref)node.value=(node.value as ReferencePrefix).expr
    return new AAssign(new IdentifierExpr(node.name),node.value)
}
const D_Await:slang_desugar_visitor=(node:Await,call)=>{
    node.command=call(node.command) as Command
    return node
}
const D_Return:slang_desugar_visitor=(node:Return,call)=>{
    const is_ref=node.data.type instanceof ReferenceType&&node.data.type.literal=='call'
    node.data=call(node.data) as Expression
    if(is_ref)node.data=(node.data as ReferencePrefix).expr
    return node
}
const D_ExprCommand:slang_desugar_visitor=(node:ExprCommand,call)=>{
    node.data=call(node.data) as Expression
    return new AAssign(new IdentifierExpr(';Im air'),node.data)
}
const D_Throw:slang_desugar_visitor=(node:Throw,call)=>{
    node.data=call(node.data) as Expression
    return node
}
const D_Continue:slang_desugar_visitor=(node:Continue,call)=>{
    const id=current_loop()
    return new GotoCommand(id==null?'continue':loop_name('continue',id))
}
const D_Break:slang_desugar_visitor=(node:Break,call)=>{
    const id=current_loop()
    return new GotoCommand(id==null?'break':loop_name('break',id))
}
const D_VM:slang_desugar_visitor=(node:VM,call)=>{
    node.param=node.param.map(call) as Expression[]
    return node
}
const D_Delete:slang_desugar_visitor=(node:Delete,call)=>{
    const is_ref=node.expr.type instanceof ReferenceType&&node.expr.type.literal=='call'
    node.expr=call(node.expr) as Expression
    if(is_ref)node.expr=(node.expr as ReferencePrefix).expr
    return node
}
const D_If:slang_desugar_visitor=(node:IfStatement,call)=>{
    node.condition=call(de_cond(node.condition)) as Expression
    node.commands=call(node.commands) as Command
    node.else_=call(node.else_) as Command
    return node
}
const D_While:slang_desugar_visitor=(node:WhileStatement,call)=>{
    const id=push_loop()
    const ret=call(new ListCommand([
        new LabelCommand(loop_name('while',id)),
        new IfStatement(node.condition,new ListCommand([]),new GotoCommand(loop_name('break',id))),
        node.commands,
        new LabelCommand(loop_name('continue',id)),
        new GotoCommand(loop_name('while',id)),
        new LabelCommand(loop_name('break',id))
    ]))
    pop_loop()
    return ret
}
const D_DoWhile:slang_desugar_visitor=(node:DoWhileStatement,call)=>{
    return call(new ListCommand([
        node.commands,
        new WhileStatement(node.condition,node.commands)
    ]))
}
const D_For:slang_desugar_visitor=(node:ForStatement,call)=>{
    return call(new ListCommand([
        ...node.init,
        new WhileStatement(node.condition,
            new ListCommand([
                node.commands,
                ...node.step
            ])
        )
    ]))
}
const D_Foreach:slang_desugar_visitor=(node:ForeachStatement,call)=>{
    const element_type=node.data.type instanceof ArrayType?node.data.type.t:new VoidType()
    let end:Expression
    if(node.data instanceof ArrayExpression)
        end=new LessExpression(new IdentifierExpr('for@index'),new NumberLiteral(String(node.data.elements.length)))
    else
        end=new InequalExpression(new IndexPostfix(node.data,new IdentifierExpr('for@index')),new NullLiteral(null))
    end.type=new BooleanType()
    return call(new ForStatement(
        [new VarDecl('for@index',new NumberType(),new NumberLiteral('0'))],
        end,
        [new IncrementPrefix(new IdentifierExpr('for@index'))],
        new ListCommand([
            new VarDecl(node.iden,element_type,new IndexPostfix(node.data,new IdentifierExpr('for@index'))),
            node.commands
        ])
    ))
}
const D_Switch:slang_desugar_visitor=(node:SwitchStatement,call)=>{
    const build=(index:number)=>{
        if(index==node.case_list.length)return node.default_
        const cast_list=node.case_list[index]
        const cond=new EqualExpression(node.condition,cast_list.condition)
        cond.type=new BooleanType()
        return new IfStatement(cond,cast_list.commands,build(index+1))
    }
    return call(build(0))
}
const D_ListCommand:slang_desugar_visitor=(node:ListCommand,call)=>{
    node.commands=node.commands.map(call) as Command[]
    return node
}
export default new Map<any,slang_desugar_visitor>([
    [Assign,D_Assign],
    [VarDecl,D_VarDecl],
    [Await,D_Await],
    [Return,D_Return],
    [ExprCommand,D_ExprCommand],
    [Throw,D_Throw],
    [Continue,D_Continue],
    [Break,D_Break],
    [VM,D_VM],
    [Delete,D_Delete],
    [IfStatement,D_If],
    [WhileStatement,D_While],
    [DoWhileStatement,D_DoWhile],
    [ForStatement,D_For],
    [ForeachStatement,D_Foreach],
    [SwitchStatement,D_Switch],
    [ListCommand,D_ListCommand]
])