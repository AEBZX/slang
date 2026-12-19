function char_to_number(data:string){
    const bytes = new TextEncoder().encode(data)
    let n = 0
    for (const b of bytes) n = n * 256 + b
    return n
}
export default function convert(data:string){
    return data.split('').map(char_to_number)
}