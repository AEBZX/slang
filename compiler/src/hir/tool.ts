import {PeepholeScope} from '../utils/lib/tool'
import {
    ASTTree,
    Await,
    Block,
    Class,
    Command,
    Expression,
    HIdentifierExpr,
    HIRTree,
    IdentifierExpr,
    IfStatement,
    Interface,
    LabelCommand,
    ListCommand,
    MemberPostfix,
    Module,
    TryStatement
} from '../utils'

export type slang_hir_visitor =(node:ASTTree, scope:HScope, call:(node:ASTTree,s?:HScope)=>HIRTree)=>HIRTree
export class HScope extends PeepholeScope{
    public index:number=1
    public link:Map<string,string>=new Map()
    public symbol:Map<string,number>=new Map()
    public unstatic_mark:number[]=[]
    public label:Map<string,number>=new Map()
    public alloc_offset:number
    public catch_list:Set<number>=new Set<number>()
    public global:HScope
    public parent:HScope
    public path=''
    public func=false
    constructor(parent:HScope,global:HScope,path:string='') {
        super(parent,global)
        this.path=path
    }
    mark(id:number){
        this.unstatic_mark.push(id)
    }
    get_mark(id:number):boolean{
        return this.unstatic_mark.includes(id)||this?.parent?.get_mark(id)
    }
    label_set(name:string,id:number){
        this.label.set(name,id)
    }
    label_get(name:string):number{
        if(this.label.has(name))return this.label.get(name)
        return this.parent?.label_get(name)
    }
    link_set(path:string,target:string){
        this.link.set(path,target)
    }
    link_get(path:string):string{
        return this.link.get(path)||this?.parent?.link_get(path)
    }
    symbol_set(name:string,id:number){
        this.symbol.set(name,id)
    }
    symbol_get(name:string):number{
        if(this.symbol.has(name))return this.symbol.get(name)
        return this.parent?.symbol_get(name)??this?.global?.symbol_get(name)
    }
    symbol_func_get(name:string):number{
        if(this.symbol.has(name))return this.symbol.get(name)
        if(this.func)return undefined
        return this.parent?.symbol_func_get(name)
    }
    alloc_get(name:string){
        if(this.symbol.has(name))return this.alloc_offset
        return this.parent?.alloc_get(name)??this.alloc_offset
    }
    id():number{
        if(!this.func)return this.parent.id()
        return this.index++
    }
    global_id(){
        return this.global.id()
    }
    enter(is_func=false,alloc:number=0):HScope{
        let ret=new HScope(this,this.global,this.path)
        ret.func=is_func
        ret.alloc_offset=is_func?alloc:this.alloc_offset
        ret.catch_list=is_func?new Set<number>():this.catch_list
        return ret
    }
    leave():HScope{
        return this.parent
    }
}
//分别在全局和当前作用域进行注册
export function register(scope:HScope,block:Block[]){
    for(const i of block) {
        scope = scope.enter()
        scope.path = scope.path == '' ? i.name : scope.path + '.' + i.name
        if(i.symbol_id<0)i.symbol_id=scope.global_id()
        const id=i.symbol_id
        scope.global.symbol_set(scope.path,id)
        if(i.modifiers.unstatic)
            scope.global.mark(id)
        if (i instanceof Class || i instanceof Interface || i instanceof Module)
            register(scope, i.children)
        scope = scope.leave()
    }
    const run=(path:string,_block:Block[])=>{
        for(const i of _block) {
            const _path = path == '' ? i.name : path + '.' + i.name
            if(i.symbol_id<0)i.symbol_id=scope.global_id()
            const id=i.symbol_id
            scope.symbol_set(_path, id)
            if(i.modifiers.unstatic)
                scope.mark(id)
            if (i instanceof Class || i instanceof Interface || i instanceof Module)
                run(_path, i.children)
        }
    }
    run('',block)
}
//如果是a.b.c.d.(...)的形式返回这个链,否则返回null
export function member_visit(member:Expression,call:(member:ASTTree,scope:HScope)=>HIRTree,scope:HScope):
    {chain:string[],catch_:boolean,alloc_offset:number,offset:boolean}{
    if(!(member instanceof MemberPostfix||member instanceof IdentifierExpr))return null
    if(member instanceof MemberPostfix&&!(member.expr instanceof MemberPostfix||member.expr instanceof IdentifierExpr))return null
    if(member instanceof IdentifierExpr)return {
        offset:(call(member,scope) as HIdentifierExpr).offset,
        chain:[member.name],
        catch_:member.catch_,
        alloc_offset:(call(member,scope) as HIdentifierExpr).alloc_offset
    }
    const last=member_visit(member.expr,call,scope)
    last.chain.push(member.name)
    return last
}
export function register_label(scope:HScope,command:Command){
    if(command instanceof LabelCommand)
        scope.label_set(command.name,scope.global_id())
    if(command instanceof ListCommand)
        for(const i of command.commands)
            register_label(scope,i)
    if(command instanceof Await)
        register_label(scope,command.command)
    if(command instanceof IfStatement){
        register_label(scope,command.commands)
        register_label(scope,command.else_)
    }
    if(command instanceof TryStatement){
        register_label(scope,command.commands)
        register_label(scope,command.catch_.command)
        register_label(scope,command.finally_)
    }
}