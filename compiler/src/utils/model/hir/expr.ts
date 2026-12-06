import {HIRTree} from '../../data'
import {HCommand} from './command'

export class HExpr extends HIRTree{}
export class HPrimaryExpr extends HExpr{}
export class HLiteral extends HPrimaryExpr{}
export class HNumberLiteral extends HLiteral{
    constructor(public value:number) {
        super()
    }
}
export class HNullLiteral extends HLiteral{}
export class HIdentifierExpr extends HPrimaryExpr{
    constructor(public name:number,public offset:boolean,public catch_:boolean,public alloc_offset:number,public type:any=null) {
        super()
    }
}
export class HArrayExpr extends HPrimaryExpr{
    constructor(public elements:HExpr[]) {
        super()
    }
}
export class HLambdaExpr extends HPrimaryExpr{
    constructor(public params:number[],public commands:HCommand,public offset:number,public offset_max:number,public catch_list:number[]) {
        super()
    }
}
export class HFixExpr extends HExpr{}
export class HIndexExpr extends HFixExpr{
    constructor(public target:HExpr,public index:HExpr) {
        super()
    }
}
export class HPostIncrementExpr extends HFixExpr{
    constructor(public target:HExpr) {
        super()
    }
}
export class HPostDecrementExpr extends HFixExpr{
    constructor(public target:HExpr) {
        super()
    }
}
export class HPreIncrementExpr extends HFixExpr{
    constructor(public target:HExpr) {
        super()
    }
}
export class HPreDecrementExpr extends HFixExpr{
    constructor(public target:HExpr) {
        super()
    }
}
export class HArgumentsExpr extends HFixExpr{
    constructor(public target:HExpr,public args:HExpr[],public void_ret:boolean=false,public refs:boolean[]=[]) {
        super()
    }
}
export class HNotExpr extends HFixExpr{
    constructor(public target:HExpr) {
        super()
    }
}
export class HBitNotExpr extends HFixExpr{
    constructor(public target:HExpr) {
        super()
    }
}
export class HReferenceExpr extends HFixExpr{
    constructor(public target:HExpr) {
        super()
    }
}
export class HAddressExpr extends HFixExpr{
    constructor(public target:HExpr) {
        super()
    }
}
export class HBinaryExpr extends HExpr{
    constructor(public left:HExpr,public op:string,public right:HExpr) {
        super()
    }
}
export class HTernaryExpr extends HExpr{
    constructor(public condition:HExpr,public trueExpr:HExpr,public falseExpr:HExpr) {
        super()
    }
}