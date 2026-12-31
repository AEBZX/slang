# 编译器前端 · 解析数据契约与工具层

- 模块路径：`compiler/src/core/frontend/parse`（`model.ts` 与 `utils/`）
- 职责：定义解析管线的公共数据契约（`MatchResult`/`Grammar`/`ParseStream`/`Factory`/`ASTFactory`），并提供组合子语法引擎、AST 工厂调度器、源码位置合并、解析日志器与 token 流游标。
- 签名照抄自源码；`Token = { type, value, location }` 来自 `lex/tokenizer/model.ts`，`SourceLocation = { file, line:number[], text }` 来自 `core/infrastructure/logger.ts`。
- 本文档对应已提交 HEAD（f67bcbb）+ 本轮 `cr_workspace/fix.patch` 之后的状态；文中「已知缺陷」小节记录引擎级、需作者决策的问题。

---

## parse/model.ts —— 解析管线公共契约

### ASTFactory / SlangASTFactory（类型）

```ts
export type ASTFactory=(data:MatchResult,logger:ParseLogger,build:(result:MatchResult)=>ASTNode|null)=>ASTNode|null
export type SlangASTFactory=(data:MatchResult,logger:ParseLogger,build:(result:MatchResult)=>ASTNode|null)=>SlangASTNode|null
```

**输入**：`data` —— 语法层产出的 `MatchResult`；`logger` —— 解析日志器；`build` —— 调度器注入的递归构建回调。**输出**：AST 节点或 `null`。**行为**：单个「语法名 → 节点」转换函数的形状；`SlangASTFactory` 为 Slang 特化版。

### MatchResult（类型）

```ts
export type MatchResult={
    readonly name:string
    alias:string
    readonly data:Token|null
    readonly token:Map<string,Token>
    readonly child:Map<string,MatchResult>
}|null
```

**输入**：无。**输出**：匹配结果树，或 `null` 表示整体失败。**行为**：

- `name` 是产生该结果的语法名（工厂分发 `SlangFactory.Build` 的键）；`alias` 是父级登记子结果时使用的别名键（`OrGrammar`/`CallGrammar`/`AliasGrammar` 会覆写它）。
- `data` 非 null 表示该结果直接对应一个 token（`TokenGrammar` 产物），此时 `token`/`child` 为空映射。
- `token` 收纳子级中带 token 的结果：键为子结果 `name` 与 `alias` 各一条。
- `child` 收纳子级中不带 token 的复合结果：键为子结果 `name` 与 `alias` 各一条，因此同名子结果互相覆盖、只有最后一个可按名取到。
- `RepeatGrammar`/`WhileGrammar` 的结果额外以 `'0'/'1'/...` 索引键逐项登记；`RepeatGrammar`（单规则路径）的迭代项是内层规则结果本身（已由补丁修正，此前是同名 wrapper 且按名键互相覆盖丢数据）。

### GrammarParam / Grammar（类型/接口）

```ts
export type GrammarParam=TokenType|string|Grammar
export interface Grammar{
    name:string
    readonly rules:GrammarParam[]
    error:boolean
    match(tool:ParseStream):MatchResult
}
```

**输入**：无。**输出/行为**：一条规则的三种形态——token 类型（数字枚举）、字面量（字符串，按 token 值比较）、子语法（对象）；`Grammar` 为组合子公共接口。`error` 控制失配是否经 `ToolError` 记录日志。

### ParseStream（接口）

```ts
export interface ParseStream{
    index:number
    now_line():SourceLocation
    now():Token
    next():Token
    peek():Token
    backup():void
    restore():void
    clean():void
    logger:Logger
}
```

**输入**：无。**输出/行为**：token 流游标抽象——`index` 为当前游标位置（供 `CallGrammar` 左递归活动保护按 `rule_name:index` 建键），`now/next/peek` 读游标及后继，`backup/restore/clean` 为备份栈的压栈/回退/弹栈不回退，`now_line` 取当前 token 位置，`logger` 供失配报错。实现见 `ParseTool`（生产）与各测试目录 `TestStream`。

