import {
    class_generic_type,
    fast_cast,
    fast_operation,
    generic_field_get,
    param_best,
    param_cast,
    param_check,
    replace_right_type,
    Scope,
    slang_check_visitor,
    to_right,
    type_is,
    type_view
} from '../tool'
import {
    AddressPrefix,
    ArgumentsPostfix,
    ArrayExpression,
    ArrayType,
    BinaryExpression,
    BitNotPrefix,
    Block,
    BlockType,
    BooleanLiteral,
    BooleanType,
    Class,
    ClassType,
    convert,
    DecrementPostfix,
    DecrementPrefix,
    Function,
    IdentifierExpr,
    IncrementPostfix,
    IncrementPrefix,
    IndexPostfix,
    Interface,
    LambdaExpression,
    LambdaType,
    MemberPostfix,
    MinusPrefix,
    Module,
    NewPrefix,
    NotPrefix,
    NullLiteral,
    NumberLiteral,
    NumberType,
    PointType,
    ReferencePrefix,
    ReferenceType,
    StringLiteral,
    TernaryExpression,
    Type,
    TypePrefix,
    Variable,
    VoidType
} from '../../utils'

const Type_Number:slang_check_visitor=(ast:NumberLiteral,scope,call)=>{
    const data=convert(ast.value)
    if(typeof data=='string'){
        ast.type=new NumberType()
        return
    }
    ast.type=new ArrayType(new ArrayType(new NumberType()))
}
const Type_Boolean:slang_check_visitor=(ast:BooleanLiteral,scope,call)=>{
    ast.type=new BooleanType()
}
const Type_String:slang_check_visitor=(ast:StringLiteral,scope,call)=>{
    //如果只有一个元素当成char也就是一个number
    if(ast.value.length<=1){
        ast.type=new NumberType()
        return
    }
    ast.type=new ArrayType(new NumberType())
}
const Type_Null:slang_check_visitor=(ast:NullLiteral,scope,call)=>{
    ast.type=new VoidType()
}
const Type_Identifier:slang_check_visitor=(ast:IdentifierExpr,scope,call)=>{
    let s:Scope|null=scope
    let crossed=false
    let found=false
    while(s){
        if(s.symbol.get(ast.name)){found=!crossed||s.block;break}
        if(s.func)crossed=true
        s=s.parent
    }
    if(!found)ast.catch_=true
    const sym:Type|Block=scope.get(ast.name)
    let sym_type:Type=sym
    if(sym instanceof Module)
        sym_type=new BlockType(sym.global_local??[ast.name],sym.children)
    else if(sym instanceof Class||sym instanceof Interface){
        if(sym.type==null)sym.type=new BlockType(sym.global_local??[ast.name],sym.children)
        sym_type=sym.type
    }else if(sym instanceof Block&&sym.type!=null&&(sym.type instanceof ClassType||sym.type instanceof BlockType)&&sym.type.local!=null)
        sym_type=sym.type
    let right_type:any=sym_type
    while(right_type instanceof ReferenceType)right_type=right_type.t
    if(right_type instanceof ClassType&&right_type.generic!=null&&right_type.generic.length>0){
        const block=scope.get(right_type.local.join('.'))
        if(block instanceof Class||block instanceof Interface)
            sym_type=replace_right_type(sym_type,class_generic_type(block,right_type.generic,scope))
    }
    ast.type=new ReferenceType(sym_type,'identifier')
}
const Type_Array:slang_check_visitor=(ast:ArrayExpression,scope,call)=>{
    for(const item of ast.elements)
        call(item,3,scope)
    let type:Type=new VoidType()
    //求最小超类型作为数组的类型
    for(const item of ast.elements)
        type=type_is(type,item.type,scope)
    ast.type=new ArrayType(type)
}
const Type_Lambda:slang_check_visitor=(ast:LambdaExpression,scope,call)=>{
    for(const generic of ast.generic.values())
        call(generic,3,scope)
    for(const param of ast.params.values())
        call(param,3,scope)
    //func=true:lambda 是函数边界,捕获判定以它为界
    scope=scope.enter(true)
    for(const [name,type] of ast.generic)
        scope.set_generic(name,type)
    for(const [name,type] of ast.params)
        scope.set(name,type)
    scope.ret=ast.ret
    call(ast.body,3,scope)
    call(ast.ret,3,scope)
    scope=scope.leave()
    ast.type=new LambdaType(ast.generic,ast.params,ast.ret)
}
const Type_Inc_Dec:slang_check_visitor=(ast:IncrementPostfix|DecrementPostfix,scope,call)=>{
    call(ast.expr,3,scope)
    ast.type=new VoidType()
    //先看重载,++/-- 的 operation 签名为 (操作数)
    if(fast_operation(scope,ast,ast instanceof IncrementPostfix?'++':'--',ast.expr.type))
        return
    ast.type=new NumberType()
    //内置路径:操作数必须是 number 左值(引用)——剥全部引用层后判断
    if(ast.expr.type instanceof ReferenceType&&to_right(ast.expr.type) instanceof NumberType)
        return
    scope.thr('++/--只能应用于左值number类型,或者应用到重载',ast)
}
const Type_Member:slang_check_visitor=(ast:MemberPostfix,scope,call)=>{
    call(ast.expr,3,scope)
    ast.type=new VoidType()
    const block_type=type_view(ast.expr.type)
    if(!(block_type instanceof ClassType||block_type instanceof BlockType)){
        scope.thr('不是类或者模块,不可进行.运算',ast)
        return
    }
    const member=block_type.field.find(i=>i.name==ast.name)
    if(member==null){
        scope.thr('找不到字段'+ast.name,ast)
        return
    }
    if(member instanceof Function)
        ast.type=member.type
    else if(member instanceof Variable){
        //实例字段访问产生左值引用;静态变量仍是值
        ast.type=block_type instanceof ClassType?new ReferenceType(member.t,"identifier"):member.t
    }
    else if(member instanceof Module){
        if(member.type==null)member.type=new BlockType(member.global_local??[member.name],member.children)
        ast.type=member.type
    }
    else if(member instanceof Class||member instanceof Interface){
        if(member.type==null)member.type=new BlockType(member.global_local??[member.name],member.children)
        ast.type=member.type
    }
    else
        scope.thr('字段'+ast.name+'不可通过.访问',ast)
    if(ast.expr.type instanceof ReferenceType&&member instanceof Function)
        ast.type=new ReferenceType(ast.type)
}
const Type_Index:slang_check_visitor=(ast:IndexPostfix,scope,call)=> {
    call(ast.expr, 3)
    call(ast.index, 3)
    ast.type=new VoidType()
    if (fast_operation(scope,ast,'[]',ast.expr.type,ast.index)){
        const host=type_view(ast.expr.type)
        if(host instanceof ClassType)ast.call_target=host.local.join('.')+'.'+ast['oper']
        return
    }
    if (to_right(ast.expr.type) instanceof ArrayType && to_right(ast.index.type) instanceof NumberType) {
        ast.type = new ReferenceType((to_right(ast.expr.type) as ArrayType).t, 'identifier')
        return
    }
    const cast_expr=fast_cast(scope,ast,ast.expr.type,new ArrayType(new VoidType()))
    const cast_index=fast_cast(scope,ast,ast.index.type,new NumberType())
    if(cast_expr&&cast_index)
        return
    scope.thr('不能当作array[number],[]重载不存在,而且类型转换失败',ast)
}
const Type_Arguments:slang_check_visitor=(ast:ArgumentsPostfix,scope,call)=>{
    call(ast.expr,3,scope)
    for(const item of ast.generic)
        call(item,3,scope)
    for(const item of ast.args)
        call(item,3,scope)
    //是不是lambda_type
    const expr_type=type_view(ast.expr.type)
    //new A()这种容易炸
    if(fast_operation(scope,ast,'()',ast.expr.type,...ast.args)&&!scope.in_new)
        return
    if(expr_type instanceof LambdaType){
        //是否是overload(是不是函数,不是函数当lambda变量)
        //成员方法调用需要绑定函数符号,否则构造函数内调用会落到 CALL 0
        if(ast.expr instanceof MemberPostfix){
            const mhost=type_view(ast.expr.expr.type)
            if(mhost instanceof ClassType){
                const member=mhost.field.find(i=>i instanceof Function&&i.name==(<MemberPostfix>ast.expr).name)
                if(member instanceof Function)
                    ast.call_target=mhost.local.join('.')+'.'+member.name+'@'+member.index
            }
        }
        if(!expr_type.overload){
            if(param_check(ast,expr_type.params,ast.args.map(i=>i.type),expr_type.generic,ast.generic,scope)||
                param_cast(scope,expr_type.params,ast.args,expr_type.generic,ast.generic,true)){
                ast.type=expr_type.returnType
                ast.param_refs=[...expr_type.params.values()].map(t=>t instanceof ReferenceType)
                return
            }
            scope.thr('参数或者泛型不相容',ast)
            return
        }
        //函数调用:成员调用取宿主 field,普通调用取符号表
        let candidates:Function[]
        if(ast.expr instanceof MemberPostfix){
            const host=type_view(ast.expr.expr.type)
            candidates=(host instanceof BlockType||host instanceof ClassType)
                ?host.field.filter((i):i is Function=>i instanceof Function&&i.name== (<MemberPostfix>ast.expr).name)
                :[]
            if(host instanceof ClassType&&host.generic!=null&&host.generic.length>0){
                const block=scope.get(host.local.join('.'))
                if(block instanceof Class){
                    const map=new Map<string,Type>()
                    let gi=0
                    for(const key of block.generic.keys())map.set(key,host.generic[gi++])
                    candidates=candidates.map(f=>generic_field_get(f,map) as Function)
                }
            }
        }else{
            const name=(ast.expr as IdentifierExpr).name
            const sym=scope.get(name)
            candidates=sym instanceof Function?(sym.overloads??[sym]):[]
        }
        const exact=candidates.filter(i=>param_check(ast,i.params,ast.args.map(i=>i.type),i.generic,ast.generic,scope))
        candidates=exact.length>0?exact:candidates.filter(i=>param_cast(scope,i.params,ast.args,i.generic,ast.generic,false))
        //具体性决策
        const survivors=candidates.filter(i=>{
            for(const other of candidates){
                if(other==i)continue
                if(param_best(Array.from(other.params.values()),Array.from(i.params.values()),scope))
                    return false
            }
            return true
        })
        if(survivors.length!=1)
            scope.thr('匹配的函数不存在或无法具体性决议',ast)
        if(survivors.length!=1)return
        param_cast(scope,survivors[0].params,ast.args,survivors[0].generic,ast.generic,true)
        ast.type=survivors[0].return_type
        ast.param_refs=[...survivors[0].params.values()].map(t=>t instanceof ReferenceType)
        if(ast.expr instanceof MemberPostfix){
            const host=type_view(ast.expr.expr.type) as BlockType|ClassType
            ast.call_target=host.local.join('.')+'.'+survivors[0].name+'@'+survivors[0].index
            ast.receiver_ref=survivors[0].modifiers?.unstatic===true
        }else{
            ast.call_target=survivors[0].global_local.join('.')+'@'+survivors[0].index
        }
        return
    }
    //是BlockType同时也是类或者接口,等价于调用构造
    if(expr_type instanceof BlockType&&scope.in_new){
        const block=scope.get(expr_type.local.join('.'))
        if(block instanceof Class){
            //泛型匹配
            const ok=param_check(ast,block.generic,ast.generic,block.generic,ast.generic,scope)
            if(!ok)
                scope.thr('泛型不相容',ast)
            //参数匹配
            const all=expr_type.field.filter(i=>i instanceof Function)
                .filter(i=>i.name=='constructor')
            const ctor_generic=new Map<string,Type>()
            {
                let gi=0
                for(const key of block.generic.keys())
                    ctor_generic.set(key,ast.generic[gi++]??new VoidType())
            }
            const exact=all.filter(i=>param_check(ast,i.params,ast.args.map(i=>i.type),ctor_generic,ast.generic,scope))
            const candidates=exact.length>0?exact:all.filter(i=>param_cast(scope,i.params,ast.args,ctor_generic,ast.generic,false))
            //具体性决策
            const constructor=candidates.filter(i=>{
                for(const other of candidates){
                    if(other==i)continue
                    if(param_best(Array.from(other.params.values()),Array.from(i.params.values()),scope))
                        return false
                }
                return true
            })
            if(constructor.length==0&&ast.args.length>0)
                scope.thr('构造函数不存在',ast)
            if(constructor.length>0){
                param_cast(scope,constructor[0].params,ast.args,ctor_generic,ast.generic,true)
                ast.param_refs=[...constructor[0].params.values()].map(t=>t instanceof ReferenceType)
                ast.call_target=block.global_local.join('.')+'.constructor@'+constructor[0].index
            }
            ast.type=class_generic_type(block,ast.generic,scope)
            return
        }
        scope.thr('不是类',ast)
    }
}
const Type_PreInc_Dec:slang_check_visitor=(ast:IncrementPrefix|DecrementPrefix,scope,call)=>{
    call(ast.expr,3,scope)
    ast.type=new VoidType()
    //先看重载,prefix++直接填
    if(fast_operation(scope,ast,ast instanceof IncrementPrefix?'++':'--',ast.expr.type))
        return
    //内置路径:操作数必须是 number 左值(引用)——剥全部引用层后判断
    if(ast.expr.type instanceof ReferenceType&&to_right(ast.expr.type) instanceof NumberType){
        ast.type=new NumberType()
        return
    }
    scope.thr('++/--只能应用于左值number类型,或者应用到重载',ast)
}
const Type_Not:slang_check_visitor=(ast:NotPrefix,scope,call)=>{
    call(ast.expr,3,scope)
    ast.type=new VoidType()
    if(type_view(ast.expr.type) instanceof BooleanType){
        ast.type=new BooleanType()
        return
    }
    if(fast_operation(scope,ast,'!',ast.expr.type))
        return
    if(ast.expr.type instanceof BooleanType){
        ast.type=new BooleanType()
        return
    }
    //转换
    if(fast_cast(scope,ast,ast.expr.type,new BooleanType()))
        return
    scope.thr('不是boolean,也没!重载,还没转换',ast)
}
const Type_BitNot:slang_check_visitor=(ast:BitNotPrefix,scope,call)=>{
    call(ast.expr,3,scope)
    ast.type=new VoidType()
    if(fast_operation(scope,ast,'~',ast.expr.type))
        return
    if(ast.expr.type instanceof NumberType){
        ast.type=new NumberType()
        return
    }
    //转换
    if(fast_cast(scope,ast,ast.expr.type,new NumberType()))
        return
    scope.thr('不是number,也没~重载,还没转换',ast)
}
const Type_Minus:slang_check_visitor=(ast:MinusPrefix,scope,call)=>{
    call(ast.expr,3,scope)
    ast.type=new VoidType()
    if(fast_operation(scope,ast,'-',ast.expr.type))
        return
    if(ast.expr.type instanceof NumberType){
        ast.type=new NumberType()
        return
    }
    //转换
    if(fast_cast(scope,ast,ast.expr.type,new NumberType()))
        return
    scope.thr('不是number,也没-重载,还没转换',ast)
}
const Type_Reference:slang_check_visitor=(ast:ReferencePrefix,scope,call)=>{
    call(ast.expr,3,scope)
    ast.type=new VoidType()
    if(fast_operation(scope,ast,'*',ast.expr.type))
        return
    if(type_view(ast.expr.type) instanceof PointType){
        ast.type=new ReferenceType((type_view(ast.expr.type) as PointType).t)
        return
    }
    //转换
    if(fast_cast(scope,ast,ast.expr.type,new PointType(new VoidType())))
        return
    scope.thr('不是指针不能重载,而且类型转换失败',ast)
}
const Type_Point:slang_check_visitor=(ast:AddressPrefix,scope,call)=>{
    call(ast.expr,3,scope)
    ast.type=new VoidType()
    if(fast_operation(scope,ast,'&',ast.expr.type))
        return
    if(ast.expr.type instanceof ReferenceType){
        ast.type=new ReferenceType(ast.expr.type.t)
        return
    }
    //转换
    if(fast_cast(scope,ast,ast.expr.type,new ReferenceType(new VoidType())))
        return
    scope.thr('不是引用不能重载,而且类型转换失败',ast)
}
const Type_Type:slang_check_visitor=(ast:TypePrefix,scope,call)=>{
    call(ast.expr,3,scope)
    ast.type=ast.t
    if(fast_cast(scope,ast,ast.expr.type,ast.t))return
    scope.thr('你没有定义强转的类型的cast',ast)
}
const Type_New:slang_check_visitor=(ast:NewPrefix,scope,call)=>{
    if(fast_operation(scope,ast,'new',new VoidType(),ast.expr))return
    const in_new=scope.in_new
    scope.in_new=true
    call(ast.expr,3,scope)
    scope.in_new=in_new
    if(!(ast.expr instanceof ArgumentsPostfix))
        scope.thr('不是函数',ast)
    ast.type=ast.expr.type
}
const Type_Binary:slang_check_visitor=(ast:BinaryExpression,scope,call)=>{
    call(ast.left,3,scope)
    call(ast.right,3,scope)
    const fo = fast_operation(scope,ast,ast.op,ast.left.type,ast.right)
    if(['==','!='].includes(ast.op)){
        const lv=type_view(ast.left.type)
        const rv=type_view(ast.right.type)
        if(lv instanceof VoidType||rv instanceof VoidType){
            ast.type=new BooleanType()
            return
        }
    }
    if(fo)return
    if(['|','&','==','<','>','&&','||','^'].includes(ast.op)&&ast.left.type instanceof BooleanType&&ast.right.type instanceof BooleanType){
        ast.type=new BooleanType()
        return
    }
    const left_type=to_right(ast.left.type)
    const right_type=to_right(ast.right.type)
    if(['==','!=','<','>','<=','>='].includes(ast.op)&&left_type instanceof NumberType&&right_type instanceof NumberType){
        ast.type=new BooleanType()
        return
    }
    if(left_type instanceof NumberType&&right_type instanceof NumberType){
        ast.type=new NumberType()
        return
    }
    if(['|','&','==','<','>','&&','||','^'].includes(ast.op))
        if(fast_cast(scope,ast,ast.left.type,new BooleanType())&&fast_cast(scope,ast,ast.right.type,new BooleanType())){
            ast.type=new BooleanType()
            return
        }
    if(fast_cast(scope,ast,ast.left.type,new NumberType())&&fast_cast(scope,ast,ast.right.type,new NumberType())){
        ast.type=new NumberType()
        return
    }
    scope.thr('没有重载,而且类型转换失败',ast)
}
const Type_Ternary:slang_check_visitor=(ast:TernaryExpression,scope,call)=>{
    call(ast.condition,3,scope)
    call(ast.trueExpr,3,scope)
    call(ast.falseExpr,3,scope)
    if(!(type_is(ast.trueExpr,ast.falseExpr,scope) instanceof VoidType)){
        ast.type=type_is(ast.trueExpr,ast.falseExpr,scope)
        return
    }
    //Ternary不做强转
    scope.thr('类型不匹配',ast)
}
export default new Map<any,slang_check_visitor>([
    [ArrayExpression,Type_Array],
    [LambdaExpression,Type_Lambda],
    [NumberLiteral,Type_Number],
    [StringLiteral,Type_String],
    [BooleanLiteral,Type_Boolean],
    [NullLiteral,Type_Null],
    [IdentifierExpr,Type_Identifier],
    [IncrementPostfix,Type_Inc_Dec],
    [DecrementPostfix,Type_Inc_Dec],
    [MemberPostfix,Type_Member],
    [IndexPostfix,Type_Index],
    [ArgumentsPostfix,Type_Arguments],
    [IncrementPrefix,Type_PreInc_Dec],
    [DecrementPrefix,Type_PreInc_Dec],
    [NotPrefix,Type_Not],
    [BitNotPrefix,Type_BitNot],
    [MinusPrefix,Type_Minus],
    [ReferencePrefix,Type_Reference],
    [AddressPrefix,Type_Point],
    [TypePrefix,Type_Type],
    [NewPrefix,Type_New],
    [BinaryExpression,Type_Binary],
    [TernaryExpression,Type_Ternary],
])