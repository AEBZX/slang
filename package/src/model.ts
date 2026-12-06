import {Request, Response} from 'express'

export type EmailData={
    host:string,
    port:string,
    username:string,
    password:string,
}
export type Result<T>={
    message:string
    data:T,
    code:number
}
export type User={
    password:string,
    login:boolean,
    email:string
}
export type UserConfig={
    admin:string,
    users:Map<string,User>
}
export type Data={
    description:string,
    author:string,
    license?:string,
    lists:Map<string,{
        local:string
        license:string
        hash:string
        buffer:boolean
    }>
}
export type DataConfig=Map<string,Data>
export type Config={
    host:string
    port:string|number
    username:string
    password:string
    email:string
    token:string
    smtp:string
    smtp_port?:string|number
}
export type route=(req:Request,res:Response)=>void