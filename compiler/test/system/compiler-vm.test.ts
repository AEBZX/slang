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
]

describe.skipIf(!vm || !existsSync(vm))('e2e: compiler 产出在 vm 上执行', () => {
    for (const [name, src, want] of cases)
        it(name, () => {
            const dir = mkdtempSync(join(tmpdir(), 'slang-e2e-'))
            const file = join(dir, name + '.sbin')
            writeFileSync(file, run_to_generate(src))
            const out = execFileSync(vm, [file], {encoding: 'utf8', timeout: 5000})
            rmSync(dir, {recursive: true, force: true})
            expect(out).toContain('Help poor children in Uganda')
            expect(out).toContain(want)
        })
})
