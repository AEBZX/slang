# 编译器前端 · 解析数据契约与工具层

- 模块路径：`compiler/src/core/frontend/parse`（`model.ts` 与 `utils/`）
- 职责：定义解析管线的公共数据契约（`MatchResult`/`Grammar`/`ParseStream`/`Factory`/`ASTFactory`），并提供组合子语法引擎、AST 工厂调度器、源码位置合并、解析日志器与 token 流游标。
- 签名照抄自源码；`Token = { type, value, location }` 来自 `lex/tokenizer/model.ts`，`SourceLocation = { file, line:number[], text }` 来自 `core/infrastructure/logger.ts`。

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

- `name` 是产生该结果的语法名（工厂分发 `SFactory.Build` 的键）；`alias` 是父级登记子结果时使用的别名键（`OrGrammar`/`CallGrammar`/`AliasGrammar` 会覆写它）。
- `data` 非 null 表示该结果直接对应一个 token（`TokenGrammar` 产物），此时 `token`/`child` 为空映射。
- `token` 收纳子级中带 token 的结果：键为子结果 `name` 与 `alias` 各一条。
- `child` 收纳子级中不带 token 的复合结果：键为子结果 `name` 与 `alias` 各一条，因此同名子结果互相覆盖、只有最后一个可按名取到。
- `RepeatGrammar`/`WhileGrammar` 的结果额外以 `'0'/'1'/...` 索引键逐项登记；`RepeatGrammar` 的迭代项是内层规则结果本身。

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
    error_suppressed?:boolean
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

**输入**：无。**输出/行为**：token 流游标抽象——`index` 为当前游标位置（供 `CallGrammar` 活动保护按 `rule_name:index` 建键），`error_suppressed` 为可选的错误日志抑制标记（为真时 `ToolError` 不记录日志），`now/next/peek` 读游标及后继，`backup/restore/clean` 为备份栈的压栈/回退/弹栈不回退，`now_line` 取当前 token 位置，`logger` 供失配报错。实现见 `ParseTool`。

### Factory（接口）

```ts
export interface Factory{
    EntrySet(factory:ASTFactory):Factory
    Register(name:string,factory:ASTFactory):Factory
    Build(data:MatchResult):ASTNode|null
}
```

**行为**：`EntrySet` 设定构建入口；`Register` 登记「语法名 → 工厂」；`Build` 自入口递归构建，子结果按其 `name` 分发到已注册工厂，未注册名返回 `null`。

### ParseResult（类型）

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

**输入**：`GrammarParam` 与 `ParseStream`。**行为**：对象参数委托其 `match`；字符串按 token 值比较、枚举按 token 类型比较，命中则 `tool.next()` 消耗并返回该 Token；流末尾（`now()==null`）返回 `null`。

### TokenGrammar（$.t）

**签名**：`$.t(name:string,data:TokenType|string)`。**行为**：匹配单个 token，产出 `{name, alias:name, data:token}`；失配时按 `error` 记录日志并返回 `null`。

### SeqGrammar（$.s）

**签名**：`$.s(name:string,...rules:GrammarParam[])`。**行为**：按序匹配全部子规则；任一失配则 `restore` 游标、按 `error` 记录并返回 `null`。成功时构建结果：带 token 的子结果进 `token` 映射（`name`+`alias` 双键；若 `alias` 与 `name` 不同，同时把该结果节点登记到 `child` 映射的 `alias` 键），不带 token 的复合子结果进 `child` 映射（`name`+`alias` 双键）；返回 `{name, alias:name, data:null, token, child}`。

### OrGrammar（$.o）

**签名**：`$.o(name:string,...rules:Grammar[])`。**行为**：按声明顺序依次尝试备选，首个成功者即返回并把命中结果 `alias` 覆写为当前产生式的 `name`。备选尝试期间通过 `SuppressError` 抑制错误日志（不修改子规则的 `error` 字段）；全部失配时恢复游标、按自身 `error` 经 `ToolError` 记录并返回 `null`。

### OptionalGrammar（$.c）

**签名**：`$.c(name:string,...rules:GrammarParam[])`，继承 `SeqGrammar`。**行为**：匹配期间通过 `SuppressError` 抑制错误日志；成功时清理自身备份并返回匹配结果；整体失配时回滚游标并返回空节点 `{name, alias:name, data:null, 空映射}`（truthy）；因此「可选段恒存在」，消费方用 `has_child` 判空。

### RepeatGrammar（$.r）

**签名**：`$.r(name:string,...rules:Grammar[])`，继承 `SeqGrammar`。**行为**：在错误抑制下循环匹配至失配，每轮尝试失败不记录日志；迭代项以索引键 `'0'/'1'/...` 与名称/别名键登记，循环结束清理备份；零次匹配返回空节点（truthy）。单对象规则时直接匹配该对象（迭代项为内层规则结果本身）。

