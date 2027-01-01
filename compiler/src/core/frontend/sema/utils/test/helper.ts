import {Diagnostic, Logger, SourceLocation} from '../../../../infrastructure/logger'
import {ASTNode, Modifier, Type} from '../../../ast/decl'
import {AnyType, CustomType} from '../../../ast/type'
import {Cast, Class, Function, Operation, Variable} from '../../../ast/slang/block'
import {ListStmt} from '../../../ast/slang/stmt'
import {NullLiteralExpr} from '../../../ast/slang/expr'
import {Sema} from '../../model'
import {SScope} from '../scope'
import {UtilTypeSemaFactory} from '../type'

export const TEST_LOCATION: SourceLocation = {file: 'test.sl', line: [1], text: 'test'}

export class RecordingLogger implements Logger{
    diagnostics: Diagnostic[]=[]
    log(message: string): void {
        this.diagnostics.push({level:'log',message,location:TEST_LOCATION})
    }
    error(message: string): void {
        this.diagnostics.push({level:'error',message,location:TEST_LOCATION})
    }
    warn(message: string): void {
        this.diagnostics.push({level:'warn',message,location:TEST_LOCATION})
    }
    info(message: string): void {
        this.diagnostics.push({level:'info',message,location:TEST_LOCATION})
    }
    auto(message: Diagnostic): void {
        this.diagnostics.push(message)
    }
    errors(): Diagnostic[]{
        return this.diagnostics.filter(item=>item.level=='error')
    }
}

export function makeSema(logger:Logger=new RecordingLogger()):Sema{
    const sema:Sema={
        path:[],
        logger,
        symbol:new SScope<string,ASTNode>(),
        label:new SScope<string,boolean>(),
        overload:new SScope<string,number>(),
        implement:new SScope<string,string[]>(),
        state:new Map(),
        static_operation:[],
        static_cast:[],
        static_cast_index:0,
        real_type:()=>{throw new Error('real_type未初始化')},
        type_is:()=>{throw new Error('type_is未初始化')},
        type_sub:()=>{throw new Error('type_sub未初始化')},
        global_build:(ast)=>ast,
        slib_mark:(ast)=>ast,
        decl_check:()=>undefined,
        expr_check:(ast)=>ast,
        goto_check:()=>undefined
    }
    return UtilTypeSemaFactory(sema)
}

export function makeNode(text: string): ASTNode{
    return {location:{file:'test.sl',line:[1],text}}
}

export function makeModifier(): Modifier{
    return new Modifier(TEST_LOCATION,null,null)
}

export function customType(name:string,generic:Map<string,Type>=new Map()): CustomType{
    return new CustomType(TEST_LOCATION,name,generic)
}

export function genericArgs(...types:Type[]): Map<string,Type>{
    const ret=new Map<string,Type>()
    for(const type of types)
        ret.set(type instanceof CustomType?type.name:'',type)
    return ret
}

export function makeClass(name:string,generic:Map<string,Type>=new Map(),children:(Variable|Function|Operation|Cast)[]=[]): Class{
    return new Class(TEST_LOCATION,name,makeModifier(),generic,children,new AnyType(TEST_LOCATION),new AnyType(TEST_LOCATION))
}

export function emptyBody(): ListStmt{
    return new ListStmt(TEST_LOCATION,[])
}

export function nullExpr(): NullLiteralExpr{
    return new NullLiteralExpr(TEST_LOCATION)
}
