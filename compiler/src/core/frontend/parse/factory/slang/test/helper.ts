import {MatchResult} from '../../../model'
import {SlangASTNode} from '../../../../ast/decl'
import {SFactory} from '../../../utils/factory'
import {ParseLogger} from '../../../utils/logger'
import {Token, TokenType} from '../../../../lex/tokenizer/model'
import {block_factory_register} from '../block'
import {expr_factory_register} from '../expr'
import {stmt_factory_register} from '../stmt'
import {type_factory_register} from '../../type'

export const TEST_FILE = 'test'
export function token(value: string, type: TokenType = TokenType.IDENTIFIER, line: number = 1): Token {
    return {type, value, location: {file: TEST_FILE, line: [line], text: value}}
}

//裸token匹配结果,模拟TokenGrammar的产物
export function tokNode(name: string, data: Token, alias: string = name): MatchResult {
    return {name, alias, data, token: new Map(), child: new Map()}
}

//复合节点,模拟SeqGrammar/OrGrammar/OptionalGrammar的产物:子项按其name与alias写入对应映射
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

//重复节点,模拟RepeatGrammar/WhileGrammar的产物:索引键+名称键+别名键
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

//给既有节点打别名,模拟AliasGrammar/CallGrammar的行为
export function aliasOf(item: MatchResult, alias: string): MatchResult {
    if (item == null) return item
    item.alias = alias
    return item
}

export function modifierMatch(values: string[]): MatchResult {
    return repeatOf('modifier', values.map(value => tokNode('modifier', token(value), 'modifier_data')))
}

export function noOperationNode(): MatchResult {
    return nodeOf('no_operation', [nodeOf('no_operator', [tokNode('operator', token('operator'))])])
}

export function fixNode(name: string, children: MatchResult[] = []): MatchResult {
    return nodeOf(name, children)
}

export function postfixNode(primary: MatchResult, fixes: MatchResult[] = [], noOperation: boolean = false): MatchResult {
    const items: MatchResult[] = []
    if (noOperation) items.push(noOperationNode())
    items.push(aliasOf(primary, 'primary'))
    items.push(repeatOf('fix_list', fixes))
    return nodeOf('postfix', items)
}

export function prefixNode(primary: MatchResult, fixes: MatchResult[] = [], noOperation: boolean = false): MatchResult {
    const items: MatchResult[] = []
    if (noOperation) items.push(noOperationNode())
    items.push(repeatOf('fix_list', fixes))
    items.push(aliasOf(primary, 'primary'))
    return nodeOf('prefix', items)
}

export function numberType(): MatchResult {
    return nodeOf('number_type', [])
}

export function customType(name: string): MatchResult {
    return nodeOf('custom_type', [
        repeatOf('custom_name', [tokNode('chain', token(name))]),
        nodeOf('generic', [])
    ])
}

export function ident(name: string): MatchResult {
    return nodeOf('identifier', [tokNode('name', token(name))])
}

export function bodyList(): MatchResult {
    return nodeOf('list', [])
}

export function makeFactory(): SFactory {
    const factory = new SFactory(new ParseLogger())
    block_factory_register(factory)
    expr_factory_register(factory)
    stmt_factory_register(factory)
    type_factory_register(factory)
    return factory
}

export function buildDirect(data: MatchResult) {
    const factory = makeFactory()
    factory.EntrySet((_data, _logger, build) => build(data) as SlangASTNode | null)
    return factory.Build(data)
}
