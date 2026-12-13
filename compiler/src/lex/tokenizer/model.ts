import {Diagnostic, LEVELS, Logger, SourceLocation, SourceLocationToString} from '../../infrastructure/logger'
export class LexLogger implements Logger{
    error(message: string){
        console.log(`${LEVELS.ERROR}${message}`)
        process.exit(114514)
    }
    warn(message: string) {
        console.log(`${LEVELS.WARN}${message}`)
    }
    info(message: string){
        console.log(`${LEVELS.INFO}${message}`)
    }
    log(message:string){
        console.log(`${LEVELS.LOG}${message}`)
    }
    auto(message: Diagnostic) {
        switch (message.level){
            case 'error':
                this.error(message.message+'在'+SourceLocationToString(message.location))
                process.exit(114514)
                break
            case 'warn':
                this.warn(message.message+'在'+SourceLocationToString(message.location))
                break
            case 'info':
                this.info(message.message+'在'+SourceLocationToString(message.location))
                break
            case 'log':
                this.log(message.message+'在'+SourceLocationToString(message.location))
                break
        }
    }
}
export enum TokenType{
    NUMBER,
    STRING,
    IDENTIFIER,
    KEYWORD,
    COMMENT,
    CHAR,
    EOF
}
export interface Token{
    readonly type:TokenType
    readonly value:string
    readonly location:SourceLocation
}
export class TokenizerTool{
    public readonly logger:LexLogger=new LexLogger()
    private readonly code:string
    public readonly file:string
    private index:number=0
    public line:number=1
    private backup_index:number[]=[]
    private backup_line:number[]=[]
    constructor(file:string,code:string){
        this.file=file
        this.code = code
    }
    next():string|null{
        if(this.index>=this.code.length){
            return null
        }
        if(this.code[this.index]==='\n')this.line++
        return this.code[this.index++]
    }
    peek():string|null{
        if(this.index>=this.code.length){
            return null
        }
        return this.code[this.index]
    }
    now():string|null{
        if(this.index<=0)
            return null
        return this.code[this.index-1]
    }
    now_line():string|null{
        if(this.peek()==null)
            return null
        return this.code.split('\n')[this.line-1]
    }
    backup(){
        this.backup_index.push(this.index)
        this.backup_line.push(this.line)
    }
    clean(){
        this.backup_index.pop()
        this.backup_line.pop()
    }
    restore(){
        const index=this.backup_index.pop()
        const line=this.backup_line.pop()
        if(index==null||line==null){
            this.logger.error('没有备份点')
            return
        }
        this.index=index
        this.line=line
    }
}