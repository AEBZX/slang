import {ProjectConfig} from './model.ts'
import {
    compress,
    decompress,
    global_config,
    net,
    project_config,
    verify,
    write_global_config,
    write_project_config
} from './utils'
import {input, select} from '@inquirer/prompts'
import {existsSync, mkdirSync, readFileSync, readdirSync, rmdirSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'

async function init(yes:boolean=false){
    //默认为当前目录名
    const project_name=path.basename(process.cwd())
    const name=yes?project_name:await input({message:'项目名',default:project_name||'project'})
    const version=yes?'1.0.0':await input({message:'版本号',default:'1.0.0'})
    const author=yes?global_config().username:await input({message:'作者',default:global_config().username})
    const license=yes?'MIT':await input({message:'协议',default:'MIT'})
    const lib=yes?'lib':await input({message:'库目录',default:'lib'})
    const optimize=yes?0:await select({message:'优化级别',choices:[
            {
                name:'不优化',
                value:0
            },
            {
                name:'普通优化',
                value:1
            },
            {
                name:'激进优化',
                value:2
            }
        ],default:0})
    const output=(yes?name:await input({message:'输出文件(.sbin)',default:name}))+'.sbin'
    const venv=yes?'venv':await input({message:'虚拟环境目录',default:'venv'})
    let compiler_menu=(await net.list.compiler()).filter(i=>i.child.length!=0)
    if(compiler_menu.length==0)throw new Error('服务端没有可用的编译器版本')
    let compiler_large_version=compiler_menu.map((item)=>item.version)
    const compiler=yes?compiler_menu[compiler_menu.length-1].version:await select({message:'选择Slang版本',choices:compiler_large_version})
    //服务端 CompilerChild 无 date 字段,按列表顺序(服务端 push 顺序,新版本在后)
    let compiler_small_version=compiler_menu.find((item)=>item.version==compiler).child
        .map((item)=>item.version)
    const small=yes?compiler_small_version[compiler_small_version.length-1]:await select({message:'选择Slang小版本',choices:compiler_small_version})
    let vm_menu=await net.list.vm()
    if(vm_menu.length==0)throw new Error('服务端没有可用的虚拟机版本')
    const vm=yes?vm_menu[vm_menu.length-1].version:await select({message:'选择虚拟机版本',choices:vm_menu.map((item)=>{
        return {name:`${item.version}(基于${item.isa}指令集)`,value:item.version}
    })})
    let _compiler=await net.download.compiler(compiler,small)
    let _vm=await net.download.vm(vm)
    if(createHash('sha256').update(_compiler).digest('hex')!=
        compiler_menu.find(i=>i.version==compiler).child
            .find(i=>i.version==small).hex)
        throw new Error('文件校验失败')
    if(createHash('sha256').update(_vm).digest('hex')!=
        vm_menu.find(i=>i.version==vm).hex)
        throw new Error('文件校验失败')
    mkdirSync(path.join(process.cwd(),venv),{recursive:true})
    writeFileSync(path.join(process.cwd(),venv,'compiler.js'),_compiler,'utf-8')
    writeFileSync(path.join(process.cwd(),venv,'vm'+(os.type()=='Windows_NT'?'.exe':'')),_vm)
    const write:ProjectConfig={
        name,
        version,
        author,
        license,
        ignore:[lib],
        dependency:[],
        optimize,
        output,
        venv:{
            dir:venv,
            compiler,
            vm,
            compiler_version:small,
            vm_version:vm
        },
        lib:{
            local:lib,
            data:[]
        }
    }
    writeFileSync(path.join(process.cwd(),'slang.json'),JSON.stringify(write,null,4),'utf-8')
}
async function install(name:string,version:string,d:boolean=true){
    verify(process.cwd())
    let config=project_config(process.cwd())
    let list=await net.list.module()
    if(!(list.find((item)=>item.name==name&&
    item.version.map(i=>i.version==version).includes(true))))
        throw new Error(`不存在${name}@${version}`)
    if(config.lib.data.find((item)=>item.name==name&&item.version==version))
        throw new Error(`${name}已安装`)
    let module=
        list.find((item)=>item.name==name)
            .version.find((item)=>item.version==version)
    if(!module)throw new Error(`不存在${name}@${version}`)
    //检查依赖是否冲突,以及需要安装的包
    let dependencies:{name:string,version:string}[]=[]
    for(let i of (module.dependencies||[])){
        if(config.lib.data.find((item)=>item.name==i.name&&item.version!=i.version))
            throw new Error(`依赖冲突${i.name}@${i.version}`)
        if(!config.lib.data.find((item)=>item.name==i.name))
            dependencies.push(i)
    }
    console.log(`install ${name}@${version}`)
    config.lib.data.push({
        name,
        version
    })
    if(!config.lock)config.lock=[]
    config.lock.push({
        name,
        dependencies:dependencies
    })
    if(d)config.dependency.push({name, version})
    for(let i of dependencies)
        await install(i.name,i.version,false)
    await decompress(name, await net.download.module(name, version), path.join(process.cwd(), config.lib.local),
        module.hex)
    write_project_config(process.cwd(), config)
}
async function uninstall(name:string){
    verify(process.cwd())
    let config=project_config(process.cwd())
    //寻找是否存在
    if(!config.dependency.find((item)=>item.name==name))
        throw new Error(`${name}未安装`)
    console.log(`uninstall ${name}`)
    let lock=config.lock?.find(i=>i.name==name)
    let dependencies:string[]=(lock?lock.dependencies:[]).map(i=>i.name).filter(i=>!config.dependency.find(j=>j.name==i))
        .filter(i=>!config.lock.map(j=>j.dependencies
            .find(k=>k.name==i)!=null).includes(true))
    for(let i of dependencies)
        await uninstall(i)
    config.dependency=config.dependency.filter((item)=>item.name!=name)
    config.lib.data=config.lib.data.filter((item)=>item.name!=name)
    config.lock=config.lock.filter((item)=>item.name!=name)
    rmdirSync(path.join(process.cwd(), config.lib.local, name))
    write_project_config(process.cwd(), config)
}
async function publish_module(){
    verify(process.cwd())
    let config=project_config(process.cwd())
    let global=global_config()
    let list=await net.list.module()
    if(list.find((item)=>item.name==config.name&&
    item.version.map(i=>i.version==config.version).includes(true)))
        throw new Error(`${config.name}@${config.version}已经存在`)
    console.log(`publish ${config.name}`)
    let data=await compress(config.ignore, process.cwd())
    //token 用全局配置里的 token(注册后由服务器发到邮箱,用户 config set token 配置)
    //旧 slang.json 可能没有 dependency 字段,默认空数组
    let deps = config.dependency || []
    await net.publish.module(config.name, global.username, global.token, {
        dependencies: deps, hex: createHash('sha256').update(data).digest('hex'),
        source: '', version: config.version
    },data)
}
async function publish_vm(local:string,version:string,isa:string,license:string){
    let config=global_config()
    let list=await net.list.vm()
    if(!existsSync(local))
        throw new Error(`${local}不存在`)
    if(list.find((item)=>item.version==version))
        throw new Error(`vm-${version}已经存在`)
    console.log(`publish ${local}`)
    let data:Buffer=readFileSync(local)
    await net.publish.vm(config.username,config.token,{
        version, isa, author: config.username, license,source:'',
        hex: createHash('sha256').update(data).digest('hex')
    },data)
}
async function create_compiler(license:string,version:string){
    let config=global_config()
    let list=await net.list.compiler()
    if(list.find((item)=>item.version==version))
        throw new Error(`compiler-${version}已经存在`)
    console.log(`create compiler ${version}`)
    await net.publish.compiler_create(config.username,config.token,license,version)
}
async function publish_compiler(local:string,large_version:string,small_version:string){
    let config=global_config()
    let list=await net.list.compiler()
    if(!existsSync(local))
        throw new Error(`${local}不存在`)
    if(!list.find((item)=>item.version==large_version))
        throw new Error(`compiler-${large_version}不存在`)
    if(list.find(item=>item.version==large_version).child.find(i=>i.version==small_version))
        throw new Error(`compiler-${large_version}.${small_version}已经存在`)
    console.log(`publish compiler ${large_version}.${small_version}`)
    let data=readFileSync(local,'utf-8')
    await net.publish.compiler(config.username,config.token,large_version,{
        version: small_version, hex: createHash('sha256').update(data).digest('hex'),
        source:''
    },data)
}
async function config_set(key:string,value:string){
    if(!['server','username','password','token'].includes(key))
        throw new Error('不存在的配置项')
    let config=global_config()
    config[key]=value
    write_global_config(config)
}
async function config_verify(){
    let config=global_config()
    let data=await net.user.verify(config.username,config.token)
    if(data!='')throw new Error(data)
}
async function register(username:string,email:string){
    let config=global_config()
    //服务端 register 返回 data:null,token 只通过邮箱发送,用户需 config set token <邮箱收到的token>
    await net.user.register(username,email)
    console.log('注册成功,token已发送到邮箱,请使用 config set token <token> 配置')
}
async function compiler(cwd:string=process.cwd()){
    let config=project_config(cwd)
    let venv=config.venv.dir||'venv'
    const compiler_js=path.join(cwd,venv,'compiler.js')
    if(!existsSync(compiler_js))
        throw new Error(`没有找到编译器: ${compiler_js},请先 slang init`)
    const sources:string[]=[]
    const walk=(current:string)=>{
        for(const entry of readdirSync(current,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
            if(entry.name==venv||entry.name=='node_modules')continue
            const full=path.join(current,entry.name)
            if(entry.isDirectory()){
                walk(full)
                continue
            }
            if(entry.name.endsWith('.sl'))
                sources.push(readFileSync(full,'utf-8'))
        }
    }
    walk(cwd)
    if(sources.length==0)
        throw new Error('没有找到 .sl 源文件: '+cwd)
    const compile=(await import(pathToFileURL(compiler_js).href)).default
    const sbin=await compile(sources,[],{optimize:config.optimize??0})
    const output=config.output.endsWith('.sbin')?config.output:config.output+'.sbin'
    writeFileSync(path.join(cwd,output),sbin)
    console.log(`compiled ${sources.length} file(s) -> ${path.join(cwd,output)}`)
}
function benchmark(avg:boolean=false){
    console.log('benchmark:')
    const r=()=>{
        const start=Date.now()
        run()
        const end=Date.now()
        return end-start
    }
    if(!avg) {
        console.log('time:' + r() + 'ms')
        return
    }
    let use_time:number[]=[]
    for(let i=0;i<10;i++){
        console.log(i+':'+r()+'ms')
        use_time.push(r())
    }
    console.log('avg: '+use_time.reduce((a,b)=>a+b,0)/use_time.length+'ms')
}
function run(cwd:string=process.cwd()){
    let config=project_config(cwd)
    let venv=config.venv.dir||'venv'
    let sbin=config.output.endsWith('.sbin')?config.output:config.output+'.sbin'
    spawnSync(path.join(cwd,venv,'vm'+(os.type()=='Windows_NT'?'.exe':'')),[path.join(cwd,sbin)],{
        stdio: 'inherit',
        shell: true
    })
}
async function go(){
    await compiler()
    run()
}
export default {
    init,
    install,
    uninstall,
    publish_module,
    publish_vm,
    create_compiler,
    publish_compiler,
    config_set,
    config_verify,
    register,
    compiler,
    run,
    go,
    benchmark
}