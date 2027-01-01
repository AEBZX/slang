import {Scope} from '../model'

export class SScope<K,V> implements Scope<K,V>{
    global:Map<K,V>
    local:Map<K,V>[]
    split_index:number[]
    constructor(){
        this.global=new Map()
        this.local=[new Map()]
        this.split_index=[0]
    }
    force_lookup(name: K): V|null {
        if(this.global.has(name))
            return this.global.get(name)!
        for(let index=this.local.length-1;index>=0;index--){
            const item=this.local[index]
            if(item.has(name))
                return item.get(name)!
        }
        return null
    }
    lookup(name: K): V | null {
        if(this.global.has(name))
            return this.global.get(name)!
        for(let index=this.local.length-1;index>=this.split_index[this.split_index.length-1];index--){
            const item=this.local[index]
            if(item.has(name))
                return item.get(name)!
        }
        return null
    }
    insert(name: K, data: V): void {
        this.local[this.local.length-1].set(name,data)
    }
    global_insert(name: K, data: V): void {
        this.global.set(name,data)
    }
    enter(split?: boolean): void {
        const lower_bound=split?this.local.length:this.split_index[this.split_index.length-1]
        this.split_index.push(lower_bound)
        this.local.push(new Map())
    }
    leave(): void {
        if(this.local.length<=1)return
        this.local.pop()
        this.split_index.pop()
    }
}
