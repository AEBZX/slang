import {Marco, OriginalMarco, OriginalMarcoData} from './model'
import {Logger} from '../../../infrastructure/logger'
import {Token} from '../tokenizer/model'
import {LexLogger} from '../util'
export function marcoDecode(filename:string,code:string,marco:OriginalMarco,logger:LexLogger){
    const lines=code.split('\n')
    let codes:string[]=[]
    let local_line:number[]=[]
    let type:'slang'|'sasm'='slang'
    let name:string=''
    for(const [index,line] of lines.entries()){
        if(line.startsWith('#marco_begin')){
            const [,marco_type,marco_name]=line.split(' ')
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
            if(marco.has(marco_name))
                logger.auto({
                    level:'error',
                    message:`宏${marco_name}重复定义`,
                    location:{
                        file:filename,
                        line:[index+1],
                        text:line
                    }
                })
            type=marco_type as 'slang'|'sasm'
            name=marco_name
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
            codes=[]
            local_line=[]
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
export function marcoReplace(filename:string,code:Token[],marco:Marco,logger:LexLogger){
    const type:'slang'|'sasm'=filename.endsWith('.sl')?'slang':'sasm'
    let tokens:Token[]=[]
    for(const token of code){
        tokens.push(token)
        for(const [marco_name,marco_data] of marco){
            if(marco_data.type!==type)continue
            if(token.value==='$'+marco_name){
                //把之前压入的原始token弹出
                tokens.pop()
                tokens.push(...marco_data.token)
                break
            }
        }
    }
    let need_continue=false
    for(const token of tokens)
        for(const [name,data] of marco)
            if(token.value==='$'+name&&data.type==type){
                need_continue=true
                break
            }
    if(need_continue)
        return marcoReplace(filename,tokens,marco,logger)
    return tokens
}