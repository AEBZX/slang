import expr from './expr'
import block from './block'
import command from './command'
import {HScope, register} from './tool'
import {File, HIR} from '../utils'

export default new HIR().use(expr).use(block).use(command).use((param:File[])=>{
    const global=new HScope(null,null)
    global.func=true
    global.index=1
    const root=new HScope(null,global)
    for(const file of param)
        register(root,file.children)
    return root
})
