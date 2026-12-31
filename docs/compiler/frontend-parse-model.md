# 编译器前端 · 解析数据契约与工具层

- 模块路径：`compiler/src/core/frontend/parse`（`model.ts` 与 `utils/`）
- 职责：定义解析管线的公共数据契约（`MatchResult`/`Grammar`/`ParseStream`/`Factory`/`ASTFactory`），并提供组合子语法引擎、AST 工厂调度器、源码位置合并、解析日志器与 token 流游标。
- 签名照抄自源码；`Token = { type, value, location }` 来自 `lex/tokenizer/model.ts`，`SourceLocation = { file, line:number[], text }` 来自 `core/infrastructure/logger.ts`。
- 本文档对应已提交 HEAD（93bbd18）+ `cr_workspace/fix.patch` 之后的状态；文中「已知缺陷」小节记录引擎级、需作者决策的问题。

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

**输入**：无。**输出/行为**：token 流游标抽象——`now/next/peek` 读游标及后继，`backup/restore/clean` 为备份栈的压栈/回退/弹栈不回退，`now_line` 取当前 token 位置，`logger` 供失配报错。实现见 `ParseTool`（生产）与各测试目录 `TestStream`。

### Factory（接口）

```ts
export interface Factory{
    EntrySet(factory:ASTFactory):Factory
    Register(name:string,factory:ASTFactory):Factory
    Build(data:MatchResult):ASTNode|null
}
```

**行为**：`EntrySet` 设定构建入口；`Register` 登记「语法名 → 工厂」；`Build` 自入口递归构建，子结果按其 `name` 分发到已注册工厂，未注册名返回 `null`。

---

## parse/utils/grammar.ts —— 组合子语法引擎

### 自由函数 match（内部）

**输入**：`GrammarParam` 与 `ParseStream`。**行为**：对象参数委托其 `match`；字符串按 token 值比较、枚举按 token 类型比较，命中则 `tool.next()` 消耗并返回该 Token。流末尾（`now()==undefined`）一律返回 `null`（补丁修复：此前在流末尾读 `now().value` 抛 TypeError）。

### TokenGrammar（$.t）

**签名**：`$.t(name:string,data:TokenType|string)`。**行为**：匹配单个 token，产出 `{name, alias:name, data:token}`；失配时按 `error` 记录日志。

### SeqGrammar（$.s）

**签名**：`$.s(name:string,...rules:GrammarParam[])`。**行为**：按序匹配全部子规则；任一失配则 `restore` 游标、按 `error` 记录并返回 `null`。成功时构建结果：带 token 的子结果进 `token` 映射（`name`+`alias` 双键；若 `alias` 不同于 `name`，同时把该结果节点登记进 `child` 映射的 `alias` 键，补丁修复：否则别名捕获的裸 token 无法被工厂 `build`），复合子结果进 `child` 映射（`name`+`alias` 双键），返回 `{name, alias:name, data:null, token, child}`（补丁修复：此前成功也返回 `null`，整层语法恒失败）。

### OrGrammar（$.o）

**签名**：`$.o(name:string,...rules:Grammar[])`。**行为**：按序尝试备选，首个成功者即返回（不回溯择优）；返回前把命中结果 `alias` 覆写为自身 `name`。尝试前将直接子规则 `error` 置 false（抑制失配日志）。全部失配时恢复游标并返回 `null`。注意：备选顺序即优先级，长分支被短分支遮蔽时短分支胜出（见类型层缺陷）。

### OptionalGrammar（$.c）

**签名**：`$.c(name:string,...rules:GrammarParam[])`，继承 `SeqGrammar`。**行为**：整体失配时返回空节点 `{name, alias:name, data:null, 空映射}`（truthy），因此「可选段恒存在」，消费方须用 `has_child` 判空。

### RepeatGrammar（$.r）

**签名**：`$.r(name:string,...rules:Grammar[])`，继承 `SeqGrammar`。**行为**：循环匹配至失配，迭代项以索引键 `'0'/'1'/...` 与名称/别名键登记；零次匹配返回空节点（truthy）。补丁修复：单对象规则时直接匹配内层规则（迭代项不再被同名 wrapper 包裹，且不再发生按名键互相覆盖）。

### WhileGrammar（$.w）

**签名**：`$.w(name:string,data:Grammar,split:GrammarParam)`。**行为**：`data (split data)*`；首项失配返回空节点，首项成功后循环消耗分隔符与后续项；项以索引键+名称/别名键登记，token 项与复合项都进 `child`。分隔符后项失配则整体返回 `null`。

