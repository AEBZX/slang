import {ASTNode, SlangFile, Stmt, Type, Zone} from '../ast/decl'
import {Logger} from '../../infrastructure/logger'
export interface Scope<K,V>{
    lookup(name:K):V|null
    force_lookup(name:K):V|null
    insert(name:K,data:V):void
    global_insert(name:K,data:V):void
    enter(split?:boolean):void
    leave():void
}
export interface Sema{
    path:string[]
    logger:Logger
    symbol:Scope<string,ASTNode>
    label:Scope<string,boolean>
    overload:Scope<string,number>
    implement:Scope<string,string[]>
    state:Map<string,boolean>
    static_operation:string[]
    static_cast:string[]
    static_cast_index:number
    real_type(type:Type,tool:Sema,generic?:Map<string,Type>):Type
    type_is(a:Type,b:Type,tool:Sema):boolean
    type_sub(child:Type,father:Type,tool:Sema):boolean
    //构建全局符号表,全局operation,cast,function标准化
    global_build(ast:ASTNode,tool:Sema):ASTNode
    //标记slib的声明信息的lib_ref=true
    slib_mark(ast:SlangFile[]):SlangFile[]
    //构建局部符号表和检查,operation,cast,function标准化
    decl_check(ast:ASTNode,tool:Sema):void
    //表达式类型检查
    expr_check(ast:ASTNode,tool:Sema):ASTNode
    goto_check(ast:Stmt|(Zone[]),tool:Sema):void
}
export type SemaFactory=(node:ASTNode,tool:Sema)=>ASTNode
