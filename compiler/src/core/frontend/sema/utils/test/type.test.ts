import {describe, expect, test} from 'vitest'
import {Type} from '../../../ast/decl'
import {
    AnyType,
    ArrayType,
    AutoType,
    BooleanType,
    ClassType,
    EnumType,
    LambdaType,
    NumberType,
    PointerType,
    RefType,
    VoidType
} from '../../../ast/type'
import {Cast, Enum, Function, Operation, Using, Variable} from '../../../ast/slang/block'
import {
    TEST_LOCATION,
    RecordingLogger,
    customType,
    emptyBody,
    genericArgs,
    makeClass,
    makeModifier,
    makeSema,
    nullExpr
} from './helper'

describe('real_type 类型解析', () => {
    test('基础类型原样返回', () => {
        const sema = makeSema()
        const types: Type[] = [
            new NumberType(TEST_LOCATION),
            new BooleanType(TEST_LOCATION),
            new VoidType(TEST_LOCATION),
            new AutoType(TEST_LOCATION),
            new AnyType(TEST_LOCATION)
        ]
        for (const type of types)
            expect(sema.real_type(type, sema)).toBe(type)
    })

    test('数组、指针、引用递归解析并保留引用real标记', () => {
        const sema = makeSema()
        const origin = new RefType(TEST_LOCATION, new PointerType(TEST_LOCATION, new ArrayType(TEST_LOCATION, new NumberType(TEST_LOCATION))), true)
        const result = sema.real_type(origin, sema) as RefType
        expect(result).toBeInstanceOf(RefType)
        expect(result.real).toBe(true)
        expect(result.element).toBeInstanceOf(PointerType)
        expect((result.element as PointerType).element).toBeInstanceOf(ArrayType)
        expect(((result.element as PointerType).element as ArrayType).element).toBeInstanceOf(NumberType)
    })

    test('泛型环境中的类型参数被替换为真实类型', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        const env = new Map<string, Type>([['T', new NumberType(TEST_LOCATION)]])
        const result = sema.real_type(customType('T'), sema, env)
        expect(result).toBeInstanceOf(NumberType)
        expect(logger.errors()).toHaveLength(0)
    })

    test('作用域中登记的类型节点作为泛型原样返回', () => {
        const sema = makeSema()
        const node = new AnyType(TEST_LOCATION)
        sema.symbol.insert('T', node)
        expect(sema.real_type(customType('T'), sema)).toBe(node)
    })

    test('类型别名解析到目标类型', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        sema.symbol.insert('MyInt', new Using(TEST_LOCATION, 'MyInt', makeModifier(), new NumberType(TEST_LOCATION), new Map()))
        const result = sema.real_type(customType('MyInt'), sema)
        expect(result).toBeInstanceOf(NumberType)
        expect(logger.errors()).toHaveLength(0)
    })

    test('泛型类型别名按实参顺序替换参数', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        sema.symbol.insert('Vec', new Using(
            TEST_LOCATION,
            'Vec',
            makeModifier(),
            new ArrayType(TEST_LOCATION, customType('T')),
            new Map<string, Type>([['T', new AnyType(TEST_LOCATION)]])
        ))
        const result = sema.real_type(customType('Vec', genericArgs(new NumberType(TEST_LOCATION))), sema)
        expect(result).toBeInstanceOf(ArrayType)
        expect((result as ArrayType).element).toBeInstanceOf(NumberType)
        expect(logger.errors()).toHaveLength(0)
    })

    test('枚举解析为EnumType且带泛型实参时报错', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        sema.symbol.insert('Color', new Enum(TEST_LOCATION, 'Color', makeModifier(), ['RED']))
        const result = sema.real_type(customType('Color'), sema)
        expect(result).toBeInstanceOf(EnumType)
        expect((result as EnumType).name).toBe('Color')
        expect(logger.errors()).toHaveLength(0)
        const invalid = sema.real_type(customType('Color', genericArgs(new NumberType(TEST_LOCATION))), sema)
        expect(invalid).toBeInstanceOf(EnumType)
        expect(logger.errors()).toHaveLength(1)
        expect(logger.errors()[0].message).toContain('枚举Color不能写泛型')
    })

    test('类成员类型按约束或显式泛型实参解析', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        const t = customType('T')
        sema.symbol.insert('Box', makeClass('Box', new Map<string, Type>([['T', new NumberType(TEST_LOCATION)]]), [
            new Variable(TEST_LOCATION, 'value', makeModifier(), t, nullExpr()),
            new Function(TEST_LOCATION, 'get', makeModifier(), new Map(), new Map<string, Type>([['x', t]]), t, emptyBody()),
            new Operation(TEST_LOCATION, 'plus', makeModifier(), '+', new Map<string, Type>([['a', t]]), t, emptyBody()),
            new Cast(TEST_LOCATION, 'toInt', makeModifier(), new Map<string, Type>([['a', t]]), t, emptyBody())
        ]))
        const byConstraint = sema.real_type(customType('Box'), sema) as ClassType
        expect(byConstraint).toBeInstanceOf(ClassType)
        expect(byConstraint.fields).toHaveLength(4)
        expect((byConstraint.fields[0] as Variable).type).toBeInstanceOf(NumberType)
        expect((byConstraint.fields[1] as Function).param.get('x')).toBeInstanceOf(NumberType)
        expect((byConstraint.fields[1] as Function).ret).toBeInstanceOf(NumberType)
        expect((byConstraint.fields[2] as Operation).ret).toBeInstanceOf(NumberType)
        expect((byConstraint.fields[3] as Cast).cast).toBeInstanceOf(NumberType)
        const byArgument = sema.real_type(customType('Box', genericArgs(new BooleanType(TEST_LOCATION))), sema) as ClassType
        expect((byArgument.fields[0] as Variable).type).toBeInstanceOf(BooleanType)
        expect((byArgument.fields[1] as Function).param.get('x')).toBeInstanceOf(BooleanType)
        expect((byArgument.fields[1] as Function).ret).toBeInstanceOf(BooleanType)
        expect((byArgument.fields[2] as Operation).param.get('a')).toBeInstanceOf(BooleanType)
        expect((byArgument.fields[3] as Cast).cast).toBeInstanceOf(BooleanType)
        expect(logger.errors()).toHaveLength(0)
    })

    test('方法自身泛型约束参与参数与返回类型解析', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        const u = customType('U')
        sema.symbol.insert('Holder', makeClass('Holder', new Map(), [
            new Function(
                TEST_LOCATION,
                'f',
                makeModifier(),
                new Map<string, Type>([['U', new NumberType(TEST_LOCATION)]]),
                new Map<string, Type>([['x', u]]),
                u,
                emptyBody()
            )
        ]))
        const result = sema.real_type(customType('Holder'), sema) as ClassType
        const fn = result.fields[0] as Function
        expect(fn.generic.get('U')).toBeInstanceOf(NumberType)
        expect(fn.param.get('x')).toBeInstanceOf(NumberType)
        expect(fn.ret).toBeInstanceOf(NumberType)
        expect(logger.errors()).toHaveLength(0)
    })

    test('lambda自身泛型约束参与参数与返回类型解析', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        const lambda = new LambdaType(
            TEST_LOCATION,
            new Map<string, Type>([['T', new AnyType(TEST_LOCATION)]]),
            new Map<string, Type>([['x', customType('T')]]),
            customType('T')
        )
        const result = sema.real_type(lambda, sema) as LambdaType
        expect(result).toBeInstanceOf(LambdaType)
        expect(result.generic.get('T')).toBeInstanceOf(AnyType)
        expect(result.params.get('x')).toBeInstanceOf(AnyType)
        expect(result.ret).toBeInstanceOf(AnyType)
        expect(logger.errors()).toHaveLength(0)
    })

    test('查找不到声明时记录error并返回AnyType', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        const result = sema.real_type(customType('Missing'), sema)
        expect(result).toBeInstanceOf(AnyType)
        expect(logger.errors()).toHaveLength(1)
        expect(logger.errors()[0].message).toBe('无法名称为Missing的泛型/类/接口/枚举/类型别名,编译器无法占卜真实类型')
    })
})