### Factory（接口）

```ts
export interface Factory{
    EntrySet(factory:ASTFactory):Factory
    Register(name:string,factory:ASTFactory):Factory
    Build(data:MatchResult):ASTNode|null
}
```

**行为**：`EntrySet` 设定构建入口；`Register` 登记「语法名 → 工厂」；`Build` 自入口递归构建，子结果按其 `name` 分发到已注册工厂，未注册名返回 `null`。

### ParseResult（类型，本提交新增）

```ts
export type ParseResult={
    readonly slang_ast:SlangFile[]
    readonly sasm_ast:SAsmFile[]
    readonly slib_symbol:SlangFile[]
}
```

**行为**：`ParseDriver`（`driver/frontend.parse.ts`）的输出契约——Slang 源文件 AST、SASM 源文件 AST、以及各 `.slib` 符号表分词后经 Slang 文法解析出的 `SlangFile` 列表。

---

## parse/utils/grammar.ts —— 组合子语法引擎

### 自由函数 match（内部）

**输入**：`GrammarParam` 与 `ParseStream`。**行为**：对象参数委托其 `match`；字符串按 token 值比较、枚举按 token 类型比较，命中则 `tool.next()` 消耗并返回该 Token。流末尾（`now()==undefined`）一律返回 `null`（补丁修复：此前在流末尾读 `now().value` 抛 TypeError）。

### TokenGrammar（$.t）

**签名**：`$.t(name:string,data:TokenType|string)`。**行为**：匹配单个 token，产出 `{name, alias:name, data:token}`；失配时按 `error` 记录日志。

### SeqGrammar（$.s）

**签名**：`$.s(name:string,...rules:GrammarParam[])`。**行为**：按序匹配全部子规则；任一失配则 `restore` 游标、按 `error` 记录并返回 `null`。成功时构建结果：带 token 的子结果进 `token` 映射（`name`+`alias` 双键；若 `alias` 不同于 `name`，同时把该结果节点登记进 `child` 映射的 `alias` 键，补丁修复：否则别名捕获的裸 token 无法被工厂 `build`），复合子结果进 `child` 映射（`name`+`alias` 双键），返回 `{name, alias:name, data:null, token, child}`（补丁修复：此前成功也返回 `null`，整层语法恒失败）。

### OrGrammar（$.o）

**签名**：`$.o(name:string,...rules:Grammar[])`。**行为**：按序尝试备选，首个成功者即返回（不回溯择优）；返回前把命中结果 `alias` 覆写为自身 `name`。尝试前将直接子规则 `error` 置 false（抑制失配日志）。全部失配时恢复游标并返回 `null`。注意：备选顺序即优先级，短分支可能遮蔽长分支（如类型文法的 `auto_type` 必须排在 `fix_type` 之前）。

### OptionalGrammar（$.c）

**签名**：`$.c(name:string,...rules:GrammarParam[])`，继承 `SeqGrammar`。**行为**：整体失配时返回空节点 `{name, alias:name, data:null, 空映射}`（truthy），因此「可选段恒存在」，消费方须用 `has_child` 判空。

### RepeatGrammar（$.r）

**签名**：`$.r(name:string,...rules:Grammar[])`，继承 `SeqGrammar`。**行为**：循环匹配至失配，迭代项以索引键 `'0'/'1'/...` 与名称/别名键登记；零次匹配返回空节点（truthy）。补丁修复：单对象规则时直接匹配内层规则（迭代项不再被同名 wrapper 包裹，且不再发生按名键互相覆盖）。

### WhileGrammar（$.w）

**签名**：`$.w(name:string,data:Grammar,split:GrammarParam)`。**行为**：`data (split data)*`；首项失配返回空节点，首项成功后循环消耗分隔符与后续项；复合项以索引键+名称/别名键登记进 `child`，裸 token 项只以 `'0'/'1'/...` 键登记进结果的 `token` 映射（不写名称/别名键，消费方如 sasm `DefineFactory` 直接从 token 节点 `data.value` 取值）。分隔符后项失配则整体返回 `null`。

