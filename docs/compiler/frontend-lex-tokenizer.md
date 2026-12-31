# 编译器前端 · 分词器工具（TokenizerTool）

- 模块路径：`compiler/src/core/frontend/lex/tokenizer/util.ts`

## TokenizerTool.now_line(): string|null

**输入**：无（读取内部游标与 `line` 计数）。**输出**：当前行文本；`this.code.split('\n')[this.line - 1]` 不存在时为 `null`。

**行为**：直接按行号从源码中取当前行文本：`return this.code.split('\n')[this.line - 1] ?? null`。当 token 结束于输入末尾（`peek()` 为 `null`）时仍返回该 token 所在行的文本，使 `location.text` 保持为所在行内容。

## 关联行为

- `lexer()` 在输入结束追加 `TokenType.EOF`，其位置 `text` 固定为 `''`。
- `LexDriver` 从 `slang_source`/`sasm_source` 中过滤 `EOF` 与 `COMMENT`；`slibDecode` 对符号文本分词结果执行相同的过滤。
- 文件末尾 token 的 `location.text` 为所在行文本；`parse/utils/location.ts` 的 `merge` 按该约定对字符串调用 `split('\n')`。
