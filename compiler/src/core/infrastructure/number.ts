const number_start=['0x','0o','0b']
const DIGIT_CHARS='0123456789abcdef'
function add(a: string, b: string): string {
    let i = a.length - 1
    let j = b.length - 1
    let carry = 0
    let res = ''
    while (i >= 0 || j >= 0 || carry > 0) {
        const da = i >= 0 ? a.charCodeAt(i) - 48 : 0
        const db = j >= 0 ? b.charCodeAt(j) - 48 : 0
        const sum = da + db + carry
        res = String.fromCharCode(48 + (sum % 10)) + res
        carry = sum > 9 ? 1 : 0
        i--
        j--
    }
    return res
}
function mul(a: string, b: string): string {
    if (a === '0' || b === '0') {
        return '0'
    }
    const n = a.length
    const m = b.length
    const arr = new Array<number>(n + m).fill(0)
    for (let i = n - 1; i >= 0; i--) {
        const da = a.charCodeAt(i) - 48
        for (let j = m - 1; j >= 0; j--) {
            const db = b.charCodeAt(j) - 48
            const sum = arr[i + j + 1] + da * db
            arr[i + j + 1] = sum % 10
            arr[i + j] += Math.floor(sum / 10)
        }
    }
    return arr.join('').replace(/^0+/, '') || '0'
}
function to(str:string,num:number){
    let ret='0'
    let base='1'
    for(let i=str.length-1;i>=0;i--){
        const digit=DIGIT_CHARS.indexOf(str[i])
        ret=add(ret,mul(''+digit,base))
        base=mul(base,''+num)
    }
    return ret
}
//转换为方便处理的标准形式
function to_decimal(str:string){
    //直接是0x,0b,0o,返回0
    const str_data=str.toLocaleLowerCase()
    if(number_start.includes(str_data))return '0'
    //是否是非10进制,如果不是那么按整数处理就行
    if(number_start.some(i=>str_data.startsWith(i))){
        if(str_data.startsWith('0x'))return to(str_data.slice(2),16)+'.0'
        if(str_data.startsWith('0b'))return to(str_data.slice(2),2)+'.0'
        if(str_data.startsWith('0o'))return to(str_data.slice(2),8)+'.0'
    }
    //考虑是number.的情况
    if(str.endsWith('.'))return str+'0'
    //否则就是标准十进制
    return str
}
//将输入的decimal.decimal形式转换为二进制字符串
//辅助函数:decimal->binary
function decimalStringToBinary(input: string) {
    //去掉input的前导0
    input=input.replace(/^0+/,'')
    if(input=='')return '0'
    let bits = ''
    while (input.length > 0) {
        let carry = 0
        let quotient = ''
        for (let i = 0; i < input.length; i++) {
            const cur = carry * 10 + JSON.parse(input.charAt(i))
            const digit = Math.floor(cur / 2)
            carry = cur % 2
            if (quotient.length > 0 || digit !== 0)
                quotient += String(digit)
        }
        bits += String(carry)
        input= quotient
    }
    return bits.split('').reverse().join('')
}
function integerToStd(input:string){
    input=decimalStringToBinary(input)
    //length<31直接当数字返回
    if(input.length<31)return input
    //否则分成若干份
    const length=Math.ceil(input.length/31)
    const ret:string[]=[]
    for(let i=0;i<length;i++)
        ret.push(input.slice(i*31,i*31+31))
    return ret
}
function to_array(data:string|string[]){
    if(typeof data=='string')return [data]
    return data
}
export default function convert(number:string){
    number=to_decimal(number)
    if(number.includes('.')){
        const [integer,decimal]=number.split('.')
        const std_int=integerToStd(integer)
        const trimmed_decimal=decimal.replace(/0+$/,'')
        const std_dec=integerToStd(trimmed_decimal==''?'0':trimmed_decimal)
        return [to_array(std_int),to_array(std_dec)]
    }
    const std=integerToStd(number)
    if(Array.isArray(std))return [std]
    return std
}