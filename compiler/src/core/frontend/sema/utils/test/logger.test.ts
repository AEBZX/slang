import {describe, expect, test, vi} from 'vitest'
import {LEVELS, SourceLocationToString} from '../../../../infrastructure/logger'
import {SemaLogger} from '../logger'
import {TEST_LOCATION} from './helper'

describe('SemaLogger 日志', () => {
    test('error记录错误并在flush时以114514退出', () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
        const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
            throw new Error('exit:114514')
        })
        const logger = new SemaLogger()
        logger.error('boom')
        expect(log).toHaveBeenCalledWith(`${LEVELS.ERROR}boom`)
        expect(() => logger.flush()).toThrow('exit:114514')
        expect(exit).toHaveBeenCalledWith(114514)
        vi.restoreAllMocks()
    })

    test('非error日志不会触发flush退出', () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
        const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
            throw new Error('exit:114514')
        })
        const logger = new SemaLogger()
        logger.warn('w')
        logger.info('i')
        logger.log('l')
        expect(log).toHaveBeenNthCalledWith(1, `${LEVELS.WARN}w`)
        expect(log).toHaveBeenNthCalledWith(2, `${LEVELS.INFO}i`)
        expect(log).toHaveBeenNthCalledWith(3, `${LEVELS.LOG}l`)
        logger.flush()
        expect(exit).not.toHaveBeenCalled()
        vi.restoreAllMocks()
    })

    test('auto按级别输出并附带源码位置', () => {
        const log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
        const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
            throw new Error('exit:114514')
        })
        const logger = new SemaLogger()
        const location_text = '在' + SourceLocationToString(TEST_LOCATION)
        logger.auto({level: 'warn', message: 'w', location: TEST_LOCATION})
        logger.auto({level: 'info', message: 'i', location: TEST_LOCATION})
        logger.auto({level: 'log', message: 'l', location: TEST_LOCATION})
        logger.auto({level: 'error', message: 'e', location: TEST_LOCATION})
        expect(log).toHaveBeenNthCalledWith(1, `${LEVELS.WARN}w${location_text}`)
        expect(log).toHaveBeenNthCalledWith(2, `${LEVELS.INFO}i${location_text}`)
        expect(log).toHaveBeenNthCalledWith(3, `${LEVELS.LOG}l${location_text}`)
        expect(log).toHaveBeenNthCalledWith(4, `${LEVELS.ERROR}e${location_text}`)
        expect(() => logger.flush()).toThrow('exit:114514')
        expect(exit).toHaveBeenCalledWith(114514)
        vi.restoreAllMocks()
    })
})
