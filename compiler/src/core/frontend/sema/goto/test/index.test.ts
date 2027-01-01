import {describe, expect, test} from 'vitest'
import {GotoCheckSemaFactory} from '../index'
import {RecordingLogger, makeSema} from '../../utils/test/helper'
import {gotoOf, jmpOf, labelOf, listOf, zoneOf} from './helper'

describe('GotoCheckSemaFactory 跳转检查挂载', () => {
    test('挂载goto_check并返回同一实例', () => {
        const sema = makeSema()
        expect(GotoCheckSemaFactory(sema)).toBe(sema)
        expect(()=>sema.goto_check(listOf(), sema)).not.toThrow()
    })

    test('Stmt输入执行slang标签构建与goto检查', () => {
        const logger = new RecordingLogger()
        const sema = GotoCheckSemaFactory(makeSema(logger))
        sema.goto_check(listOf(labelOf('loop'), gotoOf('loop')), sema)
        expect(sema.label.lookup('loop')).toBe(true)
        expect(logger.errors()).toHaveLength(0)
    })

    test('Zone数组输入执行sasm标签构建与跳转检查', () => {
        const logger = new RecordingLogger()
        const sema = GotoCheckSemaFactory(makeSema(logger))
        sema.goto_check([zoneOf('entry', [jmpOf('exit')]), zoneOf('exit')], sema)
        expect(sema.label.lookup('exit')).toBe(true)
        expect(logger.errors()).toHaveLength(0)
    })
})