describe('type_is 与 type_sub 类型关系', () => {
    test('基础类型、AnyType与FixType的比较', () => {
        const sema = makeSema()
        expect(sema.type_is(new NumberType(TEST_LOCATION), new NumberType(TEST_LOCATION), sema)).toBe(true)
        expect(sema.type_is(new NumberType(TEST_LOCATION), new BooleanType(TEST_LOCATION), sema)).toBe(false)
        expect(sema.type_is(new VoidType(TEST_LOCATION), new VoidType(TEST_LOCATION), sema)).toBe(true)
        expect(sema.type_is(new AnyType(TEST_LOCATION), new NumberType(TEST_LOCATION), sema)).toBe(true)
        expect(sema.type_is(new ArrayType(TEST_LOCATION, new NumberType(TEST_LOCATION)), new ArrayType(TEST_LOCATION, new NumberType(TEST_LOCATION)), sema)).toBe(true)
        expect(sema.type_is(new ArrayType(TEST_LOCATION, new NumberType(TEST_LOCATION)), new PointerType(TEST_LOCATION, new NumberType(TEST_LOCATION)), sema)).toBe(false)
        expect(sema.type_is(new RefType(TEST_LOCATION, new NumberType(TEST_LOCATION)), new NumberType(TEST_LOCATION), sema)).toBe(true)
    })

    test('lambda类型按泛型、参数与返回类型比较', () => {
        const sema = makeSema()
        const make = (ret: Type) => new LambdaType(
            TEST_LOCATION,
            new Map<string, Type>([['T', new AnyType(TEST_LOCATION)]]),
            new Map<string, Type>([['a', new NumberType(TEST_LOCATION)]]),
            ret
        )
        expect(sema.type_is(make(new NumberType(TEST_LOCATION)), make(new NumberType(TEST_LOCATION)), sema)).toBe(true)
        expect(sema.type_is(make(new NumberType(TEST_LOCATION)), make(new BooleanType(TEST_LOCATION)), sema)).toBe(false)
    })

    test('类类型按同类型与实现关系判断等价与子类型', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        sema.symbol.insert('Animal', makeClass('Animal'))
        sema.symbol.insert('Dog', makeClass('Dog'))
        sema.symbol.insert('Cat', makeClass('Cat'))
        sema.implement.insert('Dog', ['Animal'])
        const dog = customType('Dog')
        const animal = customType('Animal')
        const cat = customType('Cat')
        expect(sema.type_sub(dog, animal, sema)).toBe(true)
        expect(sema.type_sub(animal, dog, sema)).toBe(false)
        expect(sema.type_sub(dog, dog, sema)).toBe(true)
        expect(sema.type_is(dog, animal, sema)).toBe(true)
        expect(sema.type_is(animal, dog, sema)).toBe(true)
        expect(sema.type_is(dog, cat, sema)).toBe(false)
        expect(logger.errors()).toHaveLength(0)
    })

    test('同类名泛型实参不同时type_is为false', () => {
        const logger = new RecordingLogger()
        const sema = makeSema(logger)
        sema.symbol.insert('Box', makeClass('Box', new Map<string, Type>([['T', new AnyType(TEST_LOCATION)]])))
        const number_box = customType('Box', genericArgs(new NumberType(TEST_LOCATION)))
        const boolean_box = customType('Box', genericArgs(new BooleanType(TEST_LOCATION)))
        expect(sema.type_is(number_box, customType('Box', genericArgs(new NumberType(TEST_LOCATION))), sema)).toBe(true)
        expect(sema.type_is(number_box, boolean_box, sema)).toBe(false)
        expect(logger.errors()).toHaveLength(0)
    })

    test('枚举类型按名称比较', () => {
        const sema = makeSema()
        sema.symbol.insert('Color', new Enum(TEST_LOCATION, 'Color', makeModifier(), ['RED']))
        sema.symbol.insert('Size', new Enum(TEST_LOCATION, 'Size', makeModifier(), ['BIG']))
        expect(sema.type_is(customType('Color'), customType('Color'), sema)).toBe(true)
        expect(sema.type_is(customType('Color'), customType('Size'), sema)).toBe(false)
    })

    test('lambda子类型要求参数、泛型与返回类型均为子类型', () => {
        const sema = makeSema()
        const make = (ret: Type) => new LambdaType(
            TEST_LOCATION,
            new Map(),
            new Map<string, Type>([['a', new NumberType(TEST_LOCATION)]]),
            ret
        )
        expect(sema.type_sub(make(new NumberType(TEST_LOCATION)), make(new NumberType(TEST_LOCATION)), sema)).toBe(true)
        expect(sema.type_sub(make(new BooleanType(TEST_LOCATION)), make(new NumberType(TEST_LOCATION)), sema)).toBe(false)
        expect(sema.type_sub(new NumberType(TEST_LOCATION), new NumberType(TEST_LOCATION), sema)).toBe(true)
        expect(sema.type_sub(new NumberType(TEST_LOCATION), new BooleanType(TEST_LOCATION), sema)).toBe(false)
    })
})
