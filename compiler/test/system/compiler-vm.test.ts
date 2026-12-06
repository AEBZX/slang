import {describe, expect, it} from 'vitest'
import {execFileSync} from 'node:child_process'
import {existsSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {run_to_generate} from '../helpers'

//跑真实字节码要指定 VM:SLANG_VM=/path/to/vm.exe npm test
const vm = process.env.SLANG_VM

const cases: [string, string, string][] = [
    ['print', 'app: module { main: void() { vm("in", 0, "ok", 0); } }', 'ok'],
    ['if', 'app: module { main: void() { if (1 == 1) { vm("in", 0, "yes", 0); } else { vm("in", 0, "no", 0); } } }', 'yes'],
    ['while', 'app: module { main: void() { var i: number = 0; while (i < 3) { i = i + 1; } if (i == 3) { vm("in", 0, "loop", 0); } } }', 'loop'],
    ['call', 'app: module { g: number() { return 7; } main: void() { if (g() == 7) { vm("in", 0, "call", 0); } } }', 'call'],
    ['call-arg', 'app: module { g: number(x: number) { return x; } main: void() { if (g(2) == 2) { vm("in", 0, "arg", 0); } } }', 'arg'],
    ['call-two', 'app: module { g: number(x: number, y: number) { return x + y; } main: void() { if (g(1, 2) == 3) { vm("in", 0, "two", 0); } } }', 'two'],
    ['call-nest', 'app: module { g: number(x: number) { return x; } f: number(x: number) { return x; } main: void() { if (f(g(2)) == 2) { vm("in", 0, "nest", 0); } } }', 'nest'],
    ['closure', 'app: module { main: void() { var x: number = 1; var f: ()=>void = ()=>void { x = x + 1; }; f(); f(); if (x == 3) { vm("in", 0, "cap", 0); } } }', 'cap'],
    ['ternary', 'app: module { main: void() { var a: number = 1 ? 2 : 3; if (a == 2) { vm("in", 0, "tern", 0); } } }', 'tern'],
    ['bit', 'app: module { main: void() { if ((5 & 3) == 1) { vm("in", 0, "and", 0); } } }', 'and'],
    ['for', 'app: module { main: void() { var s: number = 0; for (var i: number = 0; i < 3; i++; ) { s = s + i; } if (s == 3) { vm("in", 0, "for", 0); } } }', 'for'],
    ['switch', 'app: module { main: void() { var a: number = 2; switch (a) { case 1 => { vm("in", 0, "one", 0); } case 2 => { vm("in", 0, "two", 0); } } } }', 'two'],
    ['foreach', 'app: module { main: void() { var s: number = 0; foreach (v: [1,2,3]) { s = s + v; } if (s == 6) { vm("in", 0, "each", 0); } } }', 'each'],
    ['array-read', 'app: module { main: void() { var a: number[] = [4,5,6]; var x: number = a[0]; if (x == 4) { vm("in", 0, "arr", 0); } } }', 'arr'],
    ['array-write', 'app: module { main: void() { var a: number[] = [1,2,3]; a[1] = 9; if (a[1] == 9) { vm("in", 0, "set", 0); } } }', 'set'],
    ['array-copy', 'app: module { main: void() { var a: number[] = [1,2,3]; var b: number[] = a; if (b[2] == 3) { vm("in", 0, "copy", 0); } } }', 'copy'],
    ['foreach-var', 'app: module { main: void() { var a: number[] = [1,2,3]; var s: number = 0; foreach (v: a) { s = s + v; } if (s == 6) { vm("in", 0, "eachv", 0); } } }', 'eachv'],
    ['array-many', 'app: module { main: void() { var a: number[] = [1,2,3,4,5,6,7,8,9]; if (a[8] == 9) { vm("in", 0, "arr9", 0); } } }', 'arr9'],
    ['ref-write', 'app: module { f: void(d: number&) { d = 7; } main: void() { var x: number = 0; f(&x); if (x == 7) { vm("in", 0, "ref", 0); } } }', 'ref'],
    ['temp-receiver', 'app: module { C: class { public unstatic sync x: number; public unstatic sync constructor: void(v: number) { this.x = v; } public unstatic sync get: number() { return this.x; } } main: void() { if (new C(5).get() == 5) { vm("in", 0, "temp", 0); } } }', 'temp'],
    ['this-ref', 'app: module { C: class { public unstatic sync x: number; public unstatic sync constructor: void(v: number) { this.x = v; } public unstatic sync bump: void() { this.x = this.x + 1; } public unstatic sync reset: void(v: number) { this = new C(v); } public unstatic sync get: number() { return this.x; } } main: void() { var a: C = new C(1); a.bump(); a.reset(9); if (a.get() == 9) { vm("in", 0, "thisref", 0); } } }', 'thisref'],
    ['op-this', `app: module { C: class { public unstatic sync x: number; public unstatic sync constructor: void(v: number) { this.x = v; } plus: operation '+' (self: C&, o: C) => number { this.x = this.x + o.x; return this.x; } } main: void() { var a: C = new C(1); var b: C = new C(2); var r: number = a + b; if (r == 3) { if (a.x == 3) { vm('in', 0, 'opthis', 0); } } } }`, 'opthis'],
]

const run_vm = (dir: string, name: string, src: string, input?: string, extra_env?: NodeJS.ProcessEnv) => {
    const file = join(dir, name + '.sbin')
    writeFileSync(file, run_to_generate(src))
    return execFileSync(vm, [file], {
        encoding: 'utf8',
        timeout: 20000,
        input,
        env: extra_env ? {...process.env, ...extra_env} : process.env,
    })
}

describe.skipIf(!vm || !existsSync(vm))('e2e: compiler 产出在 vm 上执行', () => {
    for (const [name, src, want] of cases)
        it(name, () => {
            const dir = mkdtempSync(join(tmpdir(), 'slang-e2e-'))
            try {
                expect(run_vm(dir, name, src)).toContain(want)
            } finally {
                rmSync(dir, {recursive: true, force: true})
            }
        })

    it('await 启动协程且父流程继续', () => {
        const dir = mkdtempSync(join(tmpdir(), 'slang-e2e-'))
        try {
            const out = run_vm(dir, 'await-simple', `app: module { main: void() { vm('in', 0, 'MAIN_BEFORE', 0); await { vm('in', 0, 'CHILD', 0); } vm('in', 0, 'MAIN_AFTER', 0); } }`)
            expect(out).toContain('MAIN_BEFORE')
            expect(out).toContain('CHILD')
            expect(out).toContain('MAIN_AFTER')
        } finally {
            rmSync(dir, {recursive: true, force: true})
        }
    })

    it('await 支持嵌套与函数内协程', () => {
        const dir = mkdtempSync(join(tmpdir(), 'slang-e2e-'))
        try {
            const out = run_vm(dir, 'await-nested', `app: module { work: void() { await { vm('in', 0, 'WORK_CHILD', 0); } } main: void() { await { vm('in', 0, 'OUTER', 0); await { vm('in', 0, 'NESTED', 0); } } work(); vm('in', 0, 'MAIN', 0); } }`)
            expect(out).toContain('OUTER')
            expect(out).toContain('NESTED')
            expect(out).toContain('WORK_CHILD')
            expect(out).toContain('MAIN')
        } finally {
            rmSync(dir, {recursive: true, force: true})
        }
    })

    it('await 并发协程的帧与临时槽互不串扰', () => {
        const dir = mkdtempSync(join(tmpdir(), 'slang-e2e-'))
        try {
            const out = run_vm(dir, 'await-concurrent', `app: module { worker: void(n: number) { var s: number = 0; var i: number = 0; while (i < 200) { s = s + n; i = i + 1; } vm('in', 17, 1, 0); if (s == n * 200) { if (n == 1) vm('in', 0, 'W1', 0); if (n == 2) vm('in', 0, 'W2', 0); if (n == 3) vm('in', 0, 'W3', 0); } else { vm('in', 0, 'WORKER_BAD', 0); } } main: void() { await { worker(1); } await { worker(2); } await { worker(3); } vm('in', 0, 'MAIN', 0); } }`)
            expect(out).toContain('W1')
            expect(out).toContain('W2')
            expect(out).toContain('W3')
            expect(out).not.toContain('WORKER_BAD')
        } finally {
            rmSync(dir, {recursive: true, force: true})
        }
    })

    it('await 子协程在成员方法返回后仍可访问 this', () => {
        const dir = mkdtempSync(join(tmpdir(), 'slang-e2e-'))
        try {
            const out = run_vm(dir, 'await-this', `app: module { C: class { public unstatic sync x: number; public unstatic sync constructor: void(v: number) { this.x = v; } public unstatic sync spawn: void() { await { if (this.x == 7) { vm('in', 0, 'THIS_CHILD', 0); } } } } main: void() { var c: C = new C(7); c.spawn(); vm('in', 0, 'MAIN', 0); } }`)
            expect(out).toContain('THIS_CHILD')
            expect(out).toContain('MAIN')
        } finally {
            rmSync(dir, {recursive: true, force: true})
        }
    })

    it('GUI 23/24/25 命令打开、渲染并关闭窗口', () => {
        const dir = mkdtempSync(join(tmpdir(), 'slang-e2e-'))
        try {
            const out = run_vm(dir, 'gui-headless', `app: module { main: void() { vm('in', 23, 0, 0); var id: number = 0; vm('out', 0, id, 0); if (id > 0) { vm('in', 0, 'GUI_OPEN', 0); } else { vm('in', 0, 'GUI_OPEN_BAD', 0); } var page: number[] = [60,104,49,62,72,105,60,47,104,49,62]; vm('in', 25, [id, page], 0); if (id > 0) { vm('in', 0, 'GUI_RENDER', 0); } vm('in', 24, id, 0); vm('in', 0, 'GUI_DONE', 0); } }`, undefined, {SLANG_GUI_HEADLESS: '1'})
            expect(out).toContain('GUI_OPEN')
            expect(out).toContain('GUI_RENDER')
            expect(out).toContain('GUI_DONE')
            expect(out).not.toContain('GUI_OPEN_BAD')
        } finally {
            rmSync(dir, {recursive: true, force: true})
        }
    })

    it('宿主 out 写入引用目标', () => {
        const dir = mkdtempSync(join(tmpdir(), 'slang-e2e-'))
        try {
            const out = run_vm(dir, 'vm-ref-out', 'app: module { read: void(d: number[]&) { vm("in", 1, 0, 0); vm("out", 0, d, 0); } main: void() { var r: number[] = []; read(&r); vm("in", 0, r, 0); } }', 'hello\n')
            expect(out).toContain('hello')
        } finally {
            rmSync(dir, {recursive: true, force: true})
        }
    })
})
