import {Factory, MatchResult, SAsmASTFactory} from '../../model'
import {child_get, each_child, token_get} from '../util'
import {Command, Define, SAsmFile, Zone} from '../../../ast/decl'
import {location} from '../../utils/location'
import {DoGenericIden, DoParamIden} from '../shared'

const ZoneFactory:SAsmASTFactory=(data, logger, build)=>{
    const name=token_get(data,'name')!
    const body=child_get<MatchResult>(data,'body')
    let command:Command[]=[]
    each_child(body,(index,item)=>{
        command.push(build(item) as Command)
    })
    return new Zone(location(data),name,command)
}
const DefineFactory:SAsmASTFactory=(data, logger, build)=>{
    const name_list=child_get<MatchResult>(data,'name')
    let name:string[]=[]
    each_child(name_list,(index,item)=>{
        name.push(token_get(item,'name')!)
    })
    const generic=DoGenericIden(data,build)
    const param=DoParamIden(data,build)
    const zone_list=child_get<MatchResult>(data,'zones')
    let zone:Zone[]=[]
    each_child(zone_list,(index,item)=>{
        zone.push(build(item) as Zone)
    })
    return new Define(location(data),name,generic,param,zone)
}
const FileFactory:SAsmASTFactory=(data, logger, build)=>{
    const define_list=child_get<MatchResult>(data,'define')
    let define:Define[]=[]
    each_child(define_list,(index,item)=>{
        define.push(build(item) as Define)
    })
    return new SAsmFile(location(data),'',define)
}
export function zone_factory_register(factory:Factory){
    return factory.Register('zone',ZoneFactory)
        .Register('define',DefineFactory)
        .EntrySet(FileFactory)
}