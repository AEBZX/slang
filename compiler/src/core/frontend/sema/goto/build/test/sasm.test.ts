import {describe, expect, test} from 'vitest'
import {SAsmBuild} from '../sasm'
import {makeSema} from '../../../utils/test/helper'
import {zoneOf} from '../../test/helper'

describe('SAsmBuild sasm标签登记', () => {
    test('每个zone名称按标签登记', () => {
        const sema = makeSema()
        SAsmBuild([zoneOf('entry'), zoneOf('exit')], sema)
        expect(sema.label.lookup('entry')).toBe(true)
        expect(sema.label.lookup('exit')).toBe(true)
        expect(sema.label.lookup('missing')).toBeNull()
    })

    test('空zone列表不登记任何标签', () => {
        const sema = makeSema()
        SAsmBuild([], sema)
        expect(sema.label.lookup('entry')).toBeNull()
    })
})
