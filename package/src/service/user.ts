import {route} from '../model'
import {readUsers, result, sha256, writeUsers, verify} from '../utils'
import {random} from '../utils'
const Register:route=(req,res)=>{
    const {username,email}=req.body as {username:string,email:string}
    if(!username||!email)return res.send(result(400))
    const users=readUsers()
    if(users.has(username))return res.send(result(409))
    const token=sha256(random())
    users.set(username,{username,email,token})
    writeUsers(users)
    return res.send(result(200,'注册成功',{token}))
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
