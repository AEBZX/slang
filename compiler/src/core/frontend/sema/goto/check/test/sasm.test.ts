import {describe, expect, test} from 'vitest'
import {SAsmCheck} from '../sasm'
import {RecordingLogger, makeSema} from '../../../utils/test/helper'
import {jmpOf, jzOf, zoneOf} from '../../test/helper'

describe('SAsmCheck 跳转目标检查', () => {
    test('jmp与jz的目标均存在时不记录error', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        sema.label.insert('entry', true)
        sema.label.insert('exit', true)
        SAsmCheck([zoneOf('zone', [jmpOf('entry'), jzOf('flag', 'entry', 'exit')])], sema)
        expect(logger.errors()).toHaveLength(0)
    })

    test('JmpCommand目标不存在时记录error', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        SAsmCheck([zoneOf('zone', [jmpOf('missing')])], sema)
        expect(logger.errors()).toHaveLength(1)
        expect(logger.errors()[0].message).toBe('missing不存在')
    })

    test('JzCommand真假分支目标不存在时分别记录error', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        SAsmCheck([zoneOf('zone', [jzOf('flag', 'true_missing', 'false_missing')])], sema)
        expect(logger.errors().map(item=>item.message)).toEqual([
            'true_missing不存在', 'false_missing不存在'
        ])
        const single_logger = new RecordingLogger()
        const single_sema = makeSema(single_logger)
        single_sema.label.insert('true_target', true)
        SAsmCheck([zoneOf('zone', [jzOf('flag', 'true_target', 'false_missing')])], single_sema)
        expect(single_logger.errors().map(item=>item.message)).toEqual(['false_missing不存在'])
    })
})
