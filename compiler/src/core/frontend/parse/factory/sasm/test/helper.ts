import {MatchResult} from '../../../model'
import {SlangASTNode} from '../../../../ast/decl'
import {SFactory} from '../../../utils/factory'
import {ParseLogger} from '../../../utils/logger'
import {Token, TokenType} from '../../../../lex/tokenizer/model'
import {command_factory_register} from '../command'
import {operand_factory_register} from '../operand'
import {type_factory_register} from '../../type'
import {zone_factory_register} from '../zone'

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
            //与SeqGrammar对齐:带别名的token结果同时登记进child映射,供generate按键构建
            if (item.alias != '' && item.alias != item.name) child_map.set(item.alias, item)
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

export function numberType(): MatchResult {
    return nodeOf('number_type', [])
}

export function ident(name: string): MatchResult {
    return nodeOf('identifier', [tokNode('name', token(name))])
}

export function numOperand(): MatchResult {
    return aliasOf(tokNode('number', token('1', TokenType.NUMBER)), 'operand')
}

export function noOperationNode(): MatchResult {
    return nodeOf('no_operation', [nodeOf('no_operator', [tokNode('operator', token('operator'))])])
}

export function makeFactory(): SFactory {
    const factory = new SFactory(new ParseLogger())
    command_factory_register(factory)
    operand_factory_register(factory)
    type_factory_register(factory)
    zone_factory_register(factory)
    return factory
}

export function buildDirect(data: MatchResult) {
    const factory = makeFactory()
    factory.EntrySet((_data, _logger, build) => build(data) as SlangASTNode | null)
    return factory.Build(data)
}