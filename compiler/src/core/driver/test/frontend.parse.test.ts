import {describe, expect, test} from 'vitest'
import {ParseDriver} from '../frontend.parse'
import {Define, SAsmFile, SlangFile, Zone} from '../../frontend/ast/decl'
import {Module, Variable} from '../../frontend/ast/slang/block'
import {BinaryExpr, MinusPrefixExpr, NumberLiteralExpr} from '../../frontend/ast/slang/expr'
import {AssignCommand, DeclCommand, OperandCommand} from '../../frontend/ast/sasm/command'
import {IdentifierOperand, MemberOperand, NumberLiteralOperand} from '../../frontend/ast/sasm/operand'
import {NumberType} from '../../frontend/ast/type'
import {buildSLib} from '../../frontend/lex/preprocessing/test/helper'
import {lexOf} from './helper'

describe('ParseDriver 集成测试', () => {
    test('空输入返回三张空表', () => {
        expect(ParseDriver(lexOf(new Map()))).toEqual({
            slang_ast: [],
            sasm_ast: [],
            slib_symbol: []
        })
    })

    test('slang link 解析并回填文件名', () => {
        const result = ParseDriver(lexOf(new Map<string, string|Buffer>([
            ['main.sl', 'link io as print']
        ])))
        expect(result.slang_ast).toHaveLength(1)
        const file = result.slang_ast[0]
        expect(file).toBeInstanceOf(SlangFile)
        expect(file.filename).toBe('main.sl')
        expect(file.link).toHaveLength(1)
        expect(file.link[0].alias).toBe('io')
        expect(file.link[0].as).toMatchObject(['print'])
    })

    test('slang 模块children经共享规则表解析', () => {
        const result = ParseDriver(lexOf(new Map<string, string|Buffer>([
            ['main.sl', 'public m:module{}']
        ])))
        expect(result.slang_ast[0].children).toHaveLength(1)
        expect(result.slang_ast[0].children[0]).toBeInstanceOf(Module)
        expect(result.slang_ast[0].children[0].name).toBe('m')
    })

    test('slang 表达式经fix_list文法与工厂端到端构建', () => {
        const result = ParseDriver(lexOf(new Map<string, string|Buffer>([
            ['main.sl', 'm:module{ a:number = operator -1 + 2 }']
        ])))
        const module = result.slang_ast[0].children[0]
        expect(module.children).toHaveLength(1)
        const variable = module.children[0]
        expect(variable).toBeInstanceOf(Variable)
        const value = (variable as Variable).value
        expect(value).toBeInstanceOf(BinaryExpr)
        const binary = value as BinaryExpr
        expect(binary.op).toBe('+')
        expect(binary.operation).toBe(false)
        expect(binary.left).toBeInstanceOf(MinusPrefixExpr)
        expect((binary.left as MinusPrefixExpr).expr).toBeInstanceOf(NumberLiteralExpr)
        expect(binary.right).toBeInstanceOf(NumberLiteralExpr)
    })

    test('sasm define与zone命令解析为SAsmFile', () => {
        const result = ParseDriver(lexOf(new Map<string, string|Buffer>([
            ['main.sasm', 'a.b(){ z: decl number a 1 }']
        ])))
        expect(result.sasm_ast).toHaveLength(1)
        const file = result.sasm_ast[0]
        expect(file).toBeInstanceOf(SAsmFile)
        expect(file.filename).toBe('main.sasm')
        expect(file.zones).toHaveLength(1)
        const define = file.zones[0]
        expect(define).toBeInstanceOf(Define)
        expect(define.implement).toMatchObject(['a', 'b'])
        expect(define.command).toHaveLength(1)
        const zone = define.command[0]
        expect(zone).toBeInstanceOf(Zone)
        expect(zone.name).toBe('z')
        const command = zone.command[0]
        expect(command).toBeInstanceOf(DeclCommand)
        const decl = command as DeclCommand
        expect(decl.name).toBe('a')
        expect(decl.type).toBeInstanceOf(NumberType)
        expect(decl.operand).toBeInstanceOf(NumberLiteralOperand)
        expect((decl.operand as NumberLiteralOperand).data).toBe('1')
        expect(decl.operation).toBe(true)
    })

    test('sasm operator关键字把operation标记为false', () => {
        const result = ParseDriver(lexOf(new Map<string, string|Buffer>([
            ['main.sasm', 'foo(){ z: decl operator number a 1 }']
        ])))
        const command = result.sasm_ast[0].zones[0].command[0].command[0]
        expect(command).toBeInstanceOf(DeclCommand)
        expect((command as DeclCommand).operation).toBe(false)
        expect((command as DeclCommand).operand).toBeInstanceOf(NumberLiteralOperand)
    })

    test('sasm assign解析左右字段且operation标记生效', () => {
        const result = ParseDriver(lexOf(new Map<string, string|Buffer>([
            ['main.sasm', 'foo(){ z: %a = %b }']
        ])))
        const command = result.sasm_ast[0].zones[0].command[0].command[0]
        expect(command).toBeInstanceOf(AssignCommand)
        const assign = command as AssignCommand
        expect(assign.left).toBeInstanceOf(IdentifierOperand)
        expect(assign.right).toBeInstanceOf(IdentifierOperand)
        expect((assign.left as IdentifierOperand).data).toBe('a')
        expect((assign.right as IdentifierOperand).data).toBe('b')
        expect(assign.operation).toBe(true)
    })

    test('sasm单独操作数命令包装为OperandCommand', () => {
        const result = ParseDriver(lexOf(new Map<string, string|Buffer>([
            ['main.sasm', 'foo(){ z: %x }']
        ])))
        const command = result.sasm_ast[0].zones[0].command[0].command[0]
        expect(command).toBeInstanceOf(OperandCommand)
        expect((command as OperandCommand).operand).toBeInstanceOf(IdentifierOperand)
        expect(((command as OperandCommand).operand as IdentifierOperand).data).toBe('x')
    })

    test('sasm member操作数解析为MemberOperand', () => {
        const result = ParseDriver(lexOf(new Map<string, string|Buffer>([
            ['main.sasm', 'foo(){ z: member %x field }']
        ])))
        const command = result.sasm_ast[0].zones[0].command[0].command[0]
        expect(command).toBeInstanceOf(OperandCommand)
        const operand = (command as OperandCommand).operand
        expect(operand).toBeInstanceOf(MemberOperand)
        expect((operand as MemberOperand).value).toBeInstanceOf(IdentifierOperand)
        expect((operand as MemberOperand).name).toBe('field')
    })

    test('slib符号分词后经slang文法解析并回填文件名', () => {
        const result = ParseDriver(lexOf(new Map<string, string|Buffer>([
            ['native.slib', buildSLib('link io as print', new Map([['print', BigInt(0)]]))]
        ])))
        expect(result.slib_symbol).toHaveLength(1)
        expect(result.slib_symbol[0]).toBeInstanceOf(SlangFile)
        expect(result.slib_symbol[0].filename).toBe('native.slib')
        expect(result.slib_symbol[0].link[0].alias).toBe('io')
    })
})
