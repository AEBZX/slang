import {reset_loops, slang_desugar_visitor} from './tool'

import {
    AddressPrefix,
    Block,
    BooleanType,
    Cast,
    Class,
    ClassType,
    Command,
    Enum,
    Expression,
    File,
    Function,
    IdentifierExpr,
    Interface,
    LambdaExpression,
    LambdaType,
    ListCommand,
    Modifier,
    Module,
    NullLiteral,
    NumberLiteral,
    NumberType,
    Operation,
    ReferenceType,
    Return,
    Value,
    VarDecl,
    Variable,
    VoidType
} from '../utils'

const D_File:slang_desugar_visitor=(node:File,call)=>{
    node.children=node.children.map(call) as Block[]
    return node
}
const D_Module:slang_desugar_visitor=(node:Module,call)=>{
    reset_loops()
    node.children=node.children.map(call) as Block[]
    return node
}
const D_Class_Interface:slang_desugar_visitor=(node:Interface|Class,call)=>{
    for(const child of node.children)
        if(child instanceof Function){
            child.host_local=node.global_local
            child.host_children=node.children
        }
    node.children=node.children.map(call) as Block[]
    return node
}
const D_Function:slang_desugar_visitor=(node:Function,call)=>{
    const host_local=node.host_local
    const host_children=node.host_children
    const class_type=host_local==null
        ?new VoidType()
        :new ClassType(host_local,host_children??[])
    const method=node.modifiers.unstatic&&node.name!='constructor'&&!node.operation
    const this_type=method?new ReferenceType(class_type):class_type
    if(method)
        node.params=new Map([...node.params,['this',this_type]])
    const commands=node.name=='constructor'
        ?new ListCommand([new VarDecl('this',class_type,new NullLiteral('')),node.commands,new Return(new IdentifierExpr('this'))])
        :node.commands
    node.commands=call(commands) as Command
    return new Variable(node.modifiers,node.name+'@'+node.index,
        new LambdaType(node.generic,node.params,node.return_type),
        new LambdaExpression(node.generic,node.params,node.return_type,node.commands))
}
const D_Value:slang_desugar_visitor=(node:Value,call)=>{
    return call(new Module(node.modifiers,node instanceof BooleanType?'boolean':'number',node.children))
}
const D_Operation:slang_desugar_visitor=(node:Operation,call)=>{
    const first=Array.from(node.command.params.keys())[0]
    let commands=node.command.body
    if(first!=null){
        const param_type=node.command.params.get(first)
        const self=new IdentifierExpr(first)
        self.type=new ReferenceType(param_type,'identifier')
        if(param_type instanceof ReferenceType){
            commands=new ListCommand([
                new VarDecl('this',param_type,new AddressPrefix(self)),
                node.command.body
            ])
        }else{
            const target=new IdentifierExpr('this')
            target.type=new ReferenceType(param_type,'identifier')
            commands=new ListCommand([
                new VarDecl('this',param_type,self),
                node.command.body
            ])
        }
    }
    const fn=new Function(node.modifiers,node.oper,new Map(),node.command.params,node.command.ret,commands)
    fn.operation=true
    fn.index=node.index
    return call(fn)
}
const D_Cast:slang_desugar_visitor=(node:Cast,call)=>{
    const fn=new Function(node.modifiers,'cast',new Map(),node.command.params,node.command.ret,node.command.body)
    fn.index=node.id
    return call(fn)
}
const D_Enum:slang_desugar_visitor=(node:Enum,call)=>{
    return new Module(node.modifiers,node.name,
        node.children.map(((i,index)=>{
            return new Variable(new Modifier(false,false,false),
                i,new NumberType(),new NumberLiteral(''+index))
        }))
    )
}
const D_Variable:slang_desugar_visitor=(node:Variable,call)=>{
    //variable不oper/cast
    return new Variable(node.modifiers,node.name,node.t,call(node.value) as Expression)
}
export default new Map<any,slang_desugar_visitor>([
    [File,D_File],
    [Module,D_Module],
    [Variable,D_Variable],
    [Class,D_Class_Interface],
    [Interface,D_Class_Interface],
    [Function,D_Function],
    [Value,D_Value],
    [Operation,D_Operation],
    [Cast,D_Cast],
    [Enum,D_Enum]
])