import lexer from './lexer'
import parser from './parser'
import {
    ArrayType,
    Block,
    BooleanType,
    Cast,
    Class,
    Command,
    DoWhileStatement,
    Enum,
    File,
    ForeachStatement,
    ForStatement,
    Function,
    IfStatement,
    Interface,
    ListCommand,
    Module,
    NumberType,
    Operation,
    PointType,
    ReferenceType,
    SwitchStatement,
    TokenType,
    TryStatement,
    Value,
    VarDecl,
    Variable,
    VoidType,
    WhileStatement
} from './utils'

export type SymbolInfo = {name: string, kind: string, detail: string}

function type_name(type: any): string {
    if (type == null) return ''
    if (type instanceof NumberType) return 'number'
    if (type instanceof BooleanType) return 'boolean'
    if (type instanceof VoidType) return 'void'
    if (type instanceof ArrayType) return type_name(type.t) + '[]'
    if (type instanceof PointType) return type_name(type.t) + '*'
    if (type instanceof ReferenceType) return type_name(type.t) + '&'
    if (type.local) return type.local.join('.')
    return (type.constructor?.name ?? 'type').replace(/Type$/, '').toLowerCase()
}

function signature(params: Map<string, any>, result: any): string {
    const list: string[] = []
    for (const [name, type] of params)
        list.push(name + ': ' + type_name(type))
    return '(' + list.join(', ') + ') => ' + type_name(result)
}

export function tokenize(source: string) {
    return lexer.run([source])[0].map((token: any) => ({
        type: token.type, value: token.value, line: token.line
    }))
}

export function symbols(source: string): SymbolInfo[] {
    const out: SymbolInfo[] = []
    const seen = new Set<string>()
    const add = (name: string, kind: string, detail: string = '') => {
        if (!name) return
        const key = kind + '|' + name
        if (seen.has(key)) return
        seen.add(key)
        out.push({name, kind, detail})
    }
    const walk_command = (command: Command) => {
        if (command == null) return
        if (command instanceof ListCommand) {
            for (const item of command.commands) walk_command(item)
            return
        }
        if (command instanceof VarDecl) {
            add(command.name, 'variable', type_name(command.t))
            return
        }
        if (command instanceof IfStatement) {
            walk_command(command.commands)
            walk_command(command.else_)
            return
        }
        if (command instanceof WhileStatement || command instanceof DoWhileStatement) {
            walk_command(command.commands)
            return
        }
        if (command instanceof ForStatement) {
            for (const item of command.init) walk_command(item)
            walk_command(command.commands)
            return
        }
        if (command instanceof ForeachStatement) {
            add(command.iden, 'variable', type_name(command.iden_type))
            walk_command(command.commands)
            return
        }
        if (command instanceof SwitchStatement) {
            for (const item of command.case_list) walk_command(item.commands)
            walk_command(command.default_)
            return
        }
        if (command instanceof TryStatement) {
            walk_command(command.commands)
            if (command.catch_) {
                add(command.catch_.iden, 'variable', type_name(command.catch_.type))
                walk_command(command.catch_.command)
            }
            walk_command(command.finally_)
        }
    }
    const walk_block = (block: Block) => {
        if (block instanceof Function) {
            add(block.name, 'function', signature(block.params, block.return_type))
            for (const [name, type] of block.params) add(name, 'parameter', type_name(type))
            walk_command(block.commands)
            return
        }
        if (block instanceof Variable) {
            add(block.name, 'variable', type_name(block.t))
            return
        }
        if (block instanceof Module) {
            add(block.name, 'module')
            for (const child of block.children) walk_block(child)
            return
        }
        if (block instanceof Class) {
            add(block.name, 'class')
            for (const child of block.children) walk_block(child)
            return
        }
        if (block instanceof Interface) {
            add(block.name, 'interface')
            for (const child of block.children) walk_block(child)
            return
        }
        if (block instanceof Enum) {
            add(block.name, 'enum')
            for (const member of block.children) add(member, 'enum member')
            return
        }
        if (block instanceof Value) {
            for (const child of block.children) walk_block(child)
            return
        }
        if (block instanceof Operation) {
            add(block.oper, 'operation', signature(block.command.params, block.command.ret))
            return
        }
        if (block instanceof Cast) {
            add('cast', 'cast', type_name(block.t))
        }
    }
    try {
        const files = parser.run(lexer.run([source])) as File[]
        for (const file of files) {
            for (const link of file.links) add(link.as, 'module')
            for (const child of file.children) walk_block(child)
        }
        return out
    } catch (e) {
        return fallback(source)
    }
}
function fallback(source: string): SymbolInfo[] {
    const out: SymbolInfo[] = []
    const seen = new Set<string>()
    const add = (name: string, kind: string) => {
        if (!name || seen.has(name)) return
        seen.add(name)
        out.push({name, kind, detail: ''})
    }
    const tokens = lexer.run([source])[0] as any[]
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i]
        if (token.type !== TokenType.Identifier) continue
        const previous = tokens[i - 1]?.value
        const next = tokens[i + 1]?.value
        const after = tokens[i + 2]?.value
        if (previous == 'var') {
            add(token.value, 'variable')
            continue
        }
        if (next != ':') continue
        if (after == 'module') add(token.value, 'module')
        else if (after == 'class') add(token.value, 'class')
        else if (after == 'interface') add(token.value, 'interface')
        else if (after == 'enum') add(token.value, 'enum')
        else if (tokens[i + 3]?.value == '(') add(token.value, 'function')
        else add(token.value, 'variable')
    }
    return out
}
