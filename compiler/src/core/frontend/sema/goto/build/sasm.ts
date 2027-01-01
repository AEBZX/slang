import {SAsmFile, Zone} from '../../../ast/decl'
import {Sema} from '../../model'

export function SAsmBuild(node:Zone[],tool:Sema){
    for(const item of node)
        tool.label.insert(item.name,true)
}