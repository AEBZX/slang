# 编译器前端 · 分词器工具（TokenizerTool）

- 模块路径：`compiler/src/core/frontend/lex/tokenizer/util.ts`
- 本文记录本轮对 `TokenizerTool.now_line()` 的修复；分词各 lib（comment/identifier/number/string/symbol）与 `lexer()` 逻辑未在本提交变动。
- 对应测试：`compiler/src/core/frontend/lex/tokenizer/test/*`、`compiler/src/core/driver/test/frontend.parse.test.ts`。

## TokenizerTool.now_line(): string|null

**输入**：无（读取内部游标与 `line` 计数）。**输出**：当前行文本；无源码时可为 `null`。

**本轮修复行为**：不再在 `peek()==null` 时返回 `null`，而是 `return this.code.split('\n')[this.line - 1] ?? null`。此前当 token 恰好结束于输入末尾时，`peek()` 已为 `null`，导致该 token 的 `location.text` 为 `null`（类型声明虽为 `string`，实际运行值为 `null`）；`parse/utils/location.ts` 合并位置时调用 `location.text.split('\n')` 即抛 `TypeError: Cannot read properties of null`。修复后文件末尾 token 的位置携带其所在行文本，Slang/SASM/slib 解析可正常构建 AST。

## 关联行为

- `lexer()` 在输入结束追加 `TokenType.EOF`，其位置 `text` 固定为 `''`。
- `LexDriver` 从 `slang_source`/`sasm_source` 中过滤 `EOF` 与 `COMMENT`；`slibDecode` 本轮也按相同规则过滤符号 token。
- 文件末尾 token 的 `location.text` 现为非空行文本；`parse/utils/location.ts` 的 `merge` 依赖该类型约定，不另行判空。
