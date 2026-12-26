import {MatchResult} from '../../../model'
import {SlangFactory} from '../../../utils/factory'
import {Token, TokenType} from '../../../../lex/tokenizer/model'
import {BlockFactory} from '../block'
import {ExprFactory} from '../expr'
import {StmtFactory} from '../stmt'
import {TypeFactory} from '../../type'

export const TEST_FILE = 'test'
export function token(value: string, type: TokenType = TokenType.IDENTIFIER, line: number = 1): Token {
    return {type, value, location: {file: TEST_FILE, line: [line], text: value}}
}
export function matchOf(name: string, index: (Token|MatchResult)[] = [], key: [string, MatchResult][] = []): MatchResult {
    return {name, index, key: new Map(key)}
}
export function modifierItem(value: string): MatchResult {
    return matchOf('modifier_data', [token(value)])
}
export function modifierMatch(values: string[]): MatchResult {
    return matchOf('modifier', values.map(modifierItem))
}
export function repeatOf(name: string, items: MatchResult[]): MatchResult {
    return matchOf(name, items)
}
export function optionalOf(name: string, items: (Token|MatchResult)[]): MatchResult {
    return matchOf(name, items)
}
export function makeFactory(): SlangFactory {
    const factory = new SlangFactory()
    BlockFactory(factory)
    ExprFactory(factory)
    StmtFactory(factory)
    TypeFactory(factory)
    return factory
}
export function buildDirect(data: MatchResult) {
    const factory = makeFactory()
    factory.EntrySet((_data, _logger, build) => build(data))
    return factory.Build(data)
}