### CallGrammar（$.u）

**签名**：`$.u(name:string,rule_name:string)`；`set_rule(name,rule)` 登记规则。**行为**：按 `rule_name` 查表调用，命中后把结果 `alias` 覆写为自身 `name`。

**已知缺陷（引擎级，需作者决策，见审查报告）**：`rule_list` 是实例私有 Map，`$.u` 在文法声明期创建的每个实例各持空表——只有被 `*_rule_register` 直接注册的根实例能解析规则，文法内部相互引用（`$.u('type','type')`、`$.u('stmt','stmt')`、`$.u('children','block')` 等）恒返回 `null`。若改为共享规则表，又因 postfix/prefix/stmt/type 存在经 $.u 的左递归而无终止手段（栈溢出），需要引入带记忆化的左递归处理或改文法为直接嵌入/右递归。

### AliasGrammar（$.a）

**签名**：`$.a(alias:string,rule:Grammar)`。**行为**：委托内层规则匹配，命中后把结果 `alias` 覆写为自身别名，供父级 SeqGrammar 以该键登记。持有内层规则的直接引用，不经规则表（二元表达式链因此可用）。

---

## parse/utils/factory.ts —— SFactory

### SFactory

**签名**：`new SFactory()`；`EntrySet(factory:SlangASTFactory)`；`Register(name,factory)`；`Build(data)`。**行为**：`Build` 自入口递归构建，内部 `build` 闭包按 `result.name` 查表分发，未注册返回 `null`；入口未设置时记错误日志并 `flush()`（`process.exit(114514)` 为刻意设计）。`EntrySet/Register` 返回自身支持链式注册（本提交由 `SlangFactory` 更名，各 `*_factory_register` 签名改为 `Factory` 接口）。

---

## parse/utils/location.ts —— location()

### location(data:MatchResult):SourceLocation

**输入**：匹配结果树。**输出**：合并后的 `SourceLocation`；无 token 时返回 `{file:'',line:[],text:''}`。**行为**：深度优先收集树中全部 token（节点 `data` 优先，其次递归 `child`，再并 `token` 映射），以首个 token 位置为起点逐个 `merge`（按行号去重排序、同行文本后者覆盖）。**已由补丁重写**：旧实现读取旧模型字段 `index`，在新模型下必然抛 TypeError。

---

## parse/utils/tool.ts —— ParseTool 与 ToolError

### ParseTool

**签名**：`new ParseTool(token_list:Token[])`，实现 `ParseStream`。**行为**：`now` 读当前、`next` 返回当前并后移（补丁修复：此前 `++this.index` 先移后取，消耗记录错位一个 token）、`backup/restore/clean` 维护 `_backup` 栈。

### ToolError(tool,error:boolean)

**行为**：`error` 为真时经 `tool.logger.auto(ParseError(tool.now_line(), tool.now()?.value ?? ''))` 记录「无法解析的token」（补丁修复：流末尾 `now()` 为 undefined 时的崩溃）。

---

## parse/utils/logger.ts —— ParseLogger

- `error/warn/info/log(message)`：控制台输出，`error` 置位 `has_error`。
- `flush()`：有错误则 `process.exit(114514)`（刻意设计，可忽略）。
- `auto(diagnostic)`：按 `Diagnostic.level` 分派，并把 `SourceLocationToString(location)` 拼在消息尾部。

---

## 已知行为注意点

1. **CallGrammar 规则表未共享 + 左递归无终止**（引擎级）：见上文 CallGrammar 小节与审查报告。当前后果：文法内部经 `$.u` 的相互引用全部失效，依赖它的产生式（`var_decl` 的类型、`list/try/lock/if/while/for` 的子语句、模块 children、调用后缀 `arg`、泛型实参等）在真实 token 流上无法完整解析。
2. **类型后缀文法被遮蔽**（文法级）：`TypeGrammar` 有序选择中 `number_type`/`boolean_type`/`void_type` 位于 `pointer_type`/`ref_type`/`array_type` 之前，`number *`/`number &`/`number []` 在顶层恒命中基础类型分支，后缀操作符被遗留。需把后缀形式改写为不回指自身的基础类型+循环折叠（涉及工厂折叠逻辑），归作者决策。
3. `stmt` 的 `stmt_data` 内含 `$.u('stmt','stmt')` 自引用，配合缺陷 1 目前恒失败；`stmt_line` 的其他分支不受影响。
4. 测试侧 `TestStream`（各 test/helper.ts）已实现与 `ParseTool` 一致的游标语义，且 `now_line` 对流末尾做了空位置兜底。
