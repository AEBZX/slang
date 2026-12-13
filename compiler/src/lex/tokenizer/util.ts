import {TokenizerTool} from './model'

export function matchStr(value:string,tool:TokenizerTool){
    tool.backup()
    for(const i of value){
        if(tool.peek()!==i){
            tool.restore()
            return false
        }
        tool.next()
    }
    tool.clean()
    return true
}
export function matchRegex(value:RegExp,tool:TokenizerTool){
    let ret_data:string=''
    while(true){
        const now=tool.peek()
        if(now==null)return ret_data==''?null:ret_data
        if(!value.test(ret_data+now))return ret_data==''?null:ret_data
        ret_data+=now
        tool.next()
    }
}