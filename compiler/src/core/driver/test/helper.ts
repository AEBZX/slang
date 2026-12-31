import {CompilerOption} from '../../infrastructure/compiler'
import {LexResult} from '../../frontend/lex/model'
import {LexDriver} from '../fronted.lex'

export function driverOption():CompilerOption{
    return {
        optimize:'o0',
        mix_sAsm:true,
        mix_sMarco:true,
        mix_sLib:true,
        build_lib:false,
        main_func:'main'
    }
}

export function lexOf(files:Map<string,string|Buffer>):LexResult{
    return LexDriver(driverOption(),files)
}
