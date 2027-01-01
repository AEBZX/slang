import {describe, expect, test} from 'vitest'
import {SlangCheck} from '../slang'
import {RecordingLogger, makeSema} from '../../../utils/test/helper'
import {awaitOf, forOf, gotoOf, ifOf, listOf, lockOf, switchOf, tryOf, whileOf} from '../../test/helper'

describe('SlangCheck 跳转目标检查', () => {
    test('标签存在时goto不记录error', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        sema.label.insert('target', true)
        SlangCheck(gotoOf('target'), sema)
        expect(logger.errors()).toHaveLength(0)
    })

    test('标签不存在时记录error', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        SlangCheck(gotoOf('missing'), sema)
        expect(logger.errors()).toHaveLength(1)
        expect(logger.errors()[0].message).toBe('missing不存在')
    })

    test('if/while/for/switch/try/lock/await内的goto均被检查', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        SlangCheck(listOf(
            ifOf(gotoOf('if_then'), gotoOf('if_else')),
            whileOf(gotoOf('while_body')),
            forOf(gotoOf('for_step'), gotoOf('for_body')),
            switchOf(gotoOf('switch_case'), gotoOf('switch_default')),
            tryOf(gotoOf('try_body'), gotoOf('catch_body'), gotoOf('finally_body')),
            lockOf(gotoOf('lock_body')),
            awaitOf(gotoOf('await_body'))
        ), sema)
        expect(logger.errors().map(item=>item.message)).toEqual([
            'if_then不存在', 'if_else不存在', 'while_body不存在',
            'for_step不存在', 'for_body不存在', 'switch_case不存在',
            'switch_default不存在', 'try_body不存在', 'catch_body不存在',
            'finally_body不存在', 'lock_body不存在', 'await_body不存在'
        ])
    })
})
