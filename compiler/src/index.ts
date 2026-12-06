//内置
import {readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import generate from './generate'
import lexer from './lexer'
import parser from './parser'
import check from './check'
import desugar from './desugar'
import hir from './hir'
import ir from './ir'
import optimize from './optimize'
import PeepholeTool from './utils/lib/tool'

const toolToRound=new Map<string,number>([
    ['lexer',0],
    ['parser',1],
    ['check',2],
    ['desugar',3],
    ['hir',4],
    ['ir',5],
    ['optimize',6],
    ['generate',7]
])
type plugin=(tool:PeepholeTool[],config:any)=>PeepholeTool[]
class Runner{
    tool:PeepholeTool[]=[]
    plu:plugin[]=[]
    register(tool:PeepholeTool){
        this.tool[toolToRound.get(tool.name)]=tool
        return this
    }
    plugin(...pl:plugin[]){
        this.plu.push(...pl)
        return this
    }
    run(code:string[],config:any){
        let ret:any=code
        for(const i of this.plu) this.tool=i(this.tool,config)
        for(const t of this.tool){
            if(t==null)continue
            const out=t.run(ret)
            if(t.name!='check'){
                ret=out
                continue
            }
            const errs:string[]=(out?.global?.error)??[]
            if(errs.length>0)
                throw new Error(`check 报错:\n${errs.join('\n')}`)
        }
        return ret
    }
}
export default function compile(code:string[],plugin:plugin[]=[],config:any){
    return new Runner().register(lexer).register(parser).register(check).register(desugar).register(hir).register(ir)
        .register(optimize).register(generate).plugin(...plugin).run(code,config)
}
function collect(dir:string,ignore:string):string[]{
    const out:string[]=[]
    const walk=(current:string)=>{
        for(const entry of readdirSync(current,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
            if(entry.name=='node_modules'||entry.name==ignore)continue
            const full=join(current,entry.name)
            if(entry.isDirectory()){
                walk(full)
                continue
            }
            if(entry.name.endsWith('.sl'))
                out.push(readFileSync(full,'utf-8'))
        }
    }
    walk(dir)
    return out
}
function main(){
    const args=process.argv.slice(2)
    if(args[0]!='compiler'){
        console.error('usage: compiler.js compiler --dir <dir> --ignore <dir> --output <name> --optimize <0|1|2>')
        process.exit(2)
    }
    let dir=process.cwd()
    let ignore=''
    let output='out'
    let optimize=0
    for(let i=1;i<args.length;i++){
        const value=args[i+1]
        if(args[i]=='--dir'){dir=value;i++}
        else if(args[i]=='--ignore'){ignore=value;i++}
        else if(args[i]=='--output'){output=value;i++}
        else if(args[i]=='--optimize'){optimize=Number(value);i++}
    }
    const sources=collect(dir,ignore)
    if(sources.length==0){
        console.error('没有找到 .sl 源文件: '+dir)
        process.exit(1)
    }
    const sbin=compile(sources,[],{optimize})
    const target=join(dir,output.endsWith('.sbin')?output:output+'.sbin')
    writeFileSync(target,sbin)
    console.log('compiled '+sources.length+' file(s) -> '+target)
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href)
    main()
