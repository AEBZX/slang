//CLI 协议映射测试:mock 掉 ajax,校验 net.ts 打到的路由/请求体/响应解析是与 package 服务端一致的
import {beforeEach, describe, expect, it, vi} from 'vitest'
const calls:{method:string,url:string,body?:any}[]=[]
let routes:Record<string,(body?:any)=>any>={}
vi.mock('../utils/ajax.ts',()=>{
    const request=async(method:string,url:string,body?:any)=>{
        calls.push({method,url,body})
        const handler=routes[url]
        if(!handler)throw new Error('unexpected url '+url)
        return {data:handler(body)}
    }
    return {default:{get:(url:string)=>request('GET',url),post:(url:string,body:any)=>request('POST',url,body)}}
})
const net=(await import('../utils/net.ts')).default
beforeEach(()=>{
    calls.length=0
    routes={}
})
describe('cli -> package 协议',()=>{
    it('list.module 映射 lists 为 version 数组',async()=>{
        routes['/module/list']=()=>({code:200,message:'',data:{data:{
            demo:{description:'d',author:'alice',license:'MIT',lists:{'1.0.0':{license:'MIT',hash:'abc'}}}
        }}})
        const list=await net.list.module()
        expect(calls[0]).toMatchObject({method:'GET',url:'/module/list'})
        expect(list).toEqual([{
            name:'demo',author:'alice',description:'d',license:'MIT',keywords:[],
            version:[{version:'1.0.0',dependencies:[],source:'',hex:'abc'}]
        }])
    })
    it('publish.module 请求体字段与服务端一致',async()=>{
        routes['/module/publish']=()=>({code:200,message:'',data:null})
        await net.publish.module('demo','alice','tok',
            {version:'1.0.0',dependencies:[],source:'',hex:'abc'},Buffer.from('x'))
        expect(calls[0]).toMatchObject({
            method:'POST',url:'/module/publish',
            body:{name:'demo',version:'1.0.0',user:'alice',token:'tok',hex:'abc',data:Buffer.from('x').toString('base64')}
        })
    })
    it('download.module 解码 base64',async()=>{
        routes['/module/download']=()=>({code:200,message:'',data:{data:Buffer.from('xx').toString('base64')}})
        const got=await net.download.module('demo','1.0.0')
        expect(got.toString()).toBe('xx')
    })
    it('compiler create/publish/download',async()=>{
        routes['/compiler/add']=()=>({code:200,message:'',data:null})
        routes['/compiler/publish']=()=>({code:200,message:'',data:null})
        routes['/compiler/list']=()=>({code:200,message:'',data:{data:{
            '1.0':{description:'',author:'alice',license:'MIT',lists:{'1.0.0':{license:'MIT',hash:'h'}}}
        }}})
        routes['/compiler/download']=()=>({code:200,message:'',data:{data:'source'}})
        await net.publish.compiler_create('alice','tok','MIT','1.0')
        await net.publish.compiler('alice','tok','1.0',{version:'1.0.0',hex:'h',source:''},'source')
        const list=await net.list.compiler()
        expect(list[0].version).toBe('1.0')
        expect(list[0].child[0].version).toBe('1.0.0')
        expect(await net.download.compiler('1.0','1.0.0')).toBe('source')
        expect(calls.map(i=>i.url)).toEqual([
            '/compiler/add','/compiler/publish','/compiler/list','/compiler/download'
        ])
    })
    it('vm publish/list/download',async()=>{
        routes['/vm/publish']=()=>({code:200,message:'',data:null})
        routes['/vm/list']=()=>({code:200,message:'',data:{data:{
            '2.0.0':{description:'',author:'alice',license:'MIT',lists:{'2.0.0':{license:'MIT',hash:'h'}}}
        }}})
        routes['/vm/download']=()=>({code:200,message:'',data:{data:Buffer.from('vm').toString('base64')}})
        await net.publish.vm('alice','tok',{version:'2.0.0',isa:'x64',author:'alice',license:'MIT',source:'',hex:'h'},Buffer.from('vm'))
        const list=await net.list.vm()
        expect(list[0]).toMatchObject({version:'2.0.0',hex:'h'})
        expect((await net.download.vm('2.0.0')).toString()).toBe('vm')
    })
    it('verify 先探 health 再验 token',async()=>{
        routes['/health']=()=>({code:200,message:'is SPM Server',data:null})
        routes['/user/verify']=(body:any)=>({code:body.token=='tok'?200:400,message:'',data:body.token=='tok'})
        expect(await net.user.verify('alice','tok')).toBe('')
        expect(await net.user.verify('alice','bad')).not.toBe('')
    })
    it('服务端错误码会抛出 message',async()=>{
        routes['/module/download']=()=>({code:404,message:'查无此物',data:null})
        await expect(net.download.module('x','1')).rejects.toThrow('查无此物')
    })
})
