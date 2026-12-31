import { ASTNode } from '../../ast/decl';
import {Scope, SymbolTable} from '../model'

export class SScope implements Scope{
    table: SymbolTable[]
    constructor() {
        this.table=[]
    }
    lookup(name: string): ASTNode | null {
        for(const item of this.table.reverse())
            if(item.has(name))
                return item.get(name)!
        return null
    }
    insert(name: string, node: ASTNode): void {
        this.table[this.table.length-1].set(name,node)
    }
    enter(): void {
        this.table.push(new Map())
    }
    leave(): void {
        this.table.pop()
    }
}