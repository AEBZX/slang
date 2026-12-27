import {Token} from '../../lex/tokenizer/model'
import {MatchResult} from '../model'
import {ASTNode, Type} from '../../ast/decl'
import {AnyType} from '../../ast/type'
export function child_get<T extends Token|MatchResult>(data:MatchResult,name:string):T|null{
    if(data==null)return null
    if(data.child.has(name))return data.child.get(name) as T
    if(data.token.has(name))return data.token.get(name) as T
    return null
}
export function token_get(data:MatchResult,name:string){
    const found=child_get<Token|MatchResult>(data,name)
    if(found==null)return undefined
    return 'value' in found?found.value:found.data?.value
}
export function call<T extends ASTNode>(data:MatchResult,build:(result:MatchResult)=>ASTNode|null):T|null{
    if(data==null)return null
    return build(data) as T
}
export function generate<T extends ASTNode>(data:MatchResult,name:string,build:(result:MatchResult)=>ASTNode|null):T|null{
    return call<T>(child_get<MatchResult>(data,name),build)
}
export function has_child(data:MatchResult,name:string):boolean{
    const child=child_get<MatchResult>(data,name)
    if(child==null)return false
    return !(child.child.size==0&&child.token.size==0&&child.data==null)
}
export function each_child(data:MatchResult,foreach:(index:number,child:MatchResult)=>void){
    const list=data?.child
    if(list==null)return
    for(let index=0;;index++){
        const item=list.get(''+index)
        if(item==null)break
        foreach(index,item)
    }
}