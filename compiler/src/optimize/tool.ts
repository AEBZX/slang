import {ASTTree, IRTree} from '../utils'
import {PeepholeScope} from '../utils/lib/tool'

export type slang_opt_visitor=(node:IRTree,replace:(...nodes:IRTree[])=>void,scope:OPTTool)=>void
export class OPTTool extends PeepholeScope{
    _id:number
    constructor() {
        super(null,null)
    }
}