### CallGrammar（$.u）

**签名**：`$.u(name:string,rule_name:string)`；`set_rule(name,rule)` 登记规则；`static std:CallGrammar|null`。**行为**：按 `rule_name` 查表调用，命中后把结果 `alias` 覆写为自身 `name`。

**本轮变化与修复**：

- 新增静态规则表 `CallGrammar.std`：`match` 在 `std!=null` 时改用 `std.rule_list`，文法内部经 `$.u` 的相互引用（`$.u('type','type')`、`$.u('children','block')`、`$.u('command','command')` 等）由此可解析。`ParseDriver` 的 `GrammarDriver` 在每阶段保存/恢复旧 `std`，避免污染外部。
- 共享规则表会激活 `stmt`/`block` 等规则中的左递归（类型层已改为 `fix_type` + `fix_list` 迭代，不再左递归）。当前加入**左递归活动保护**：按 `ParseStream` 对象维护活动集合，键为 `` `${rule_name}:${tool.index}` ``；同一规则在同一位置重入时直接返回 `null`，并在 `finally` 中移除键，使解析失败后游标仍可回退到兜底分支，避免栈溢出。
- **表达式与类型侧已解除**：`7416cfc` 将 `postfix`/`prefix` 改写为 `fix_list` 迭代模式后，表达式不再通过 `$.u('expr','postfix')`/`$.u('expr','prefix')` 左递归；本轮修复进一步把 `prefix` 的 `fix_list` 放到操作数之前并恢复 `primary` 别名；类型侧保持 `fix_type` 基础类型 + `fix_list` 后缀重复结构并修复 `array` 的 `'[' ']'` 分离 token 与 `auto_type` 优先级。成员访问/后缀自增/前缀一元/类型后缀可由共享规则表正常解析（由 `grammar/slang/test/expr.test.ts`、`grammar/slang/test/type.test.ts` 与 `driver/test/frontend.parse.test.ts` 覆盖）。
- **未修复（需作者决策，作者将自行处理）**：`stmt`/`block` 等其它左递归产生式本身仍无法匹配左递归形式（如部分嵌套语句/嵌套模块形式），只是不再无限递归；完整支持需要记忆化左递归算法或重写文法为迭代形式。`ParseStream` 类型因此新增 `index` 字段。

### AliasGrammar（$.a）

**签名**：`$.a(alias:string,rule:Grammar)`。**行为**：委托内层规则匹配，命中后把结果 `alias` 覆写为自身别名，供父级 SeqGrammar 以该键登记。持有内层规则的直接引用，不经规则表（二元表达式链因此可用）。

---

## parse/utils/factory.ts —— SFactory

### SFactory

**签名**：`new SFactory(logger:ParseLogger)`；`EntrySet(factory:SlangASTFactory)`；`Register(name,factory)`；`Build(data)`。**行为**：构造时注入 `ParseLogger`（本提交由无参构造改为外部注入，便于 driver 统一收集日志；各测试 helper 已适配）；`Build` 自入口递归构建，内部 `build` 闭包按 `result.name` 查表分发，未注册返回 `null`；入口未设置时记错误日志并 `flush()`（`process.exit(114514)` 为刻意设计）。`EntrySet/Register` 返回自身支持链式注册（各 `*_factory_register` 签名为 `Factory` 接口）。

---

## parse/utils/location.ts —— location()

### location(data:MatchResult):SourceLocation

**输入**：匹配结果树。**输出**：合并后的 `SourceLocation`；无 token 时返回 `{file:'',line:[],text:''}`。**行为**：深度优先收集树中全部 token（节点 `data` 优先，其次递归 `child`，再并 `token` 映射），以首个 token 位置为起点逐个 `merge`（按行号去重排序、同行文本后者覆盖）。**已由补丁重写**：旧实现读取旧模型字段 `index`，在新模型下必然抛 TypeError。

