import {Type} from '../../ast/decl'
import {Sema} from '../model'
//只需要real_type就能看出来是不是有不存在的名称并且报错
export function TypeFactory(type:Type,tool:Sema){
    tool.real_type(type,tool)
}