import {Diagnostic, LEVELS, Logger, SourceLocationToString} from '../infrastructure/logger'
import {Token} from './tokenizer/model'
import {SLibData} from './preprocessing/model'
export class LexLogger implements Logger {
    private has_error:boolean=false
    error(message: string) {
        this.has_error=true
        console.log(`${LEVELS.ERROR}${message}`)
    }
    warn(message: string) {
        console.log(`${LEVELS.WARN}${message}`)
    }

    info(message: string) {
        console.log(`${LEVELS.INFO}${message}`)
    }

    log(message: string) {
        console.log(`${LEVELS.LOG}${message}`)
    }
    flush(){
        if(this.has_error)
            process.exit(114514)
    }
    auto(message: Diagnostic) {
        switch (message.level) {
            case 'error':
                this.error(message.message + '在' + SourceLocationToString(message.location))
                process.exit(114514)
                break
            case 'warn':
                this.warn(message.message + '在' + SourceLocationToString(message.location))
                break
            case 'info':
                this.info(message.message + '在' + SourceLocationToString(message.location))
                break
            case 'log':
                this.log(message.message + '在' + SourceLocationToString(message.location))
                break
        }
    }
}
export interface LexResult{
    readonly slang_source:Map<string,Token[]>
    readonly sasm_source:Map<string,Token[]>
    readonly slib_data:Map<string,SLibData>
}