import {DataConfig, route, UserConfig} from '../model'
import {
    configUserPath,
    email_send,
    EmailBody,
    exists,
    get,
    random,
    readConfig,
    result,
    sha256, verify,
    writeConfig
} from '../utils'
const Download:(path:string)=>route=(path:string)=>((res,req)=>{
    const {name,version} = req.body as {name:string,version:string}
    const config=readConfig<DataConfig>(path)
    if(!exists(name,config,version))return result(404)
    const ret=get(name,version,config)
    if(ret==null)return result(500)
    return result(200,'成功',{data:typeof ret=='string'?ret:Buffer.from(ret).toString('base64')})
})
const Publish:(path:string)=>route=(path:string)=>((res,req)=>{
    const {name,version,data,license,user,token} = req.body as {name:string,version:string,data:string,license:string,user:string,token:string}
    const config=readConfig<DataConfig>(path)
    if(verify(user,token,readConfig<UserConfig>(configUserPath))==401)return result(401)
    if(!exists(name,config))return result(404)
    const _data=path.includes('compiler')?data:Buffer.from(data,'base64')
    if(exists(name,config,version))return result(400)
    if(config.get(name).author!=user)return result(403)
    config.get(name).lists.set(version,{
        local:sha256(data),
        license,
        hash:sha256(_data),
        buffer:typeof _data!='string'
    })
    writeConfig(config,path)
    return result(200,'成功')
})
const Add:(path:string)=>route=(path:string)=>((res,req)=>{
    const {name,description,user,token} = req.body as {name:string,description:string,author:string,user:string,token:string}
    const config=readConfig<DataConfig>(path)
    if(verify(user,token,readConfig<UserConfig>(configUserPath))==401)return result(401)
    if(exists(name,config))return result(400)
    config.set(name,{
        description,
        author:user,
        lists:new Map()
    })
    writeConfig(config,path)
    return result(200,'成功')
})
export default new Map<string,route>([
    ['/compiler/download',Download('compiler.json')],
    ['/compiler/publish',Publish('compiler.json')],
    ['/compiler/add',Add('compiler.json')],
    ['/vm/download',Download('vm.json')],
    ['/vm/publish',Publish('vm.json')],
    ['/vm/add',Add('vm.json')],
    ['/module/download',Download('module.json')],
    ['/module/publish',Publish('module.json')],
    ['/module/add',Add('module.json')]
])