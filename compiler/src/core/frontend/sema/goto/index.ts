import {Sema} from '../model'
import {SAsmBuild} from './build/sasm'
import {SAsmCheck} from './check/sasm'
import {SlangBuild} from './build/slang'
import {SlangCheck} from './check/slang'

export function GotoCheckSemaFactory(factory:Sema){
    factory.goto_check=(node,tool)=>{
        if(Array.isArray(node)){
            SAsmBuild(node,tool)
            SAsmCheck(node,tool)
            return
        }
        SlangBuild(node,tool)
        SlangCheck(node,tool)
    }
    return factory
}