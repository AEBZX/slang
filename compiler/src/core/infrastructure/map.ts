export function merge<K,V>(a:Map<K,V>,b:Map<K,V>){
    let ret:Map<K,V>=new Map()
    for(const [key,value] of a)
        ret.set(key,value)
    for(const [key,value] of b)
        ret.set(key,value)
    return ret
}
export function map<K,V>(data:Map<K,V>,func:(key:K,value:V)=>V){
    let ret:Map<K,V>=new Map()
    for(const [key,value] of data)
        ret.set(key,func(key,value))
    return ret
}