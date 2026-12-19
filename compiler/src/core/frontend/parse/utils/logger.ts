import {Diagnostic, LEVELS, Logger, SourceLocation, SourceLocationToString} from '../../../infrastructure/logger'

export class ParseLogger implements Logger{
    private has_error: boolean = false

    error(message: string) {
        this.has_error = true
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

    flush() {
        if (this.has_error)
            process.exit(114514)
    }
    auto(message: Diagnostic) {
        switch (message.level) {
            case 'error':
                this.error(message.message + '在' + SourceLocationToString(message.location))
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
export function ParseError(location:SourceLocation,str:string):Diagnostic{
    return {
        location,
        level:'error',
        message:`无法解析的token:${str}`
    }
}