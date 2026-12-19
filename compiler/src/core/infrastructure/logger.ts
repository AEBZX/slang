export interface SourceLocation{
    readonly file:string
    readonly line:number[]
    readonly text:string
}
export interface Diagnostic {
    readonly message: string
    readonly level: 'error' | 'warn' | 'info' | 'log'
    readonly location: SourceLocation
}
export interface Logger{
    log(message:string):void
    error(message:string):void
    warn(message:string):void
    info(message:string):void
    auto(message:Diagnostic):void
}
export const LEVELS = {
    ERROR: '\x1b[1;31m[ERROR]\x1b[0m',
    WARN:  '\x1b[1;33m[WARN]\x1b[0m',
    INFO:  '\x1b[1;32m[INFO]\x1b[0m',
    LOG: '\x1b[1m[LOG]\x1b[0m'
}
export function SourceLocationToString(local:SourceLocation){
    return `文件${local.file}的第${local.line.join(',')}行:${local.text}`
}