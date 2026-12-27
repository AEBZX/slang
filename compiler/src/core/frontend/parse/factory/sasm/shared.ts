import {MatchResult} from '../../model'
import {ASTNode, Expr, Operand} from '../../../ast/decl'
import {child_get, each_child, generate} from '../util'
import {LiteralOperand} from '../../../ast/sasm/operand'

export const DoParamData=(data:MatchResult,build:(result:MatchResult)=>ASTNode|null)=>{
    let ret:LiteralOperand[]=[]
    const param_list=child_get<MatchResult>(data,'param_list')
    each_child(param_list,(index,item)=>{
        const operand=generate<LiteralOperand>(item,'param_item',build)!
        ret.push(operand)
    })
    return ret
}