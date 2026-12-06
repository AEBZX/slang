import {Compiler, CompilerConfig, ModuleConfig, Result, VM, VMConfig, Module, ModuleVersion, CompilerChild} from '../model.ts'
import ajax from './ajax.ts'
function check<T>(res:Result<T>){
    if(res.code!=200)throw new Error(res.message)
    return res.data
}
type DataEntry={description:string,author:string,license?:string,lists:Record<string,{license:string,hash:string}>}
async function download_vm(version:string){
    const res=check<{data:string}>((await ajax.post('/vm/download',{version})).data)
    return Buffer.from(res.data,'base64')
}
async function download_module(name:string,version:string){
    const res=check<{data:string}>((await ajax.post('/module/download',{name,version})).data)
    return Buffer.from(res.data,'base64')
}
async function download_compiler(large_version:string,small_version:string){
    const res=check<{data:string}>((await ajax.post('/compiler/download',{large_version,small_version})).data)
    return res.data
}
async function list_vm(){
    const data=check<{data:Record<string,DataEntry>}>((await ajax.get('/vm/list')).data).data
    return Object.entries(data).map(([version,item])=>{
        const list=item.lists[version]
        return {
            version, isa:'', author:item.author, license:item.license??'',
            source:'', hex:list?.hash??''
        } as VM
    })
}
async function list_module(){
    const data=check<{data:Record<string,DataEntry>}>((await ajax.get('/module/list')).data).data
    return Object.entries(data).map(([name,item])=>({
        name, author:item.author, description:item.description, license:item.license??'',
        keywords:[],
        version:Object.entries(item.lists).map(([version,list])=>({
            version, dependencies:[], source:'', hex:list.hash
        }))
    })) as ModuleConfig
}
async function list_compiler(){
    const data=check<{data:Record<string,DataEntry>}>((await ajax.get('/compiler/list')).data).data
    return Object.entries(data).map(([version,item])=>({
        author:item.author, version, license:item.license??'',
        child:Object.entries(item.lists).map(([small,list])=>({
            version:small, hex:list.hash, source:''
        }))
    })) as CompilerConfig
}
async function publish_vm(author:string,token:string,module:VM,data:Buffer){
    return check<void>((await ajax.post('/vm/publish',{
        version:module.version, isa:module.isa, license:module.license,
        user:author, token, hex:module.hex, data:data.toString('base64')
    })).data)
}
async function publish_module(name:string,author:string,token:string,module:ModuleVersion,data:Buffer){
    return check<void>((await ajax.post('/module/publish',{
        name, version:module.version, license:'',
        user:author, token, hex:module.hex, data:data.toString('base64')
    })).data)
}
async function publish_compiler(author:string,token:string,version:string,type:CompilerChild,data:string){
    return check<void>((await ajax.post('/compiler/publish',{
        name:version, version:type.version, license:'',
        user:author, token, hex:type.hex, data
    })).data)
}
async function create_compiler(author:string,token:string,license:string,version:string){
    return check<void>((await ajax.post('/compiler/add',{
        name:version, description:'', license, user:author, token
    })).data)
}
async function register(username:string,email:string){
    const res=check<{token:string}>((await ajax.post('/user/register',{username,email})).data)
    return res.token
}
async function verify(username:string,token:string){
    let health=(await ajax.get('/health')).data as Result<void>
    if(health.message!='is SPM Server')return '不是SPM服务器'
    let res=(await ajax.post('/user/verify',{username,token})).data as Result<boolean>
    if(res.code!=200||!res.data)return '用户不存在或者token配置不正确'
    return ''
}
export default {
    download:{
        vm:download_vm,
        module:download_module,
        compiler:download_compiler
    },
    list:{
        vm:list_vm,
        module:list_module,
        compiler:list_compiler
    },
    publish:{
        vm:publish_vm,
        module:publish_module,
        compiler:publish_compiler,
        compiler_create:create_compiler
    },
    user:{
        register:register,
        verify:verify
    }
}
