import { ASTNode } from '../../ast/decl';
import {Scope} from '../model'

export class SScope<K,V> implements Scope<K,V>{
    global:Map<K,V>
    local:Map<K,V>[]
    split_index:number[]=[-1]
    constructor(){
        this.global=new Map()
        this.local=[]
    }
    lookup(name: K): V | null {
        if(this.global.has(name))
            return this.global.get(name)!
        for(const [index,item] of this.local.reverse().entries()){
            if(index==this.split_index[this.split_index.length-1])break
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
        if(split)this.split_index.push(this.local.length-1)
        else this.split_index.push(-1)
        this.local.push(new Map())
    }
    leave(): void {
        this.local.pop()
        this.split_index.pop()
    }
}