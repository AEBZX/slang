import {Config, Data, DataConfig, EmailData, Result, UserConfig} from './model'
import nodemailer, {Mail, Transporter} from 'nodemailer'
import SMTPTransport from 'nodemailer/lib/smtp-transport'
import crypto, {createHash} from 'crypto'
import {writeFileSync,readFileSync} from 'fs'
import {isAbsolute,resolve} from 'path'
import {v6} from 'uuid'
export function email_send(EMailTool: Transporter<SMTPTransport.SentMessageInfo>,
                    from: string, to: string, subject: string, content: string,
                    fallback: (success: boolean) => void) {
    EMailTool.sendMail({
        from: from,
        to: to,
        subject: subject,
        text: content
    }).then(r => fallback(true)).catch(e => {
        console.error('邮件发送失败:', e?.message ?? e)
        fallback(false)
    })
}
export function result<T>(code:200|400|401|404|500|403|409,message:string='',data:T=null):Result<T>{
    if(code==200)return {
        code:code,
        message:message,
        data:data
    }
    if(code==400)return {
        code:code,
        message:'你发了个啥',
        data:null
    }
    if(code==401)return {
        code:code,
        message:'用户名或者密码错了',
        data:null
    }
    if(code==404)return {
            code:code,
            message:'查无此物',
            data:null
        }
    if(code==403)return {
        code:code,
        message:'你貌似没有权限',
        data:null
    }
    if(code==500)return {
        code:code,
        message:'服务器坏了,此外重要重要在重要的提醒:如果你是在拉取东西报此错误且其他功能正常,那么说明服务端文件哈希校验不通过' +
            '也就是服务端已经不可信任,不要在进行任何请求!',
        data:null
    }
    if(code==409)return {
        code:code,
        message:'你的帅名被抢先注册了',
        data:null
    }
}
export function sha256(str:string|Buffer){
    return crypto.createHash('sha256').update(str).digest('hex')
}
//常数没有意义只是瞎打
export function random(){
    const max=1145149178
    const array = new Uint32Array(1)
    crypto.getRandomValues(array)
    const limit = Math.floor(0xFFFFFFFF / max) * max
    let x
    do {
        crypto.getRandomValues(array)
        x = array[0]
    } while (x >= limit)
    return x % max+''
}
export const cfg_dir=()=>process.env.SPM_CONFIG_DIR||'.'
const data_dir=()=>cfg_dir()+'/data'
export function readConfig<T>(name:string){
    const path=isAbsolute(name)?name:data_dir()+'/'+name
    return JSON.parse(readFileSync(path,'utf-8')) as T
}
export function writeConfig<T>(data:T,name:string){
    writeFileSync(data_dir()+'/'+name,JSON.stringify(data,null,4))
}
export const configPath=resolve(cfg_dir(),'data','config.json')
export const configVMPath=resolve(cfg_dir(),'data','vm.json')
export const configModulePath=resolve(cfg_dir(),'data','module.json')
export const configPluginPath=resolve(cfg_dir(),'data','plugin.json')
export const configUserPath=resolve(cfg_dir(),'data','user.json')
export const configCompilerPath=resolve(cfg_dir(),'data','compiler.json')
export function EmailBody():Transporter<SMTPTransport.SentMessageInfo>{
    const config=readConfig<Config>(configPath)
    const port=Number(config.smtp_port??465)
    return nodemailer.createTransport({
        host: config.smtp,
        port: port,
        secure: port==465,
        auth: {
            user: config.email,
            pass: config.token
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000
    })
}
export function hashVerify(uuid:string,hash:string){
    const data=readFileSync(cfg_dir()+'/'+uuid)
    const _hash=sha256(data)
    return hash==_hash
}
export function save(file:Buffer|string,name:string,version:string,license:string,data:DataConfig){
    const id=v6()
    data.get(name).lists.set(version,{local:id,license:license,hash:sha256(file),buffer:typeof file!='string'})
    writeFileSync(cfg_dir()+'/'+id,file)
    return data
}
export function register(name:string,author:string,description:string,data:DataConfig){
    data.set(name,{author:author,description:description,lists:new Map()})
    return data
}
export type StoredList={local:string,license:string,hash:string,buffer:boolean}
export type StoredUser={username:string,email:string,token:string}
export function readUsers(){
    const raw=readConfig<any>('user.json')
    const map=new Map<string,StoredUser>()
    if(Array.isArray(raw))
        for(const item of raw)
            if(item?.username)map.set(item.username,{username:item.username,email:item.email,token:item.token})
    else
        for(const [key,item] of Object.entries(raw['users']??{}))
            map.set(key,{username:key,email:(item as any).email,token:(item as any).token??(item as any).password})
    return map
}
export function writeUsers(users:Map<string,StoredUser>){
    writeConfig([...users.values()],'user.json')
}
export function readData(name:string):DataConfig{
    const raw=readConfig<any>(name)
    const map:DataConfig=new Map()
    const items:any[]=Array.isArray(raw)?raw:Object.entries(raw??{}).map(([key,item])=>({name:key,...(item as any)}))
    for(const item of items){
        const lists=new Map<string,StoredList>()
        for(const [version,list] of Object.entries(item.lists??{}))
            lists.set(version,list as StoredList)
        map.set(item.name,{description:item.description,author:item.author,license:item.license,lists})
    }
    return map
}
export function writeData(name:string,data:DataConfig){
    const out:Record<string,any>={}
    for(const [key,value] of data){
        const lists:Record<string,StoredList>={}
        for(const [version,list] of value.lists)lists[version]=list
        out[key]={description:value.description,author:value.author,license:value.license,lists}
    }
    writeConfig(out,name)
}
export function verify(name:string,token:string,users:Map<string,StoredUser>){
    const user=users.get(name)
    if(user==null)return 401
    if(user.token!=sha256(token))return 401
    return 200
}
export function exists(name:string,data:DataConfig,version:string=null){
    if(!data.has(name))return false
    if(version==null)return true
    return data.get(name).lists.has(version)
}
export function get(name:string,version:string,data:DataConfig){
    let file:string|Buffer
    const d=data.get(name).lists.get(version)
    if(d.buffer)file=readFileSync(cfg_dir()+'/data/'+d.local)
    else file=readFileSync(cfg_dir()+'/data/'+d.local,'utf-8')
    if(sha256(file)!=d.hash)return null
    return file
}