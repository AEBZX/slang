//CLI 调用编译器:动态 import venv/compiler.js,收集 .sl 源码,按配置写输出
import {afterAll, beforeAll, expect, it} from 'vitest'
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import * as path from 'node:path'
import command from '../command.ts'
let dir=''
beforeAll(()=>{
    dir=mkdtempSync(path.join(tmpdir(),'cli-compiler-'))
    mkdirSync(path.join(dir,'venv'),{recursive:true})
    mkdirSync(path.join(dir,'src'),{recursive:true})
    writeFileSync(path.join(dir,'venv/compiler.js'),
        'export default (sources,plugin,config)=>Buffer.from(JSON.stringify({sources,config}))')
    writeFileSync(path.join(dir,'src/a.sl'),'a')
    writeFileSync(path.join(dir,'src/b.sl'),'b')
    writeFileSync(path.join(dir,'slang.json'),JSON.stringify({
        name:'p',version:'1',author:'t',license:'MIT',ignore:[],
        optimize:2,output:'out',
        venv:{dir:'venv',compiler:'1',vm:'2',compiler_version:'1',vm_version:'2'},
        dependency:[],lib:{local:'lib',data:[]}
    }))
})
afterAll(()=>rmSync(dir,{recursive:true,force:true}))
it('compiler() 动态 import 编译器并写 sbin',async()=>{
    await command.compiler(dir)
    const out=JSON.parse(readFileSync(path.join(dir,'out.sbin'),'utf-8'))
    expect(out.sources).toEqual(['a','b'])
    expect(out.config.optimize).toBe(2)
})
