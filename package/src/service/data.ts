import {DataConfig, route} from '../model'
import {
    cfg_dir,
    readData,
    readUsers,
    result,
    sha256,
    verify,
    writeData
} from '../utils'
import {readFileSync, writeFileSync} from 'fs'
import {v6} from 'uuid'
const file=(id:string)=>cfg_dir()+'/data/'+id
const plain=(config:DataConfig)=>{
    const out:Record<string,any>={}
    for(const [name,value] of config){
        const lists:Record<string,any>={}
        for(const [version,list] of value.lists)
            lists[version]={license:list.license,hash:list.hash}
        out[name]={description:value.description,author:value.author,license:value.license,lists}
    }
    return out
}
const Download:(name:string)=>route=(name)=>((req,res)=>{
    const {name:key,version,large_version,small_version}=req.body as {
        name?:string,version?:string,large_version?:string,small_version?:string
    }
    const config=readData(name)
    const item=config.get(key??large_version??version)
    const list=item?.lists.get(small_version??version)
    if(list==null)return res.send(result(404))
    const data=readFileSync(file(list.local))
    if(sha256(data)!=list.hash)return res.send(result(500))
    return res.send(result(200,'成功',{data:list.buffer?data.toString('base64'):data.toString('utf-8')}))
})
const Publish:(name:string,kind:'module'|'vm'|'compiler')=>route=(name,kind)=>((req,res)=>{
    const {name:key,version,data,license,user,token,hex}=req.body as {
        name?:string,version:string,data:string,license?:string,user:string,token:string,hex?:string
    }
    if(verify(user,token,readUsers())==401)return res.send(result(401))
    const config=readData(name)
    const id=kind=='compiler'?(key??version):(key??version)
    if(config.has(id)&&config.get(id).lists.has(version))
        return res.send(result(400))
    const buffer=kind=='compiler'?Buffer.from(data,'utf-8'):Buffer.from(data,'base64')
    if(hex!=null&&sha256(buffer)!=hex)return res.send(result(400))
    if(!config.has(id))
        config.set(id,{description:'',author:user,license,lists:new Map()})
    if(config.get(id).author!=user)return res.send(result(403))
    const local=v6()
    writeFileSync(file(local),buffer)
    config.get(id).lists.set(version,{local,license:license??'',hash:sha256(buffer),buffer:kind!='compiler'})
    writeData(name,config)
    return res.send(result(200,'成功',{}))
})
const Add:(name:string)=>route=(name)=>((req,res)=>{
    const {name:key,description,license,user,token}=req.body as {
        name:string,description?:string,license?:string,user:string,token:string
    }
    if(verify(user,token,readUsers())==401)return res.send(result(401))
    const config=readData(name)
    if(config.has(key))return res.send(result(400))
    config.set(key,{description:description??'',author:user,license,lists:new Map()})
    writeData(name,config)
    return res.send(result(200,'成功',{}))
})
const List:(name:string)=>route=(name)=>((req,res)=>{
    return res.send(result(200,'成功',{data:plain(readData(name))}))
})
export default new Map<string,route>([
    ['/compiler/download',Download('compiler.json')],
    ['/compiler/publish',Publish('compiler.json','compiler')],
    ['/compiler/add',Add('compiler.json')],
    ['/compiler/list',List('compiler.json')],
    ['/vm/download',Download('vm.json')],
    ['/vm/publish',Publish('vm.json','vm')],
    ['/vm/add',Add('vm.json')],
    ['/vm/list',List('vm.json')],
    ['/module/download',Download('module.json')],
    ['/module/publish',Publish('module.json','module')],
    ['/module/add',Add('module.json')],
    ['/module/list',List('module.json')]
])
