# 编译器前端 · 词法预处理（slib）

- 模块路径：`compiler/src/core/frontend/lex/preprocessing`
- 本文覆盖本提交改动的 `model.ts` 契约与 `slib.ts` 解码逻辑；`filter.ts`/`marco.ts` 未在本提交变动。
- 对应测试：`compiler/src/core/frontend/lex/preprocessing/test/slib.test.ts`、`compiler/src/core/driver/test/fronted.lex.test.ts`。

## model.ts —— SLibData（接口）

```ts
export interface SLibData{
    readonly lib:Buffer,
    readonly symbol:Token[],
    readonly mapping:Map<string,bigint>
}
```

**输入**：无（数据结构）。**输出**：slib 解码结果。**行为**：`lib` 为代码段 `Buffer`，`mapping` 为符号名到偏移的映射，`symbol` 本轮由 `string` 改为 `Token[]`，供 `ParseDriver` 直接送入 Slang 文法解析符号声明。

## slib.ts —— slibDecode

### slibDecode(filename, slib, logger):SLibData（导出）

**签名**：`export function slibDecode(filename:string, slib:Buffer, logger:LexLogger):SLibData`

**输入**：`filename` —— 文件名（用于 token 位置与报错）；`slib` —— 二进制内容；`logger` —— 词法错误日志器。

**输出**：`SLibData`；非法输入（长度不足或不以 `SLIB` 头开始）时记录 error 并返回空 `lib`、空 `symbol`、空 `mapping`。

**行为**：读取 8 字节头后的 `mapping_length`/`symbol_length`，按 `SLIB` 头（4 字节）+ 两长度（4+4 字节）切出 mapping 文本、symbol 文本与代码段；mapping 按行 `符号 偏移` 解析为 `bigint`；symbol 文本经 `lexer(filename, text)` 分词后**过滤掉 `TokenType.EOF` 与 `TokenType.COMMENT`**，再作为 `symbol` 返回（本轮修复：直接返回 `lexer` 原始结果会把 EOF 混入符号 token 表，使 `ParseDriver` 在符号末尾产生多余失配日志；过滤规则与 `LexDriver` 处理源码 token 一致）。

**注意点**：本轮同时修复了上游 `tokenizer/util.ts` 的 `now_line()`，否则 symbol 位于文本末尾的 token 位置 `text` 为 `null`，会在 `parse/utils/location.ts` 的 `merge` 中崩溃。
