# 编译器驱动 · 解析驱动（frontend.parse.ts）

- 模块路径：`compiler/src/core/driver/frontend.parse.ts`
- 职责：把词法驱动 `LexDriver` 的输出（三类 token 表）送入文法引擎与 AST 工厂，产出 `ParseResult`（Slang AST / SASM AST / slib 符号 AST）。
- 依赖：`frontend/parse/utils/grammar.ts`（`CallGrammar`）、`frontend/parse/utils/tool.ts`（`ParseTool`）、`frontend/parse/utils/factory.ts`（`SFactory`）、`frontend/parse/grammar/*`、`frontend/parse/factory/*`。

## 内部函数

### GrammarDriver(register, FileGrammar, files, logger)

**签名**：`function GrammarDriver(register:((data:CallGrammar)=>CallGrammar)[], FileGrammar:Grammar, files:Map<string,Token[]>, logger:ParseLogger):Map<string,MatchResult>`

**输入**：`register` —— 阶段要注册的文法注册函数列表；`FileGrammar` —— 本阶段的根文件产生式；`files` —— 文件名到 token 序列的映射；`logger` —— 注入的 `ParseLogger`。

**输出**：文件名到匹配结果（失败为 `null`）的映射。

**行为**：新建 `CallGrammar('std','std')` 并依次执行注册函数；保存旧 `CallGrammar.std`，将新规则表设为当前共享规则表，并在 `finally` 中恢复旧值。对每个文件构造 `ParseTool(value, logger)`，调用 `FileGrammar.match(tool)`；匹配结束后若 `tool.index` 小于该文件 token 数量，调用 `ToolError(tool,true)` 记录未消费 token 的错误；把结果按文件名存入映射返回。

### FactoryDriver(register, files, logger)

**签名**：`function FactoryDriver(register:((data:Factory)=>Factory)[], files:Map<string,MatchResult>, logger:ParseLogger):(SlangFile|SAsmFile)[]`

**输入**：`register` —— 工厂注册函数列表；`files` —— 匹配结果表；`logger` —— 注入的 `ParseLogger`。

**输出**：`SlangFile` 或 `SAsmFile` 列表，每个节点的 `filename` 被回填为 map 的键。

**行为**：新建 `SFactory(logger)` 并依次执行工厂注册；遍历 `files`，对每个匹配结果调用 `std.Build(value)` 构建 AST 节点，将其 `filename` 设为文件名键后加入结果数组返回。

### ParseDriver(input:LexResult):ParseResult（导出）

**输入**：`LexResult` —— `slang_source`、`sasm_source` 为 `Map<string,Token[]>`，`slib_data` 为 `Map<string,SLibData>`。

**输出**：`ParseResult` —— `{slang_ast:SlangFile[], sasm_ast:SAsmFile[], slib_symbol:SlangFile[]}`。

**行为**：创建一个 `ParseLogger` 供三次文法解析与工厂构建共享，依次执行三个阶段：

1. Slang 阶段：注册 `block/expr/stmt/type` 文法，使用根产生式 `SlangFileGrammar`，工厂注册 `block/expr/stmt/type`，解析 `input.slang_source` 得到 `slang_ast`。
2. SASM 阶段：注册 `zone/operand/command/type` 文法，使用根产生式 `SAsmFileGrammar`，工厂注册 `zone/operand/command/type`，解析 `input.sasm_source` 得到 `sasm_ast`。
3. slib 阶段：取出每个 `SLibData.symbol`（`Token[]`）组成映射，复用 Slang 文法与工厂解析为 `slib_symbol`。

## 接口约束

- 文法规则表通过 `CallGrammar.std` 静态字段在 `GrammarDriver` 执行期间共享，阶段结束时恢复为进入前的值。
- `ParseDriver` 创建的 `ParseLogger` 同时注入各阶段的 `ParseTool` 与 `SFactory`，文法失配日志与工厂日志写入同一实例；三阶段解析与构建完成后调用 `logger.flush()`，若存在 `error` 日志则经 `process.exit(114514)` 退出。
- 表达式与类型后缀分别由 `postfix`/`prefix` 与 `fix_type` 的 `fix_list` 重复结构匹配，`ParseDriver` 的文法注册表中同时登记 `type_rule_register`。
