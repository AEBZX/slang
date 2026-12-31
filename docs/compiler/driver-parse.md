# 编译器驱动 · 解析驱动（frontend.parse.ts）

- 模块路径：`compiler/src/core/driver/frontend.parse.ts`
- 职责：把词法驱动 `LexDriver` 的输出（三类 token 表）送入文法引擎与 AST 工厂，产出 `ParseResult`（Slang AST / SASM AST / slib 符号 AST）。
- 依赖：`frontend/parse/utils/grammar.ts`（`CallGrammar`）、`frontend/parse/utils/tool.ts`（`ParseTool`）、`frontend/parse/utils/factory.ts`（`SFactory`）、`frontend/parse/grammar/*`、`frontend/parse/factory/*`。
- 对应测试：`compiler/src/core/driver/test/frontend.parse.test.ts`。
- 本文档对应已提交 HEAD（f67bcbb）+ 本轮 `cr_workspace/fix.patch` 之后的状态。

## 内部函数

### GrammarDriver(register, FileGrammar, files, logger)

**签名**：`function GrammarDriver(register:((data:CallGrammar)=>CallGrammar)[], FileGrammar:Grammar, files:Map<string,Token[]>, logger:ParseLogger):Map<string,MatchResult>`

**输入**：`register` —— 阶段要注册的文法注册函数列表；`FileGrammar` —— 本阶段的根文件产生式；`files` —— 文件名到 token 序列的映射；`logger` —— 注入的 `ParseLogger`。

**输出**：文件名到匹配结果（失败为 `null`）的映射。

**行为**：新建 `CallGrammar('std','std')` 依次执行注册函数；保存旧 `CallGrammar.std` 并设为当前规则表，在 `finally` 中恢复（避免污染后续阶段/外部调用）；对每个文件用 `ParseTool(value, logger)` 与 `FileGrammar` 匹配；结果映射声明为 `const ret`（本轮修复 `prefer-const` 规范问题）。

### FactoryDriver(register, files, logger)

**签名**：`function FactoryDriver(register:((data:Factory)=>Factory)[], files:Map<string,MatchResult>, logger:ParseLogger):(SlangFile|SAsmFile)[]`

**输入**：`register` —— 工厂注册函数列表；`files` —— 匹配结果表；`logger` —— 注入的 `ParseLogger`。

**输出**：`SlangFile` 或 `SAsmFile` 列表，每个节点的 `filename` 被回填为 map 的键。

**行为**：新建 `SFactory(logger)` 依次注册工厂，对每个匹配结果调用 `Build` 并回填文件名；`std` 显式标注为 `Factory` 接口，结果数组声明为 `const ret`（本轮修复 `prefer-const` 规范问题）。

### ParseDriver(input:LexResult):ParseResult（导出）

**输入**：`LexResult`——`slang_source`、`sasm_source` 为 `Map<string,Token[]>`，`slib_data` 为 `Map<string,SLibData>`。

**输出**：`ParseResult`——`{slang_ast:SlangFile[], sasm_ast:SAsmFile[], slib_symbol:SlangFile[]}`。

**行为**：创建一个 `ParseLogger` 供三次工厂构建与文法解析共享；依次执行三阶段：

1. Slang 阶段：注册 `block/expr/stmt/type` 文法，使用根产生式 `SlangFileGrammar`，工厂注册 `block/expr/stmt/type`，解析 `input.slang_source` 得到 `slang_ast`。
2. SASM 阶段：注册 `zone/operand/command/type` 文法，使用根产生式 **`SAsmFileGrammar`**（本轮修复：提交中误用 `SlangFileGrammar` 导致 `sasm_source` 永远按 Slang 文法解析、`sasm_ast` 恒为空），工厂注册 `zone/operand/command/type`，解析 `input.sasm_source` 得到 `sasm_ast`。
3. slib 阶段：取出每个 `SLibData.symbol`（`Token[]`）组成 map，复用 Slang 文法与工厂解析为 `slib_symbol`。

## 注意点

- `GrammarDriver` 的规则表共享依赖 `CallGrammar.std` 全局静态字段，解析期间生效、解析后恢复；并发解析同一进程不同线程/异步交错时仍不安全（引擎级设计项）。
- `GrammarDriver` 现将 `ParseDriver` 创建的 `ParseLogger` 注入 `ParseTool`（各项 `ParseTool(value, logger)`），文法失配日志与工厂日志汇总到同一 `ParseLogger`；`ParseDriver` 自身未调用 `flush()`。
- 表达式与类型后缀文法已改为 `fix_list` 迭代形式（表达式 `postfix`/`prefix` 与类型 `fix_type`），成员访问、后缀自增、类型 `*`/`&`/`[]` 等后缀不再依赖左递归（由 `grammar/slang/test/expr.test.ts`、`grammar/slang/test/type.test.ts`、`factory/slang/test/type.test.ts` 与 `frontend.parse.test.ts` 的端到端用例覆盖）；`stmt`/`block` 等其它规则的左递归形式仍受活动保护限制，详见 `frontend-parse-model.md` 与 `frontend-parse-grammar.md`。表达式二元链仍有回溯开销。
