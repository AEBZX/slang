//包管理器 HTTP API 系统测试:启动真实 express 服务器,通过 HTTP 调用 API
//协议以 src/service 为准:路由 /<kind>/{list,download,publish,add}、/user/{register,verify}、/health
//响应统一为 {code,message,data};下载的 payload 在 data.data(base64,compiler 为源码字符串)
import {afterAll, beforeAll, describe, expect, it} from 'vitest'
import {createHash} from 'crypto'
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'fs'
import {tmpdir} from 'os'
import * as path from 'path'
import * as process from 'process'
import type {Server} from 'http'
const sha256=(data:Buffer|string)=>createHash('sha256').update(data).digest('hex')
let server:Server
let base=''
const dir=mkdtempSync(path.join(tmpdir(),'spm-api-'))
async function post(url:string,body:unknown):Promise<any>{
    const r=await fetch(base+url,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(body)
    })
    return r.json()
}
async function get(url:string):Promise<any>{
    const r=await fetch(base+url)
    return r.json()
}
beforeAll(async()=>{
    process.env.SPM_CONFIG_DIR=dir
    mkdirSync(path.join(dir,'data'),{recursive:true})
    writeFileSync(path.join(dir,'data/config.json'),JSON.stringify({
        host:'127.0.0.1',port:0,username:'admin',password:'p',
        email:'admin@spm.dev',token:'smtp-token',smtp:'smtp.example.com'
    }))
    writeFileSync(path.join(dir,'data/user.json'),JSON.stringify([
        {username:'alice',email:'alice@spm.dev',token:sha256('tok-alice')},
        {username:'bob',email:'bob@spm.dev',token:sha256('tok-bob')}
    ]))
    writeFileSync(path.join(dir,'data/module.json'),'{}')
    writeFileSync(path.join(dir,'data/vm.json'),'{}')
    writeFileSync(path.join(dir,'data/compiler.json'),'{}')
    const mod=await import('../src/server.ts')
    server=mod.app.listen(0,'127.0.0.1')
    await new Promise<void>(resolve=>server.once('listening',resolve))
    const addr=server.address() as {port:number}
    base=`http://127.0.0.1:${addr.port}`
})
afterAll(()=>{
    server?.close()
    delete process.env.SPM_CONFIG_DIR
    rmSync(dir,{recursive:true,force:true})
})
describe('package HTTP API',()=>{
    it('health 标识为 SPM 服务器',async()=>{
        const h=await get('/health')
        expect(h.code).toBe(200)
        expect(h.message).toBe('is SPM Server')
    })
    it('初始列表为空',async()=>{
        const m=await get('/module/list')
        expect(m.code).toBe(200)
        expect(m.data.data).toEqual({})
        const v=await get('/vm/list')
        expect(v.data.data).toEqual({})
    })
    it('发布模块成功并出现在列表',async()=>{
        const data=Buffer.from('slang module source v1.0.0')
        const res=await post('/module/publish',{
            name:'demo-mod',version:'1.0.0',license:'MIT',
            user:'alice',token:'tok-alice',hex:sha256(data),
            data:data.toString('base64')
        })
        expect(res.code).toBe(200)
        const list=await get('/module/list')
        const pkg=list.data.data['demo-mod']
        expect(pkg).toBeTruthy()
        expect(pkg.author).toBe('alice')
        expect(pkg.lists['1.0.0'].hash).toBe(sha256(data))
    })
    it('下载模块还原原始数据',async()=>{
        const res=await post('/module/download',{name:'demo-mod',version:'1.0.0'})
        expect(res.code).toBe(200)
        expect(Buffer.from(res.data.data,'base64').toString()).toBe('slang module source v1.0.0')
    })
    it('错误 token 发布被拒(401)',async()=>{
        const data=Buffer.from('hacked')
        const res=await post('/module/publish',{
            name:'evil-mod',version:'1.0.0',user:'alice',token:'wrong',
            hex:sha256(data),data:data.toString('base64')
        })
        expect(res.code).toBe(401)
    })
    it('哈希不匹配被拒(400)',async()=>{
        const res=await post('/module/publish',{
            name:'bad-mod',version:'1.0.0',user:'alice',token:'tok-alice',
            hex:'deadbeef',data:Buffer.from('x').toString('base64')
        })
        expect(res.code).toBe(400)
    })
    it('发布 VM 成功并下载',async()=>{
        const data=Buffer.from('vm-binary-bytes')
        const res=await post('/vm/publish',{
            version:'2.0.0',isa:'x64',user:'alice',token:'tok-alice',
            hex:sha256(data),data:data.toString('base64')
        })
        expect(res.code).toBe(200)
        const dl=await post('/vm/download',{version:'2.0.0'})
        expect(dl.code).toBe(200)
        expect(Buffer.from(dl.data.data,'base64').equals(data)).toBe(true)
        const list=await get('/vm/list')
        expect(list.data.data['2.0.0']).toBeTruthy()
    })
    it('重复 VM 版本被拒(400)',async()=>{
        const data=Buffer.from('vm-binary-bytes')
        const res=await post('/vm/publish',{
            version:'2.0.0',user:'alice',token:'tok-alice',
            hex:sha256(data),data:data.toString('base64')
        })
        expect(res.code).toBe(400)
    })
    it('同一模块发布第二版本',async()=>{
        const data=Buffer.from('demo-mod v1.1.0')
        const res=await post('/module/publish',{
            name:'demo-mod',version:'1.1.0',user:'alice',token:'tok-alice',
            hex:sha256(data),data:data.toString('base64')
        })
        expect(res.code).toBe(200)
        const list=await get('/module/list')
        expect(Object.keys(list.data.data['demo-mod'].lists).sort()).toEqual(['1.0.0','1.1.0'])
        const dl=await post('/module/download',{name:'demo-mod',version:'1.1.0'})
        expect(Buffer.from(dl.data.data,'base64').toString()).toBe('demo-mod v1.1.0')
    })
    it('下载不存在的模块返回 404',async()=>{
        const res=await post('/module/download',{name:'no-such',version:'1.0.0'})
        expect(res.code).toBe(404)
        const vm=await post('/vm/download',{version:'99.0.0'})
        expect(vm.code).toBe(404)
    })
    it('模块重复版本发布被拒(400)',async()=>{
        const data=Buffer.from('again')
        const res=await post('/module/publish',{
            name:'demo-mod',version:'1.0.0',user:'alice',token:'tok-alice',
            hex:sha256(data),data:data.toString('base64')
        })
        expect(res.code).toBe(400)
    })
    it('非作者给已有模块加版本被拒(403)',async()=>{
        const data=Buffer.from('bob hijack')
        const res=await post('/module/publish',{
            name:'demo-mod',version:'9.9.9',user:'bob',token:'tok-bob',
            hex:sha256(data),data:data.toString('base64')
        })
        expect(res.code).toBe(403)
    })
    it('verify 端点',async()=>{
        const ok=await post('/user/verify',{username:'alice',token:'tok-alice'})
        expect(ok.code).toBe(200)
        expect(ok.data).toBe(true)
        const no=await post('/user/verify',{username:'alice',token:'x'})
        expect(no.code).toBe(400)
        expect(no.data).toBe(false)
    })
    it('register 创建用户、重复注册被拒',async()=>{
        const r=await post('/user/register',{username:'carol',email:'carol@spm.dev'})
        expect(r.code).toBe(200)
        const users=JSON.parse(readFileSync(path.join(dir,'data/user.json'),'utf-8'))
        const carol=users.find((u:any)=>u.username=='carol')
        expect(carol).toBeTruthy()
        expect(carol.token).toBeTruthy()
        expect(carol.token).not.toBe('')
        const again=await post('/user/register',{username:'carol',email:'carol@spm.dev'})
        expect(again.code).toBe(409)
    })
    it('发布大模块(>100kb)成功并可下载',async()=>{
        const data=Buffer.alloc(200*1024,0xAB)
        const res=await post('/module/publish',{
            name:'big-mod',version:'1.0.0',user:'alice',token:'tok-alice',
            hex:sha256(data),data:data.toString('base64')
        })
        expect(res.code).toBe(200)
        const dl=await post('/module/download',{name:'big-mod',version:'1.0.0'})
        expect(Buffer.from(dl.data.data,'base64').equals(data)).toBe(true)
    })
    it('非法 JSON 返回 JSON 错误',async()=>{
        const r=await fetch(base+'/module/publish',{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:'{bad json'
        })
        const j=await r.json() as any
        expect(j.code).toBe(400)
        expect(j.message).toBeTruthy()
    })
    it('compiler:创建大版本、发布小版本、列表、下载',async()=>{
        const source='compiler source v1.0.0'
        const create=await post('/compiler/add',{
            name:'1.0',description:'',license:'MIT',user:'alice',token:'tok-alice'
        })
        expect(create.code).toBe(200)
        const add=await post('/compiler/publish',{
            name:'1.0',version:'1.0.0',user:'alice',token:'tok-alice',
            hex:sha256(Buffer.from(source)),data:source
        })
        expect(add.code).toBe(200)
        const list=await get('/compiler/list')
        expect(list.data.data['1.0'].lists['1.0.0']).toBeTruthy()
        const dl=await post('/compiler/download',{large_version:'1.0',small_version:'1.0.0'})
        expect(dl.code).toBe(200)
        expect(dl.data.data).toBe(source)
    })
    it('compiler:重复大版本/小版本、非作者、错误 token 被拒',async()=>{
        const dup=await post('/compiler/add',{name:'1.0',user:'alice',token:'tok-alice'})
        expect(dup.code).toBe(400)
        const dup_v=await post('/compiler/publish',{
            name:'1.0',version:'1.0.0',user:'alice',token:'tok-alice',
            data:'x',hex:sha256('x')
        })
        expect(dup_v.code).toBe(400)
        const hijack=await post('/compiler/publish',{
            name:'1.0',version:'1.0.2',user:'bob',token:'tok-bob',
            data:'x',hex:sha256('x')
        })
        expect(hijack.code).toBe(403)
        const unauth=await post('/compiler/add',{name:'2.0',user:'alice',token:'wrong'})
        expect(unauth.code).toBe(401)
    })
    it('compiler:下载不存在的大/小版本返回 404',async()=>{
        const big=await post('/compiler/download',{large_version:'99.0',small_version:'1.0.0'})
        expect(big.code).toBe(404)
        const small=await post('/compiler/download',{large_version:'1.0',small_version:'99.0'})
        expect(small.code).toBe(404)
    })
    it('compiler:哈希不匹配被拒(400)',async()=>{
        const res=await post('/compiler/publish',{
            name:'1.0',version:'1.0.3',user:'alice',token:'tok-alice',
            data:'tampered',hex:'deadbeef'
        })
        expect(res.code).toBe(400)
    })
})
