# 编译器前端 · 解析数据契约与工具层

- 模块路径：`compiler/src/core/frontend/parse`（`model.ts` 与 `utils/`）
- 职责：定义解析管线的公共数据契约（`MatchResult`/`Grammar`/`ParseStream`/`Factory`/`ASTFactory`），并提供组合子语法引擎、AST 工厂调度器、源码位置合并、解析日志器与 token 流游标。
- 签名照抄自源码；`Token = { type, value, location }` 来自 `lex/tokenizer/model.ts`，`SourceLocation = { file, line:number[], text }` 来自 `core/infrastructure/logger.ts`。

---

## parse/model.ts —— 解析管线公共契约

### ASTFactory / SlangASTFactory（类型）

```ts
export type ASTFactory=(data:MatchResult,logger:ParseLogger,build:(result:MatchResult)=>ASTNode|null)=>ASTNode|null
export type SlangASTFactory=(data:MatchResult,logger:ParseLogger,build:(result:MatchResult)=>SlangASTNode|null)=>SlangASTNode|null
```

**输入**：`data` —— 语法层产出的 `MatchResult`；`logger` —— 解析日志器；`build` —— 调度器注入的递归构建回调。**输出**：AST 节点或 `null`。**行为**：单个「语法名 → 节点」转换函数的形状；`SlangASTFactory` 为 Slang 特化版。

### MatchResult（类型）

```ts
export type MatchResult={
    readonly name:string
    //按顺序访问
    readonly index:(Token|MatchResult)[]
    //按名字访问
    readonly key:Map<string,MatchResult>
}|null
```

**输入**：无。**输出**：匹配结果树，或 `null` 表示整体失败。**行为**：`name` 是产生该结果的语法名（工厂分发的键；`Token` 没有 `name`）；`index` 按规则出现顺序排列，元素为被消耗的 `Token`（字面量/标识符等也占位）或子语法递归产出的 `MatchResult`；`key` 按名字访问子结果，**键是子匹配结果自身的 `name`**（引擎以 `key.set(result.name, result)` 登记），故字面量 token 不会进 `key`，同名子结果互相覆盖、只有最后一个可按名取到。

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

**输入**：无。**输出/行为**：一条规则的三种形态——token 类型（数字）、字面量（字符串）、子语法（对象）；`Grammar` 为组合子公共接口：`name` 命名结果，`rules` 规则列表，`error` 控制失配是否报错，`match` 在 `ParseStream` 上执行匹配。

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

**输入**：无。**输出/行为**：token 流游标抽象——`now/next/peek` 读游标及后继，`backup/restore/clean` 为备份栈的压栈/弹栈回退/弹栈不回退，`now_line` 取当前 token 位置，`logger` 供失配报错。实现见 `ParseTool`。

### Factory（接口）

```ts
export interface Factory{
    EntrySet(factory:ASTFactory):Factory
    Register(name:string,factory:ASTFactory):Factory
    Build(data:MatchResult):ASTNode|null
}
```

**输出/行为**：调度器契约——注册入口、按名注册子工厂、从 `MatchResult` 树构建 AST。实现见 `SlangFactory`。

---

## parse/utils/grammar.ts —— 组合子语法引擎

### match（模块内私有函数，非导出）

```ts
function match(tool:ParseStream,rule:GrammarParam,index:(Token|MatchResult)[],key:Map<string,MatchResult>,error:boolean):boolean
```

**输入**：`tool` 游标；`rule` 单条规则；`index`/`key` 结果容器；`error` 报错开关。**输出**：`boolean`——本条规则是否匹配成功。**行为**：字符串规则比较 `now()?.value`，数字规则比较 `now()?.type`（流末尾 `now()` 为 `undefined`，按失配处理，不崩溃）；字面量/类型失配时 `ToolError` 报错并 `restore()` 回退后返回 `false`；对象规则调用子语法 `rule.match(tool)`：返回 `null` 时 `tool.restore()` 弹掉序列自身的备份后返回 `false`（子语法已自行报错，不重复报错），返回结果则 `index.push(result)` 且 `key.set(result.name, result)`。

### SeqGrammar（类）

