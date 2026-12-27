import {vi} from 'vitest'
import {CallGrammar} from '../../../utils/grammar'
import {ParseStream} from '../../../model'
import {Token, TokenType} from '../../../../lex/tokenizer/model'
import {Logger} from '../../../../../infrastructure/logger'

export const TEST_FILE = 'test'
export function token(value: string, type: TokenType = TokenType.IDENTIFIER, line: number = 1): Token {
    return {type, value, location: {file: TEST_FILE, line: [line], text: value}}
}
export class TestStream implements ParseStream {
    index = 0
    private readonly backups: number[] = []

    constructor(public readonly token_list: Token[], public readonly logger: Logger) {}

    get backup_depth(): number {
        return this.backups.length
    }

    now(): Token {
        return this.token_list[this.index]
    }

    next(): Token {
        return this.token_list[this.index++]
    }

    peek(): Token {
        return this.token_list[this.index + 1]
    }

    now_line(): import('../../../../../infrastructure/logger').SourceLocation {
        return this.now()?.location ?? {file: TEST_FILE, line: [], text: ''}
    }

    backup(): void {
        this.backups.push(this.index)
    }

    restore(): void {
        const index = this.backups.pop()
        if (index !== undefined) this.index = index
    }

    clean(): void {
        this.backups.pop()
    }
}
export function createStream(tokens: Token[]): {stream: TestStream, logger: Logger} {
    const logger: Logger = {
        error: vi.fn(),
        warn: vi.fn(),
        info: vi.fn(),
        log: vi.fn(),
        auto: vi.fn()
    }
    return {stream: new TestStream(tokens, logger), logger}
}

//按注册函数把规则挂到同一个CallGrammar上,模拟运行时规则表
export function callOf(register: (rule: CallGrammar) => unknown, rule_name: string, name = 'root'): CallGrammar {
    const call = new CallGrammar(name, rule_name)
    register(call)
    return call
}
