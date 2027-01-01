import {describe, expect, test} from 'vitest'
import {SlangBuild} from '../slang'
import {RecordingLogger, makeSema} from '../../../utils/test/helper'
import {awaitOf, forOf, ifOf, labelOf, listOf, lockOf, switchOf, tryOf, whileOf} from '../../test/helper'

describe('SlangBuild 标签登记', () => {
    test('语句列表中的标签登记到label作用域', () => {
        const sema = makeSema()
        SlangBuild(listOf(labelOf('first'), labelOf('second')), sema)
        expect(sema.label.lookup('first')).toBe(true)
        expect(sema.label.lookup('second')).toBe(true)
        expect(sema.label.lookup('missing')).toBeNull()
    })

    test('同名标签重复登记记录error', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        SlangBuild(listOf(labelOf('dup'), labelOf('dup')), sema)
        expect(logger.errors()).toHaveLength(1)
        expect(logger.errors()[0].message).toBe('dup已经存在了')
        expect(sema.label.lookup('dup')).toBe(true)
    })

    test('if/while/for/switch/try/lock/await内的标签均被登记', () => {
        const sema = makeSema()
        SlangBuild(listOf(
            ifOf(labelOf('if_then'), labelOf('if_else')),
            whileOf(labelOf('while_body')),
            forOf(labelOf('for_step'), labelOf('for_body')),
            switchOf(labelOf('switch_case'), labelOf('switch_default')),
            tryOf(labelOf('try_body'), labelOf('catch_body'), labelOf('finally_body')),
            lockOf(labelOf('lock_body')),
            awaitOf(labelOf('await_body'))
        ), sema)
        const labels = [
            'if_then', 'if_else', 'while_body', 'for_step', 'for_body',
            'switch_case', 'switch_default', 'try_body', 'catch_body',
            'finally_body', 'lock_body', 'await_body'
        ]
        for (const label of labels)
            expect(sema.label.lookup(label)).toBe(true)
    })
})