```ts
export class SeqGrammar implements Grammar{
    rules: GrammarParam[]
    constructor(public name:string,...rules:GrammarParam[]) { this.rules=rules }
    error: boolean=true
    match(tool: ParseStream): MatchResult {
        tool.backup()
        let index:(Token|MatchResult)[]=[]
        const key=new Map<string,MatchResult>()
        for(const rule of this.rules)
            if(!match(tool,rule,index,key,this.error))
                return null
        tool.clean()
        return {name:this.name,index,key}
    }
}
```

**输入**：`name` 与任意条规则。**输出**：全部规则匹配成功 → `{ name, index, key }`；任一规则失配 → `null`（快败语义，供 OrGrammar 换分支、RepeatGrammar 终止）。**行为**：`backup()` 后按顺序逐条匹配；字面量失配时报错并回退；对象规则失配时由 `match` 统一回退；序列原子——一处失配即整体失败，不做部分结果。全部成功时 `clean()` 弹备份返回。

### OrGrammar（类）

```ts
export class OrGrammar implements Grammar{
    rules: Grammar[]
    constructor(public name:string,...rules:Grammar[]) { this.rules=rules }
    error:boolean=true
    match(tool: ParseStream): MatchResult {
        tool.backup()
        for(const rule of this.rules){
            const match=SuppressToolError(()=>rule.match(tool))
            if(match){
                tool.clean()
                return match
            }
        }
        ToolError(tool,this.error)
        tool.restore()
        return null
    }
}
```

**输入**：`name` 与任意条 `Grammar` 分支。**输出**：命中时返回**第一个**成功分支的 `MatchResult`（**不另包一层**，直接沿用分支自身的 name/index/key）；全部失败返回 `null`。**行为**：`backup()` 后逐分支尝试；每个分支的匹配包裹在 `SuppressToolError` 中——分支尝试（含嵌套子语法）期间 `ToolError` 全部静默，**不改写任何共享语法对象的 `error` 字段**（本轮补丁：替代旧版原地置 `error=false` 的共享可变状态做法）；命中即 `clean()` 返回，全部失败则在屏蔽结束后 `ToolError`（顶层失败仍报且只报一次）+`restore()`+`null`（流末尾无 token 时静默）。

### OptionalGrammar（类，继承 SeqGrammar）

```ts
export class OptionalGrammar extends SeqGrammar{
    constructor(name:string,...rules:GrammarParam[]) { super(name,...rules) }
    match(tool: ParseStream): MatchResult {
        const match=super.match(tool)
        if(match) return match
        return {name:'',index:[],key:new Map()}
    }
}
```

**输入/输出**：同 `SeqGrammar`。**行为**：内层序列成功 → 透传其结果（携带自身 `name`，如 `$.c('value',...)` 成功返回 `name:'value'`，其 `index[0]` 是 `'='` 子序列、`index[1]` 起才是捕获内容）；失配 → 返回 `{name:'',index:[],key}` 空结果（恒 truthy，不消耗 token）。消费方以 `key.has(段名)` 判定可选段是否真的命中——空结果的 `name` 为空串，不会污染父级 `key`。

### RepeatGrammar（类，继承 SeqGrammar）

```ts
export class RepeatGrammar extends SeqGrammar{
    constructor(public name:string,...rules:Grammar[]) { super(name,...rules) }
    match(tool: ParseStream): MatchResult {
        tool.backup()
        let index:(Token|MatchResult)[]=[]
        const key=new Map<string,MatchResult>()
        while(true){
            const match=super.match(tool)
            if(!match){
                tool.clean()
                return {name:this.name,index,key}
            }
            index.push(match)
            key.set(match.name,match)
        }
    }
}
```

**输入**：`name` 与任意条 `Grammar`。**输出**：恒返回 `{ name, index, key }`（可为空 `index`）。**行为**：循环 `super.match()`，子规则失配（返回 `null`）即终止并返回已积累结果；子规则每次都必须至少消耗一个 token，否则死循环（调用方需保证规则非零宽）。同名子结果在 `key` 中只保留最后一个，完整序列走 `index`。

### WhileGrammar（类）

