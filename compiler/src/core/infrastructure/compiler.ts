export interface CompilerOption{
    readonly optimize:'o0'|'o1'|'o2'|'o3'
    readonly mix_sAsm:boolean
    readonly mix_sMarco:boolean
    readonly mix_sLib:boolean
    readonly build_lib:boolean
    readonly main_func:string
}
export interface CompilerData{
    readonly slang_source:Map<string,string>
    readonly sAsm_source:Map<string,string>
    readonly sMarco_source:Map<string,string>
    readonly sLib_source:Map<string,Buffer>
}
export interface Compiler{
    readonly option:CompilerOption
    readonly data:CompilerData
}