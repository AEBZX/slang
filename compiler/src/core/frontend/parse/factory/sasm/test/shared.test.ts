import {describe, expect, test} from 'vitest'
import {IdentifierOperand} from '../../../../ast/sasm/operand'
import {location} from '../../../utils/location'
import {token_get} from '../../util'
import {DoParamData} from '../shared'
import {aliasOf, ident, nodeOf, repeatOf} from './helper'

describe('sasm factory shared 提取函数', () => {
    test('DoParamData剥离param层并直接构建实参项', () => {
        const data = nodeOf('call', [
            nodeOf('param', [repeatOf('param_list', [aliasOf(ident('x'), 'param_item')])])
        ])
        const result = DoParamData(data, (item) =>
            item == null ? null : new IdentifierOperand(location(item), token_get(item, 'name') ?? ''))
        expect(result).toHaveLength(1)
        expect(result[0]).toBeInstanceOf(IdentifierOperand)
        expect(result[0].data).toBe('x')
    })

    test('DoParamData缺少param时返回空数组', () => {
        expect(DoParamData(nodeOf('call', []), () => null)).toEqual([])
        expect(DoParamData(null, () => null)).toEqual([])
    })
})