```ts
export class WhileGrammar implements Grammar{
    constructor(public name:string,public data:Grammar,public split:Grammar) {}
    rules: GrammarParam[]=[]
    error: boolean=true
    match(tool: ParseStream): MatchResult { /* data (split data)* 循环 */ }
}
```

**输入**：`name`；`data` 重复单元；`split` 分隔符。**输出**：至少一项时返回聚合 `{ name, index, key }`；零项（首个 data 即失败，已由 data 自行 `restore()`，此处 `tool.restore()` 弹自身备份）返回空 `index` 的 match（truthy，不报错）；分隔符之后 data 失败（逗号悬空）时报错、`restore()` 并返回 `null`。**行为**：`rules` 恒为空数组（仅为满足接口）；`key.set(match.name, match)` 同名覆盖，完整序列只能走 `index`。

### ChainGrammar（类）

```ts
export class ChainGrammar implements Grammar{
    constructor(public name:string,public base:Grammar,public ops:Grammar[]) {}
    rules: GrammarParam[]=[]
    error: boolean=true
    match(tool: ParseStream): MatchResult {
        /* base 命中后循环尝试 ops，命中则把当前结果嵌套为 {name:op结果名, index:[当前结果,...op.index], key:op.key} */
    }
}
```

**输入**：`name`（仅占位，结果沿用 base/op 结果自身的 name）；`base` 基础语法；`ops` 后缀算子语法列表（**不含**基础项，只含算子与其操作数）。**输出**：无算子命中 → 直接透传 base 的结果；有算子命中 → 按算子命中顺序从右向左嵌套（最后命中的算子是最外层节点）。**行为**：等价改写左递归产生式（如 `Postfix = Postfix '++' | Primary`）为循环形式，同时**保持与左递归版本完全一致的 MatchResult 嵌套形状**，工厂无需改动；每轮先 `backup`，算子全部失配或零宽命中（`now()` 引用未变）即收尾弹出；base 失配时 `restore()` 返回 `null`。

### LazyGrammar（导出函数）

```ts
export function LazyGrammar(get:()=>Grammar):Grammar
```

**输入**：返回语法对象的闭包。**输出**：实现 `Grammar` 的惰性包装（`name:''`、`rules:[]`、`error:false`）。**行为**：`match` 时才调用 `get()` 构建内部语法并委托匹配。语法文件间存在相互递归（如 `ExprGrammar→LambdaExpGrammar→StmtGrammar→ExprGrammar`），若在构造期直接互相调用会无限递归爆栈；**所有递归引用（含跨文件）一律写作 `LazyGrammar(()=>XxxGrammar())`**，把构建推迟到匹配期，构建深度由输入嵌套度决定。

### $（常量组合子表）

```ts
export const $={
    s:(name:string,...rules:GrammarParam[])=>new SeqGrammar(name,...rules),
    o:(name:string,...rules:Grammar[])=>new OrGrammar(name,...rules),
    c:(name:string,...rules:GrammarParam[])=>new OptionalGrammar(name,...rules),
    r:(name:string,...rules:Grammar[])=>new RepeatGrammar(name,...rules),
    w:(name:string,data:Grammar,split:Grammar)=>new WhileGrammar(name,data,split)
}
```

**输出/行为**：`s`=序列、`o`=或、`c`=可选、`r`=重复、`w`=带分隔符重复的速记工厂；`grammar/slang/` 全部经它构造。

---

## parse/utils/factory.ts —— SlangFactory 工厂调度器

### SlangFactory（类）

```ts
export class SlangFactory implements Factory{
    private readonly logger:ParseLogger
    private entry:SlangASTFactory|null=null
    private build:Map<string,SlangASTFactory>
    constructor() { /* logger、build 表初始化；logger 被 new 两次，第二次覆盖第一次（无害冗余） */ }
    EntrySet(factory:SlangASTFactory):SlangFactory{ this.entry=factory; return this }
    Register(name:string,factory:SlangASTFactory):SlangFactory{ this.build.set(name,factory); return this }
    Build(data:MatchResult):SlangASTNode|null{
        if(this.entry==null){
            this.logger.error('没有注册入口')
            this.logger.flush()
            return null
        }
        const build=(result:MatchResult)=>{
            if(result==null)return null
            const factory:SlangASTFactory | undefined=this.build.get(result?.name)
            if(factory==undefined) return null
            return factory(result,this.logger,build)
        }
        return this.entry(data,this.logger,build)
    }
}
```

