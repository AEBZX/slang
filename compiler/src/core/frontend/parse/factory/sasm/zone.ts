import {MatchResult, SAsmASTFactory} from '../../model'
import {child_get, each_child, token_get} from '../util'
import {Command, Define, Zone} from '../../../ast/decl'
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