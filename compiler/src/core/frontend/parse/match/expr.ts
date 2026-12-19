import {OptionalGrammar, OrGrammar, RepeatGrammar, SeqGrammar} from '../utils/grammar'
import {Token, TokenType} from '../../lex/tokenizer/model'
import {BuildResult, MatchResult, ParseStream} from '../model'
import {
    ArrayExpr,
    BoolLiteralExpr,
    IdentifierExpr,
    NullLiteralExpr,
    NumberLiteralExpr,
    StringLiteralExpr
} from '../../ast/expr'
import {Expr} from '../../ast/decl'
class NumberLiteralMatch extends SeqGrammar{
    constructor() {
        super(TokenType.NUMBER)
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)return {success:false,error:result.error}
        const token=result.data[0] as Token
        return {success:true,data:new NumberLiteralExpr(token.location,token.value)}
    }
}
class StringLiteralMatch extends SeqGrammar{
    constructor() {
        super(TokenType.STRING)
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)return {success:false,error:result.error}
        const token=result.data[0] as Token
        return {success:true,data:new StringLiteralExpr(token.location,token.value)}
    }
}
class BooleanLiteralMatch extends OrGrammar{
    constructor() {
        super('true','false')
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)return {success:false,error:result.error}
        const token=result.data[0] as Token
        return {success:true,data:new BoolLiteralExpr(token.location,token.value)}
    }
}
class NullLiteralMatch extends SeqGrammar{
    constructor() {
        super('null')
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)return {success:false,error:result.error}
        const token=result.data[0] as Token
        return {success:true,data:new NullLiteralExpr(token.location)}
    }
}
//( expr )
class ParenthesizedExprMatch extends SeqGrammar{
    constructor() {
        super('(',new ExprMatch(),')')
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)return {success:false,error:result.error}
        const expr=result.data[1] as Expr
        return {success:true,data:expr}
    }
}
class IdentifierExprMatch extends SeqGrammar{
    constructor() {
        super(TokenType.IDENTIFIER)
    }
    build(result:MatchResult,tool:ParseStream): BuildResult {
        if(!result.success)return {success:false,error:result.error}
        const token=result.data[0] as Token
        return {success:true,data:new IdentifierExpr(token.location,token.value)}
    }
}
class ArrayExprMatch extends SeqGrammar{
    constructor() {
        super('[',new OptionalGrammar(new SeqGrammar(
            new ExprMatch(),new RepeatGrammar(new SeqGrammar(',',new ExprMatch()))
        )),']')
    }
}
export class ExprMatch extends OrGrammar{}