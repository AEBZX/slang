import {Marco} from './model'
import {Logger} from '../../infrastructure/logger'
import {LexLogger} from '../model'

export function marco(filename:string,code:string,marco:Marco,logger:LexLogger){
    const lines=code.split('\n')
    let codes:string[]=[]
    let local_line:number[]=[]
    let type:'slang'|'sasm'='slang'
    let name:string=''
    for(const [index,line] of lines.entries()){
        if(line.startsWith('#marco_begin')){
            const [,type,name]=line.split(' ')
            if(!['slang','sasm'].includes(type))
                logger.auto({
                    level:'error',
                    message:`不存在应用于${type}类型文件的宏`,
                    location:{
                        file:filename,
                        line:[index+1],
                        text:line
                    }
                })
            if(marco.has(name))
                logger.auto({
                    level:'error',
                    message:`宏${name}重复定义`,
                    location:{
                        file:filename,
                        line:[index+1],
                        text:line
                    }
                })
            codes=[]
            local_line=[]
            continue
        }
        if(line.startsWith('#marco_end')){
            marco.set(name,{
                type,
                text:codes.join('\n'),
                location:{
                    file:filename,
                    line:local_line,
                    text:codes.join('\n')
                }
            })
            continue
        }
        codes.push(line)
        local_line.push(index+1)
    }
    if(codes.length>0)
        logger.auto({
            level:'error',
            message:`宏${name}未结束`,
            location:{
                file:filename,
                line:local_line,
                text:codes.join('\n')
            }
        })
    return marco
}