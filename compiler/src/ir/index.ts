import IR from '../utils/lib/ir'
import expr from './expr'
import command from './command'
import block from './block'
import {HScope} from '../hir/tool'
import {HModule, IRArgs, JMP} from '../utils'
import {IRTool} from './tool'

export default new IR().use(expr).use(command).use(block).use((param:[HScope,HModule[]])=>{
    return new IRTool(param[0].global.index)
}).with_finish((param)=>{
    const tool=param as IRTool
    tool.block_id=0
    if(tool.entry_id==null)return
    //入口跳转必须放在所有模块初始化之后:早插会让后面文件的注册代码变成死代码
    const code=tool.code.get(0)
    const last=code[code.length-1]
    if(last instanceof JMP&&last.target.type=='value'&&last.target.data==tool.entry_id)
        return
    code.push(new JMP(IRArgs.value(tool.entry_id),IRArgs.reg(0)))
})
