# 编译器前端 · 词法预处理（slib）

- 模块路径：`compiler/src/core/frontend/lex/preprocessing`

## model.ts —— SLibData（接口）

```ts
export interface SLibData{
    readonly lib:Buffer,
    readonly symbol:Token[],
    readonly mapping:Map<string,bigint>
}
```

**输入**：无（数据结构）。**输出**：slib 解码结果。**行为**：`lib` 为代码段 `Buffer`，`mapping` 为符号名到偏移的映射，`symbol` 为符号文本经分词得到的 `Token[]`，供 `ParseDriver` 直接送入 Slang 文法解析符号声明。

## slib.ts —— slibDecode

### slibDecode(filename, slib, logger):SLibData（导出）

**签名**：`export function slibDecode(filename:string, slib:Buffer, logger:LexLogger):SLibData`

**输入**：`filename` —— 文件名（用于 token 位置与报错）；`slib` —— 二进制内容；`logger` —— 词法错误日志器。

**输出**：`SLibData`；非法输入（长度不足或不以 `SLIB` 头开始）时记录 error 并返回空 `lib`、空 `symbol`、空 `mapping`。

**行为**：读取 8 字节头后的 `mapping_length`/`symbol_length`，按 `SLIB` 头（4 字节）+ 两长度（4+4 字节）切出 mapping 文本、symbol 文本与代码段；mapping 按行 `符号 偏移` 解析为 `bigint`；symbol 文本经 `lexer(filename, text)` 分词，并过滤掉 `TokenType.EOF` 与 `TokenType.COMMENT` 后作为 `symbol` 返回。过滤规则与 `LexDriver` 处理源码 token 的规则一致。