**输入**：构造无参；`EntrySet` 入口工厂；`Register` 语法名+工厂；`Build` 根 `MatchResult`。**输出**：`Build` 返回 `SlangASTNode|null`。**行为**：`EntrySet`/`Register` 写入口与注册表并返回 `this` 链式调用，**同名 Register 后注册覆盖先注册**。`Build`：入口未注册时 `error('没有注册入口')` + `flush()`（若该 logger 已记录过 error 则触发 `process.exit(114514)`，项目约定为刻意行为）并返回 `null`；否则定义递归回调 `build(result)`——`result==null` 得 `null`；**按 `result.name` 查注册表，未注册名（含空名）一律 `null`**（`Token` 无 `name` 字段，把 token 传入 `build` 同样得 `null`）；命中则 `factory(result, logger, build)` 递归转换；最后以 `entry(data, logger, build)` 完成整树构建。

---

## parse/utils/location.ts —— 源码位置合并

### location（导出函数）

```ts
export function location(data:MatchResult):SourceLocation{
    if(data==null)return {line:[],text:'',file:''}
    let _location:SourceLocation
    if('name' in data.index[0]!)_location=location(data.index[0])
    else _location=data.index[0]!.location
    for(const i of data.index){
        if(i==null)continue
        if('name' in i)_location=merge(_location,location(i))
        else _location=merge(_location,i.location)
    }
    return _location
}
```

**输入**：任意 `MatchResult`（可为 null）。**输出**：合并后的 `SourceLocation`；`data==null` 时返回 `{ line:[], text:'', file:'' }`。**行为**：首元素是 `MatchResult`（`'name' in` 为真）则递归取位置，是 `Token` 则取其 `location`；随后遍历 `index` 逐项合并（**遍历包含首元素**，首元素与自身合并一次，结果不变）。模块内私有 `merge(loc1, loc2)`：两侧 `text` 按换行符拆行，以行号为键建映射（**同一行号 loc2 覆盖 loc1**），行号升序排序后按行号顺序重组 `text`；`file` 恒取 loc1，loc2 的 file 被忽略；行号数组与文本行数不对齐时多余文本行被丢弃。

整体效果：多 token / 嵌套 match 的行号取并集升序，文本按行号顺序拼接——token `a`(行1)、`=`(行2)、`1`(行3) 合并为 `line=[1,2,3]`、`text` 为三行拼接。

---

## parse/utils/logger.ts —— 解析日志器

### ParseLogger（类）

```ts
export class ParseLogger implements Logger{
    private has_error: boolean = false
    error(message: string) / warn(message: string) / info(message: string) / log(message: string)
    flush()
    auto(message: Diagnostic)
}
```

**输入**：各级方法收字符串，`auto` 收 `Diagnostic`。**输出/行为**：四个级别方法 `console.log` 输出 `LEVELS` ANSI 彩色前缀 + 消息，`error` 额外把 `has_error` 置真；`flush()` 在 `has_error` 为真时执行 `process.exit(114514)`（**项目约定该退出码为刻意行为，可忽略**），否则空操作；`auto` 按 `message.level` 分派到对应级别方法，消息后拼接 `'在' + SourceLocationToString(location)`。

### ParseError（导出函数）

```ts
export function ParseError(location:SourceLocation,str:string):Diagnostic{
    return { location, level:'error', message:`无法解析的token:${str}` }
}
```

**输入**：失配位置与 token 文本。**输出**：`Diagnostic`。**行为**：构造 error 级诊断，消息为「无法解析的token:<原文>」，由 `ToolError` 经 `logger.auto` 输出。

---

## parse/utils/tool.ts —— token 流游标

### ParseTool（类）

