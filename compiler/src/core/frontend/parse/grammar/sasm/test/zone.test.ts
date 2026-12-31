import {describe, expect, test} from 'vitest'
import {CallGrammar} from '../../../utils/grammar'
import {SAsmFileGrammar, zone_rule_register} from '../zone'
import {operand_rule_register} from '../operand'
import {command_rule_register} from '../command'
import {type_rule_register} from '../../type'
import {createStream, token} from './helper'

function sasmFileGrammar() {
    const std = new CallGrammar('file', 'file')
    zone_rule_register(std)
    operand_rule_register(std)
    command_rule_register(std)
    type_rule_register(std)
    return std
}

describe('sasm 文件与zone语法', () => {
    test('file匹配define与zone并捕获命令', () => {
        const previous = CallGrammar.std
        const std = sasmFileGrammar()
        CallGrammar.std = std
        try {
            const {stream} = createStream([
                token('a'), token('.'), token('b'), token('('), token(')'), token('{'),
                token('z'), token(':'), token('unlock'),
                token('}')
            ])
            const result = SAsmFileGrammar.match(stream)
            expect(result).toMatchObject({name: 'file'})
            expect(stream.index).toBe(10)
            const defines = result?.child.get('defines')
            expect(defines?.child.get('0')?.name).toBe('define')
            const zones = defines?.child.get('0')?.child.get('zones')
            const zone = zones?.child.get('0')
            expect(zone?.name).toBe('zone')
            expect(zone?.token.get('name')?.value).toBe('z')
            expect(zone?.child.get('body')?.child.get('0')?.name).toBe('unlock')
        } finally {
            CallGrammar.std = previous
        }
    })
})
