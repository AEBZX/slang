import { ASTNode } from '../../ast/decl';
import {Scope, SymbolTable} from '../model'

export class SScope implements Scope{
    table: SymbolTable[]
    state:Map<string,boolean>
    implement_:Map<string,string[]>
    index_max:number[]=[-1]
    path:string[]
    constructor() {
        this.table=[new Map()]
        this.state=new Map()
        this.implement_=new Map()
        this.path=[]
    }
    implement_set(child: string, father: string): void {
        if(!this.implement_.has(child))this.implement_.set(child,[])
        this.implement_.get(child)!.push(father)
        //如果father implement grandfather那么child implement grandfather
        if(this.implement_.has(father))
            for(const grandfather of this.implement_.get(father)!)
                this.implement(child,grandfather)
    }
    implement(child: string, father: string): boolean {
        return this.implement_.get(child)!.includes(father);

    }
    lookup(name: string,no_func:boolean=false): ASTNode | null {
        //查询第一个符号表
        if(this.table[0].has(name))
            return this.table[0].get(name)!
        for(const [index,item] of this.table.reverse().entries()){
            if(index==this.index_max[this.index_max.length-1]&&!no_func)break
            if(item.has(name))
                return item.get(name)!
        }
        return null
    }
    insert(name: string, node: ASTNode): void {
        this.table[this.table.length-1].set(name,node)
    }
    enter(func:boolean=false): void {
        if(func)this.index_max.push(this.table.length-1)
        this.table.push(new Map())
    }
    leave(): void {
        this.table.pop()
        if(this.table.length-1==this.index_max[this.index_max.length-1])
            this.index_max.pop()
    }
}