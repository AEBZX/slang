import {describe, expect, test, vi} from 'vitest'
import {SlangFactory} from '../factory'
import {MatchResult} from '../../model'
import {Token} from '../../../lex/tokenizer/model'
import {IdentifierExpr} from '../../../ast/slang/expr'
import {token} from './helper'

function matchOf(name: string, index: (Token|MatchResult)[] = [], key: [string, MatchResult][] = []): MatchResult {
    return {name, index, key: new Map(key)}
}

function mockExit() {
    return vi.spyOn(process, 'exit').mockImplementation((code) => {
        throw new Error(`${code}`)
    })
}

describe('SlangFactory 构建', () => {
    test('未注册入口时build报错并返回null', () => {
        const exitMock = mockExit()
        const factory = new SlangFactory()
        expect(() => factory.Build(matchOf('file'))).toThrow('114514')
        expect(exitMock).toHaveBeenCalledWith(114514)
        exitMock.mockRestore()
    })

    test('未注册名字的match构建为null', () => {
        const factory = new SlangFactory()
        factory.EntrySet((data, _logger, build) => build(data))
        expect(factory.Build(matchOf('unknown'))).toBeNull()
    })

    test('空名match无法命中工厂', () => {
        const factory = new SlangFactory()
        factory.EntrySet((data, _logger, build) => build(data))
        expect(factory.Build(matchOf(''))).toBeNull()
    })

    test('按注册名递归构建子节点', () => {
        const factory = new SlangFactory()
        factory.Register('identifier', (data, _logger, _build) =>
            new IdentifierExpr({file: 'test', line: [1], text: 'x'}, (data.index[0] as Token).value))
        const child = matchOf('identifier', [token('x')])
        const entry = matchOf('root', [], [['child', child]])
        factory.EntrySet((data, _logger, build) => build(data.key.get('child')!))
        const result = factory.Build(entry)
        expect(result).toBeInstanceOf(IdentifierExpr)
        expect((result as IdentifierExpr).name).toBe('x')
    })
})