---

## parse/utils/tool.ts —— ParseTool 与 ToolError

### ParseTool

**签名**：`new ParseTool(token_list:Token[], logger:ParseLogger=new ParseLogger())`，实现 `ParseStream`。**行为**：`now` 读当前、`next` 返回当前并后移（补丁修复：此前 `++this.index` 先移后取，消耗记录错位一个 token）、`backup/restore/clean` 维护 `_backup` 栈。`logger` 可注入（本轮修复：`GrammarDriver` 注入 `ParseDriver` 创建的共享 `ParseLogger`，文法失配日志不再落到独立的默认 logger）。

**本轮修复**：`now_line()` 改为 `this.now()?.location ?? {file:'',line:[],text:''}`。此前在流末尾 `now()` 为 `undefined` 时调用 `now().location` 抛 TypeError，ParseDriver 解析到文件结束触发 `ToolError` 即崩溃（由 `utils/test/tool.test.ts` 与 `driver/test/frontend.parse.test.ts` 验证）。

### ToolError(tool,error:boolean)

**行为**：`error` 为真时经 `tool.logger.auto(ParseError(tool.now_line(), tool.now()?.value ?? ''))` 记录「无法解析的token」。

### 关联修复：TokenizerTool.now_line（`lex/tokenizer/util.ts`）

**行为**：不再在 `peek()==null` 时返回 `null`，改为返回 `this.code.split('\n')[this.line - 1] ?? null`。此前文件末尾 token 的 `location.text` 为 `null`，使 `parse/utils/location.ts` 的 `merge` 调用 `text.split('\n')` 崩溃；修复后末尾 token 位置携带所在行文本（`driver/test/frontend.parse.test.ts`、`lex/preprocessing/test/slib.test.ts` 覆盖）。

---

## parse/utils/logger.ts —— ParseLogger

- `error/warn/info/log(message)`：控制台输出，`error` 置位 `has_error`。
- `flush()`：有错误则 `process.exit(114514)`（刻意设计，可忽略）。
- `auto(diagnostic)`：按 `Diagnostic.level` 分派，并把 `SourceLocationToString(location)` 拼在消息尾部。

---

## 已知行为注意点

1. **CallGrammar 共享规则表 + 左递归活动保护**（引擎级，作者自行处理）：`CallGrammar.std` 使文法内 `$.u` 引用可用，但活动保护让左递归规则直接失败而不是展开，因此 `stmt`/`block` 的左侧自引用形式（部分嵌套语句/嵌套模块）仍无法解析；需要记忆化左递归或迭代化改写。表达式 `postfix`/`prefix` 与类型后缀 `fix_type`+`fix_list` 已改为迭代形式，不再受此限制。相关既有 `stmt`/`block` 测试保持 `test.skip`。
2. **表达式文法回溯开销**：十层二元优先级每层对每个运算符备选都重新解析左操作数，且所有备选都带 `no_operation` 可选段；真实驱动解析表达式仍可能存在指数级回溯，嵌套表达式（例如下标中的子表达式）开销会相乘，属文法结构问题，建议后续合并运算符集合或缓存。本轮据此避免在单元测试中构造深层嵌套表达式用例。
3. **ParseTool.logger 已支持注入共享**：`ParseTool` 构造可选注入 `ParseLogger`（缺省仍为独立 `new ParseLogger()`），`ParseDriver` 的 `GrammarDriver` 现把 driver 的 `ParseLogger` 注入 `ParseTool`，文法失配日志与工厂日志汇总到同一 logger。`ParseDriver` 本身仍未调用 `flush()`。
4. 测试侧 `TestStream`（各 test/helper.ts）已实现与 `ParseTool` 一致的游标语义与 `index` 字段，且 `now_line` 对流末尾做了空位置兜底。