### WhileGrammar（$.w）

**签名**：`$.w(name:string,data:Grammar,split:GrammarParam)`。**行为**：`data (split data)*`；首项与分隔符检查在错误抑制下进行，首项失配返回空节点，分隔符失配时清理备份并返回已收集结果；分隔符命中后的项在错误抑制下匹配，失配时回滚游标、按自身 `error` 经 `ToolError` 记录并返回 `null`，命中则登记后继续循环。复合项以索引键+名称/别名键登记进 `child`，裸 token 项只以 `'0'/'1'/...` 键登记进结果的 `token` 映射（不写名称/别名键）。

### CallGrammar（$.u）

**签名**：`$.u(name:string,rule_name:string)`；`set_rule(name,rule)` 登记规则并返回自身；`static std:CallGrammar|null`。

**行为**：`match(tool)` 在 `CallGrammar.std != null` 时使用 `CallGrammar.std.rule_list` 作为规则表，否则使用实例自身的 `rule_list`；按 `rule_name` 查表，未找到直接返回 `null`。为避免同一位置重入，按 `ParseStream` 维护活动键集合：键为 `` `${rule_name}:${tool.index}` ``，已存在时返回 `null`；匹配期间加入键，`finally` 中删除。规则匹配成功后把结果 `alias` 覆写为当前 CallGrammar 的 `name`。

### AliasGrammar（$.a）

**签名**：`$.a(alias:string,rule:Grammar)`。**行为**：委托内层规则匹配，命中后把结果 `alias` 覆写为自身别名，供父级 SeqGrammar 以该键登记；持有内层规则的直接引用，不经规则表。

---

## parse/utils/factory.ts —— SFactory

### SFactory

**签名**：`new SFactory(logger:ParseLogger)`；`EntrySet(factory:SlangASTFactory)`；`Register(name,factory)`；`Build(data)`。

**行为**：构造时注入 `ParseLogger`；`EntrySet/Register` 返回自身支持链式注册。`Build(data)` 在未设置入口时记录错误日志并调用 `flush()` 后返回 `null`；已设置入口时自入口递归构建，内部 `build(result)` 对 `null` 返回 `null`，按 `result.name` 查表分发到已注册工厂，未注册名返回 `null`。

---

## parse/utils/location.ts —— location()

### location(data:MatchResult):SourceLocation

**输入**：匹配结果树。**输出**：合并后的 `SourceLocation`；无 token 时返回 `{file:'',line:[],text:''}`。**行为**：深度优先收集树中全部 token（节点 `data` 非空时直接收集，否则递归 `child` 映射，再并入 `token` 映射），以首个 token 位置为起点逐个 `merge`（按行号去重排序、同行文本后者覆盖）。

---

## parse/utils/tool.ts —— ParseTool、ToolError 与 SuppressError

### ParseTool

**签名**：`new ParseTool(token_list:Token[], logger:ParseLogger=new ParseLogger())`，实现 `ParseStream`。

**行为**：`now` 返回 `token_list[index]`；`next` 返回当前 token 后令 `index` 自增；`peek` 返回下一个 token；`backup/restore/clean` 维护 `_backup` 索引栈；`now_line()` 返回 `this.now()?.location ?? {file:'',line:[],text:''}`；`error_suppressed` 初始为 `false`；`logger` 为构造时注入的实例。

### ToolError(tool,error:boolean)

**行为**：`error` 为真且 `tool.error_suppressed` 不为真时，经 `tool.logger.auto(ParseError(tool.now_line(), tool.now()?.value ?? ''))` 记录「无法解析的token」。

### SuppressError(tool,func)

**签名**：`export function SuppressError<T>(tool:ParseStream,func:()=>T):T`。

**输入**：`tool` 为解析流，`func` 为待执行的匹配回调。**输出**：`func()` 的返回值。**行为**：保存 `tool.error_suppressed` 原值（缺省按 `false`），匹配期间将其置为 `true`，在 `finally` 中恢复原值；用于在被试探/回溯的分支中屏蔽失配错误日志。

---

## parse/utils/logger.ts —— ParseLogger

- `error/warn/info/log(message)`：控制台输出 `LEVELS` 前缀消息，`error` 置位 `has_error`。
- `flush()`：存在错误时调用 `process.exit(114514)`。
- `auto(diagnostic)`：按 `Diagnostic.level` 分派到对应输出方法，并把 `SourceLocationToString(location)` 拼在消息尾部。

### ParseError(location,str):Diagnostic

**行为**：返回 `{location, level:'error', message:'无法解析的token:' + str}`。