```ts
export class ParseTool implements ParseStream{
    token_list:Token[]
    index:number=0
    _backup:number[]=[]
    constructor(token_list:Token[]) { this.token_list=token_list }
    logger:ParseLogger=new ParseLogger()
    now_line(): SourceLocation { return this.now().location }
    now(): Token { return this.token_list[this.index] }
    next(): Token { return this.token_list[++this.index] }
    peek(): Token { return this.token_list[this.index + 1] }
    backup(): void { this._backup.push(this.index) }
    restore(): void { if (this._backup.length > 0) this.index = this._backup.pop()! }
    clean(): void { if(this._backup.length>0) this._backup.pop() }
}
```

**输入**：构造收 token 数组。**输出**：`ParseStream` 实现。**行为**：`now()`/`peek()` 取当前位置/后继（越界返回 `undefined`，类型标注撒谎）；`next()` **先取值后自增**（`token_list[index++]`，本轮补丁修复：此前为先增后取，与引擎 `index.push(tool.next())` 的「返回当前 token」语义相反，会错存 token 并一次跳过两个游标位）；`backup()` 压栈、`restore()` 弹栈并回退、`clean()` 仅弹栈，空栈时均静默忽略；`logger` 为自带 `ParseLogger`。

### ToolError（导出函数）

```ts
let suppress_depth=0
export function SuppressToolError<T>(attempt:()=>T):T{ /* 执行 attempt 并在其间压栈屏蔽 ToolError */ }
export function ToolError(tool:ParseStream,error:boolean){
    if(!error||suppress_depth>0||tool.now()==null)return
    tool.logger.auto(ParseError(tool.now_line(),tool.now().value))
}
```

**输入**：`tool` 游标、`error` 开关。**输出**：无。**行为**：开关为真、且不在 `SuppressToolError` 屏蔽期内、且流末尾仍有 token 可指向时，以当前位置与 token 文本构造 `ParseError` 并经 `logger.auto` 输出，否则静默。`SuppressToolError(attempt)` 在 `attempt` 执行期间把报错压栈屏蔽（可嵌套），`OrGrammar` 尝试分支、`ChainGrammar` 尝试算子时使用——替代旧版原地改写分支 `error` 字段的做法，不再产生共享可变状态（本轮补丁）。

## 已知行为注意点

以下为对当前实现的客观记录（2026-12 审查轮更新）：

1. **已修复（本轮补丁）**：OrGrammar 旧版以 `{...rule}` 展开分支丢失原型 `match`，中途一版又原地改写分支 `error` 字段（共享可变状态）；现改为 `SuppressToolError` 回溯屏蔽，不再触碰分支对象。
2. **已修复（本轮补丁）**：SeqGrammar 失配现返回 `null`（快败），不再产出部分结果；OrGrammar 分支选择与 RepeatGrammar 终止均依赖该语义。
3. **已修复（本轮补丁）**：对象规则/WhileGrammar 初始 data 失配时会 `tool.restore()` 弹掉自身备份，不再泄漏备份栈（回归测试见 `utils/test/grammar.test.ts` 的“不残留backup”用例）。
4. **已修复（本轮补丁）**：RepeatGrammar 依赖子规则返回 `null` 终止，已可正常结束。
5. **已更正（本轮审查）**：早前记录的「location() 对空 index 崩溃」与提交代码不符——`location.ts` 对 `data==null||data.index.length==0` 有早返回守卫，且 `utils/test/location.test.ts` 已有「空match」「嵌套空index」两条用例覆盖，空 `index` 的 match 流经 `location()` 是安全的。
6. **已修复（本轮补丁）**：`ParseTool.next()` 改为先取值后自增，与 `TestStream` 及引擎「返回当前 token」语义一致（回归测试见 `utils/test/tool.test.ts`）。
7. **key 同名覆盖**：`key.set(result.name, result)` 以子结果自身 `name` 为键，同名子项只有最后一个可按名取到，完整序列只能走 `index`。
8. **Build 失败路径会退出进程**：未注册入口时 `error + flush()` 可能触发 `process.exit(114514)`（项目约定为刻意行为）；未注册名/空名/token 传入 `build` 一律返回 `null`。
9. **流末尾安全（本轮补丁）**：字面量/类型比较改用 `now()?.`，`ToolError` 在无 token 可指向时静默，EOF 处的匹配失败不再崩溃。
