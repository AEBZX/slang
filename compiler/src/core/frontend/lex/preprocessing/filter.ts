//对输入的文件进行筛除
import {CompilerData, CompilerOption} from '../../../infrastructure/compiler'

import {LexLogger} from '../util'

export function filter(option:CompilerOption,file:Map<string,string|Buffer>,logger:LexLogger):CompilerData{
    logger.log(`优化选项:${option.optimize}`)
    logger.log(`支持宏:${option.mix_sMarco}`)
    logger.log(`支持库:${option.mix_sLib}`)
    logger.log(`支持与sasm混合编译:${option.mix_sAsm}`)
    const prefix_list=['.sl']
    if(option.mix_sAsm)
        prefix_list.push('.sasm')
    if(option.mix_sMarco)
        prefix_list.push('.smarco')
    if(option.mix_sLib)
        prefix_list.push('.slib')
    let data:Map<string,string|Buffer>=new Map()
    for(const [filename,filedata] of file)
        for(const prefix of prefix_list)
            if(filename.endsWith(prefix))
                data.set(filename,filedata)
    logger.log(`共有${file.size-data.size}个文件不是需要编译的文件,已忽略`)
    //检查是否符合要求
    for(const [filename,content] of data){
        if(filename.endsWith('sl')&&typeof content!=='string')
            logger.error(`slang源文件${filename}不是文本文件`)
        if(filename.endsWith('sasm')&&typeof content!=='string')
            logger.error(`sasm源文件${filename}不是文本文件`)
        if(filename.endsWith('smarco')&&typeof content!=='string')
            logger.error(`smarco源文件${filename}不是文本文件`)
        if(filename.endsWith('slib')&&typeof content==='string')
            logger.error(`库文件${filename}不是二进制文件`)
    }
    logger.flush()
    const slang_source:Map<string,string>=new Map()
    const sAsm_source:Map<string,string>=new Map()
    const sMarco_source:Map<string,string>=new Map()
    const sLib_source:Map<string,Buffer>=new Map()
    for(const [filename,content] of data){
        if(filename.endsWith('.sl'))
            slang_source.set(filename,content as string)
        if(filename.endsWith('.sasm'))
            sAsm_source.set(filename,content as string)
        if(filename.endsWith('.smarco'))
            sMarco_source.set(filename,content as string)
        if(filename.endsWith('.slib'))
            sLib_source.set(filename,content as Buffer)
    }
    return {
        slang_source,
        sAsm_source,
        sMarco_source,
        sLib_source
    }
}