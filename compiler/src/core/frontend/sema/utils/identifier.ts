/*
脱糖时生成标准标识符,以及查找时使用标识符
 */
export function function_name(name:string,index:number):string{
    return `${name}^overload@${index}`
}
export function operation_name(op:string):string{
    return `^operation@${op}`
}
export function cast_name(index:number):string{
    return `^cast@${index}`
}
