import {ASTNode, Expr} from '../../../ast/decl'
import {MatchResult} from '../../model'
import {child_get, each_child, generate} from '../util'

export const DoParamData=(data:MatchResult,build:(result:MatchResult)=>ASTNode|null)=>{
    let ret:Expr[]=[]
    const param_list=child_get<MatchResult>(data,'param_list')
    each_child(param_list,(index,item)=>{
        const expr=generate<Expr>(item,'param_item',build)!
        ret.push(expr)
    })
    return ret
}