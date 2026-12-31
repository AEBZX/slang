import {MatchResult} from '../../model'
import {ASTNode} from '../../../ast/decl'
import {child_get, each_child} from '../util'
import {LiteralOperand} from '../../../ast/sasm/operand'

export const DoParamData=(data:MatchResult,build:(result:MatchResult)=>ASTNode|null)=>{
    let ret:LiteralOperand[]=[]
    const param_list=child_get<MatchResult>(child_get(data,'param'),'param_list')
    each_child(param_list,(index,item)=>{
        const operand=build(item) as LiteralOperand
        if(operand!=null)ret.push(operand)
    })
    return ret
}
