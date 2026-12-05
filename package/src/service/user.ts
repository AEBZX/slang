import {route, Config} from '../model'
import {
    configPath,
    email_send,
    EmailBody,
    readConfig,
    readUsers,
    result,
    sha256,
    writeUsers,
    verify
} from '../utils'
import {random} from '../utils'
const Register:route=(req,res)=>{
    const {username,email}=req.body as {username:string,email:string}
    if(!username||!email)return res.send(result(400))
    const users=readUsers()
    if(users.has(username))return res.send(result(409))
    const token=sha256(random())
    const raw=token
    const config=readConfig<Config>(configPath)
    if(!config.smtp||!config.email||!config.token){
        users.set(username,{username,email,token:sha256(raw)})
        writeUsers(users)
        return res.send(result(200,'未配置SMTP,已直接返回token',{token:raw}))
    }
    const from=`SPMServer <${config.email}>`
    email_send(EmailBody(),from,email,'你的token',
        `这是你的token,不要随便告诉其他人除非你喜欢被盗号,: ${raw}`,(success:boolean)=>{
            if(!success)return res.send(result(500))
            users.set(username,{username,email,token:sha256(raw)})
            writeUsers(users)
            res.send(result(200,'注册成功',{token:raw}))
        })
}
const Verify:route=(req,res)=>{
    const {username,token}=req.body as {username:string,token:string}
    const ok=verify(username,token,readUsers())==200
    if(!ok)return res.send({code:400,message:'用户不存在或者token配置不正确',data:false})
    return res.send(result(200,'成功',true))
}
const Health:route=(req,res)=>{
    return res.send({code:200,message:'is SPM Server',data:null})
}
export default new Map<string,route>([
    ['/user/register',Register],
    ['/user/verify',Verify],
    ['/health',Health]
])
