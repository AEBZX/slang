import {describe, expect, test} from 'vitest'
import {Define, SAsmFile, Zone} from '../../../../ast/decl'
import {UnlockCommand} from '../../../../ast/sasm/command'
import {buildDirect, makeFactory, nodeOf, repeatOf, tokNode, token} from './helper'

function zoneNode(name: string, body: ReturnType<typeof repeatOf>) {
    return nodeOf('zone', [tokNode('name', token(name)), body])
}

describe('sasm zone 工厂', () => {
    test('zone工厂捕获名字与body命令', () => {
        const body = repeatOf('body', [nodeOf('unlock', [])])
        const result = buildDirect(zoneNode('z', body)) as Zone
        expect(result).toBeInstanceOf(Zone)
        expect(result.name).toBe('z')
        expect(result.command).toHaveLength(1)
        expect(result.command[0]).toBeInstanceOf(UnlockCommand)
    })

    test('define工厂按chain token收集implement名字与zones', () => {
        const data = nodeOf('define', [
            repeatOf('name', [tokNode('chain', token('a')), tokNode('chain', token('b'))]),
            repeatOf('zones', [zoneNode('z', repeatOf('body', [nodeOf('unlock', [])]))])
        ])
        const result = buildDirect(data) as Define
        expect(result).toBeInstanceOf(Define)
        expect(result.implement).toMatchObject(['a', 'b'])
        expect(result.command).toHaveLength(1)
        expect(result.command[0]).toBeInstanceOf(Zone)
        expect(result.command[0].name).toBe('z')
    })

    test('file入口从defines键收集define并构建SAsmFile', () => {
        const define = nodeOf('define', [
            repeatOf('name', [tokNode('chain', token('f'))]),
            repeatOf('zones', [zoneNode('z', repeatOf('body', []))])
        ])
        const data = nodeOf('file', [repeatOf('defines', [define])])
        const result = makeFactory().Build(data) as SAsmFile
        expect(result).toBeInstanceOf(SAsmFile)
        expect(result.zones).toHaveLength(1)
        expect(result.zones[0]).toBeInstanceOf(Define)
        expect(result.zones[0].implement).toMatchObject(['f'])
    })
})
