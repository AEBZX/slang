import {child_get, each_child, generate, has_child, token_get} from './util'
import {ASTNode, Type} from '../../ast/decl'
import {MatchResult} from '../model'
import {AnyType} from '../../ast/type'

export const DoGenericIden=(data:MatchResult,build:(result:MatchResult)=>ASTNode|null)=>{
    if(!has_child(data,'generic'))return new Map<string, Type>()
    let ret:Map<string,Type> =new Map()
    const generic_list=child_get<MatchResult>(child_get(data,'generic'),'generic')
    each_child(generic_list,(index,item)=>{
        const name=token_get(item,'name')!
        const type=has_child(item,'extends')?
            generate<Type>(child_get(item,'extends'),'type',build)||new AnyType({file: '', line: [], text: ''}):
            new AnyType({file: '', line: [], text: ''})
        ret.set(name,type)
    })
    return ret
}
export const DoParamIden=(data:MatchResult,build:(result:MatchResult)=>ASTNode|null)=>{
    let ret:Map<string,Type>=new Map()
    const param_list=child_get<MatchResult>(child_get(data,'param'),'param_list')
    each_child(param_list,(index,item)=>{
        const name=token_get(item,'name')!
        const type=generate<Type>(item,'type',build)!
        ret.set(name,type)
    })
    return ret
}
export const DoGenericData=(data:MatchResult,build:(result:MatchResult)=>ASTNode|null)=>{
    let ret:Type[]=[]
    if(!has_child(data,'generic'))return ret
    const generic_list=child_get<MatchResult>(child_get(data,'generic'),'generic_list')
    each_child(generic_list,(index,item)=>{
        const type=build(item) as Type
        if(type!=null)ret.push(type)
    })
    return ret
}
