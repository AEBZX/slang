import {BlockType, Cast, Class, ClassType, Enum, File, Function, Interface, Module, NumberType, Operation, ReferenceType, Value, Variable} from '../utils'
import {join_path, slang_check_visitor} from './tool'

const Build_File:slang_check_visitor=(ast:File,scope,call)=>{
    const blocks=[]
    for(const module of ast.children){
        scope.path=module instanceof Value?(module.value instanceof NumberType?'number':'boolean'):module.name
        if(module instanceof Module){
            const existing=scope.global.get(scope.path)
            if(existing instanceof Module&&existing!==module){
                for(const item of module.children){
                    if(existing.children.includes(item))continue
                    existing.children.push(item)
                }
                existing.type=new BlockType(existing.global_local,existing.children.filter(i=>!i.modifiers._private))
                const path=scope.path
                for(const item of module.children){
                    scope.path=join_path(path,item.name)
                    call(item,1,scope)
                }
                scope.path=path
                continue
            }
        }
        blocks.push(module)
        call(module,1,scope)
    }
    ast.children=blocks
}
const Build_Module:slang_check_visitor=(ast:Module,scope,call)=>{
    ast.global_local=scope.path.split('.')
    scope.global.set(scope.path,ast)
    ast.type=new BlockType(ast.global_local,ast.children.filter(i=>!i.modifiers._private))
    const path=scope.path
    for(const item of ast.children) {
        scope.path=join_path(path,item.name)
        call(item, 1)
    }
    scope.path=path
}
const Build_Value:slang_check_visitor=(ast:Value,scope,call)=>{
    ast.global_local=scope.path.split('.')
    scope.global.set(scope.path,ast)
    for(const item of ast.children){
        if(item instanceof Operation)
            scope.operation_set(ast.value,item)
        if(item instanceof Cast)
            scope.cast_set(ast.value,item)
        call(item, 1)
    }
}
const Build_Enum:slang_check_visitor=(ast:Enum,scope,call)=>{
    ast.global_local=scope.path.split('.')
    scope.global.set(scope.path,ast)
}
const Build_Class_Interface:slang_check_visitor=(ast:Class|Interface,scope,call)=>{
    ast.global_local=scope.path.split('.')
    scope.global.set(scope.path,ast)
    ast.type=new BlockType(ast.global_local,ast.children.filter(i=>!i.modifiers._private))
    const host=new ClassType(ast.global_local,ast.children.filter(i=>
        i instanceof Operation||i instanceof Cast||i.modifiers.unstatic!==false))
    for(const item of ast.children)
        if(item instanceof Operation&&!item.command.params.has('this'))
            item.command.params=new Map([['this',new ReferenceType(host,'identifier')],...item.command.params])
    const path=scope.path
    for(const item of ast.children) {
        if(item instanceof Operation||item instanceof Cast){
            scope.path=path
            call(item, 1)
        } else {
            scope.path=join_path(path,item.name)
            call(item, 1)
        }
    }
    scope.path=path
}
const Build_Function:slang_check_visitor=(ast:Function,scope,call)=>{
    if(ast.modifiers.unstatic)return
    ast.global_local=scope.path.split('.')
    scope.global.set(scope.path,ast)
}
const Build_Operation:slang_check_visitor=(ast:Operation,scope,call)=>{
    ast.global_local=scope.path.split('.')
}
const Build_Cast:slang_check_visitor=(ast:Cast,scope,call)=>{
    ast.global_local=scope.path.split('.')
}
const Build_Variable:slang_check_visitor=(ast:Variable,scope,call)=>{
    if(ast.modifiers.unstatic)return
    ast.global_local=scope.path.split('.')
    scope.global.set(scope.path,ast)
}
export default new Map<any,slang_check_visitor>([
    [File,Build_File],
    [Module,Build_Module],
    [Value,Build_Value],
    [Enum,Build_Enum],
    [Class,Build_Class_Interface],
    [Interface,Build_Class_Interface],
    [Function,Build_Function],
    [Operation,Build_Operation],
    [Cast,Build_Cast],
    [Variable,Build_Variable],
])
