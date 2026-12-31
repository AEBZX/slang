import {describe, expect, test, vi} from 'vitest'
import {SFactory} from '../factory'
import {ParseLogger} from '../logger'
import {SlangASTNode} from '../../../ast/decl'
import {MatchResult} from '../../model'
import {IdentifierExpr} from '../../../ast/slang/expr'
import {token} from './helper'

function matchOf(name: string, child: MatchResult | null = null): NonNullable<MatchResult> {
    const map = new Map<string, MatchResult>()
    if (child != null) map.set('child', child)
    return {name, alias: name, data: null, token: new Map(), child: map}
}

function mockExit() {
    return vi.spyOn(process, 'exit').mockImplementation((code) => {
        throw new Error(`${code}`)
    })
}

describe('SFactory 构建', () => {
    test('未注册入口时build报错并返回null', () => {
        const exitMock = mockExit()
        const factory = new SFactory(new ParseLogger())
        expect(() => factory.Build(matchOf('file'))).toThrow('114514')
        expect(exitMock).toHaveBeenCalledWith(114514)
        exitMock.mockRestore()
    })

    test('未注册名字的match构建为null', () => {
        const factory = new SFactory(new ParseLogger())
        factory.EntrySet((data, _logger, build) => build(data) as SlangASTNode | null)
        expect(factory.Build(matchOf('unknown'))).toBeNull()
    })

    test('空名match无法命中工厂', () => {
        const factory = new SFactory(new ParseLogger())
        factory.EntrySet((data, _logger, build) => build(data) as SlangASTNode | null)
        expect(factory.Build(matchOf(''))).toBeNull()
    })

    test('按注册名递归构建子节点', () => {
        const factory = new SFactory(new ParseLogger())
        factory.Register('identifier', (data, _logger, _build) =>
            new IdentifierExpr({file: 'test', line: [1], text: 'x'}, data?.token.get('name')?.value ?? ''))
        const child = matchOf('identifier')
        child.token.set('name', token('x'))
        const entry = matchOf('root', child)
        factory.EntrySet((data, _logger, build) => build(data?.child.get('child') ?? null) as SlangASTNode | null)
        const result = factory.Build(entry)
        expect(result).toBeInstanceOf(IdentifierExpr)
        expect((result as IdentifierExpr).name).toBe('x')
    })
})
