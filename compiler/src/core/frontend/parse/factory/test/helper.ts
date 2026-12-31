import {MatchResult} from '../../model'
import {Token, TokenType} from '../../../lex/tokenizer/model'
import {ASTNode, Type} from '../../../ast/decl'
import {NumberType} from '../../../ast/type'

export const TEST_FILE = 'test'
export function token(value: string, type: TokenType = TokenType.IDENTIFIER, line: number = 1): Token {
    return {type, value, location: {file: TEST_FILE, line: [line], text: value}}
}

export function tokNode(name: string, data: Token, alias: string = name): MatchResult {
    return {name, alias, data, token: new Map(), child: new Map()}
}

export function nodeOf(name: string, items: MatchResult[], alias: string = name): MatchResult {
    const token_map = new Map<string, Token>()
    const child_map = new Map<string, MatchResult>()
    for (const item of items) {
        if (item == null) continue
        if (item.data != null) {
            token_map.set(item.name, item.data)
            if (item.alias != '') token_map.set(item.alias, item.data)
        } else {
            child_map.set(item.name, item)
            if (item.alias != '') child_map.set(item.alias, item)
        }
    }
    return {name, alias, data: null, token: token_map, child: child_map}
}

export function repeatOf(name: string, items: MatchResult[], alias: string = name): MatchResult {
    const child_map = new Map<string, MatchResult>()
    items.forEach((item, index) => {
        if (item == null) return
        child_map.set('' + index, item)
        child_map.set(item.name, item)
        if (item.alias != '') child_map.set(item.alias, item)
    })
    return {name, alias, data: null, token: new Map(), child: child_map}
}

export function numberType(): MatchResult {
    return nodeOf('number_type', [])
}

export function aliasOf(item: MatchResult, alias: string): MatchResult {
    if (item == null) return item
    item.alias = alias
    return item
}

export function buildNumber(data: MatchResult): ASTNode | null {
    return data?.name == 'number_type' ? new NumberType({file: TEST_FILE, line: [1], text: 'number'}) : null
}

export function keyOf(map: Map<string, Type>, name: string): Type | undefined {
    return map.get(name)
}
