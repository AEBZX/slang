#!/usr/bin/env node
import { rolldown } from 'rolldown'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.dirname(fileURLToPath(import.meta.url))
const bundle = await rolldown({
    input: path.join(root, 'src/tooling.ts'),
    platform: 'node',
    external: [/^node:/],
})
await bundle.write({
    dir: path.join(root, 'dist'),
    entryFileNames: 'tooling.js',
    format: 'esm',
})
console.log('built compiler/dist/tooling.js')
