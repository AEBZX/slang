import {SourceLocation} from '../../infrastructure/logger'
import {Module} from './slang/block'

export interface ASTNode{
    readonly location:SourceLocation
}
export class Type implements ASTNode{
    constructor(public location:SourceLocation) {
    }
    type: Type|null=null
}
export interface SlangASTNode extends ASTNode{
    type:Type|null
}
export class Expr implements SlangASTNode{
    operation:string=''
    cast:string=''
    constructor(public location:SourceLocation) {
    }
    type: Type|null=null
}
export class Stmt implements SlangASTNode{
    constructor(public location:SourceLocation) {}
    type: Type|null=null
}
export class Link implements SlangASTNode{
    location: SourceLocation
    type: Type | null
    constructor(location: SourceLocation,public alias:string,public as:string[]) {
        this.location = location
        this.type = null
    }
}
export class Modifier implements SlangASTNode{
    constructor(location:SourceLocation,public public_:boolean|null,public static_:boolean|null) {
        this.location=location
    }
    type: Type | null=null
    location: SourceLocation
}
export class Block implements SlangASTNode{
    location: SourceLocation
    type: Type | null
    lib_ref:boolean=false
    constructor(location: SourceLocation,public name:string,public modifier:Modifier) {
        this.location = location
        this.type = null
    }
}
export class SlangFile implements SlangASTNode{
    type: Type | null
    location: SourceLocation
    constructor(location: SourceLocation,public filename:string,public link:Link[],public children:Module[]) {
        this.location = location
        this.type = null
    }
}
export interface SAsmASTNode extends ASTNode{
    type:Type|null
    readonly location:SourceLocation
}
export class Operand implements SAsmASTNode{
    left_value:boolean=false
    constructor(public location:SourceLocation) {
    }
    type: Type | null=null
}
export class Command implements SAsmASTNode{
    constructor(public location:SourceLocation) {
    }
    type: Type | null=null
}
export class Define implements SAsmASTNode{
    constructor(public location:SourceLocation,public implement:string[],public generic:Map<string,Type>,public params:Map<string,Type>,public command:Zone[]) {
    }
    type: Type | null=null
}
export class Zone implements SAsmASTNode{
    constructor(public location:SourceLocation,public name:string,public command:Command[]) {
    }
    type: Type | null=null
}
export class SAsmFile implements SAsmASTNode{
    location: SourceLocation
    type: Type | null=null
    constructor(location:SourceLocation,public filename:string,public zones:Define[]) {
        this.location = location
    }
}
