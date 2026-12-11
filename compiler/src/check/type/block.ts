import {
    BlockType,
    Cast,
    Class,
    ClassType,
    File,
    Function,
    Interface,
    LambdaType,
    Module,
    Operation,
    ReferenceType,
    Value,
    Variable,
    VoidType
} from '../../utils'
import {instance_field, slang_check_visitor, symbol_iden, type_view} from '../tool'

const Type_File:slang_check_visitor=(ast:File,scope,call)=>{
    scope=scope.enter(false,true)
    for(const link of ast.links)
        scope.set(link.as,type_view(scope.get(link.module.join('.'))))
    symbol_iden(ast.children,scope)
    for(const item of ast.children)
        call(item,3,scope)
    scope=scope.leave()
}
const Type_Module:slang_check_visitor=(ast:Module,scope,call)=>{
    ast.type=new BlockType(ast.global_local,ast.children.filter(i=>!i.modifiers._private))
    scope=scope.enter(false,true)
    scope.set('up',new BlockType(scope.global.path.split('.'),ast.children))
    symbol_iden(ast.children,scope)
    for(const item of ast.children)
        call(item,3,scope)
    scope=scope.leave()
}
const Type_Value:slang_check_visitor=(ast:Value,scope,call)=>{
    scope=scope.enter(false,true)
    for(const item of ast.children)
        call(item,3,scope)
    scope=scope.leave()
}
const Type_Class_Interface:slang_check_visitor=(ast:Class|Interface,scope,call)=>{
    ast.type=new BlockType(ast.global_local,ast.children.filter(i=>!i.modifiers._private))
    scope=scope.enter(false,true)
    scope.set('up',new BlockType(ast.global_local,ast.children.filter(i=>!i.modifiers.unstatic)))
    scope.set('this',new ClassType(ast.global_local,instance_field(ast.children,true)))
    if(ast.implement!=null){
        call(ast.implement,3,scope)
        scope.implement_set(ast.global_local,ast.implement as ClassType)
    }
    symbol_iden(ast.children,scope)
    for(const item of ast.children)
        call(item,3,scope)
    scope=scope.leave()
}
const Type_Function:slang_check_visitor=(ast:Function,scope,call)=>{
    ast.type=new LambdaType(ast.generic,ast.params,ast.return_type,true,ast.name)
    scope=scope.enter(true)
    const this_type=scope.get('this')
    if(ast.modifiers.unstatic&&ast.name!='constructor'&&this_type instanceof ClassType)
        scope.set('this',new ReferenceType(this_type,'identifier'))
    for(const [name,type] of ast.generic)
        scope.set_generic(name,type)
    for(const [name,type] of ast.params)
        scope.set(name,type)
    for(const type of ast.generic.values())
        call(type,3,scope)
    for(const type of ast.params.values())
        call(type,3,scope)
    scope.ret=ast.return_type
    call(ast.commands,3,scope)
    call(ast.return_type,3,scope)
    scope=scope.leave()
}
const Type_Variable:slang_check_visitor=(ast:Variable,scope,call)=>{
    call(ast.t,3,scope)
    call(ast.value,3,scope)
}
const Type_Operation:slang_check_visitor=(ast:Operation,scope,call)=>{
    const host=scope.get('this')
    const host_type=host instanceof ReferenceType?host.t:host
    if(host_type instanceof ClassType&&!ast.command.params.has('this'))
        ast.command.params=new Map([['this',new ReferenceType(host_type,'identifier')],...ast.command.params])
    scope=scope.enter()
    scope.set('this',host_type!=null?new ReferenceType(host_type,'identifier'):new VoidType())
    call(ast.command,3,scope)
    scope=scope.leave()
}
const Type_Cast:slang_check_visitor=(ast:Cast,scope,call)=>{
    call(ast.t,3,scope)
    call(ast.command,3,scope)
}
export default new Map<any,slang_check_visitor>([
    [File,Type_File],
    [Module,Type_Module],
    [Value,Type_Value],
    [Class,Type_Class_Interface],
    [Interface,Type_Class_Interface],
    [Function,Type_Function],
    [Variable,Type_Variable],
    [Operation,Type_Operation],
    [Cast,Type_Cast]
])