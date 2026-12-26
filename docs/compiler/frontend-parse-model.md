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
function match(tool:ParseStream,rule:GrammarParam,index:(Token|MatchResult)[],key:Map<string,MatchResult>,error:boolean):void
```

**输入**：`tool` 游标；`rule` 单条规则；`index`/`key` 结果容器；`error` 报错开关。**输出**：无返回值，副作用为推进游标并写入容器。**行为**：字符串规则比较 `now().value`，数字规则比较 `now().type`；失配时 `ToolError` 报错并 `restore()` 回退，然后**直接返回——外层序列继续尝试后续规则，而非终止序列**；成功时 `index.push(tool.next())`。对象规则调用子语法 `rule.match(tool)`：返回 `null` 仅跳过（子语法已自行报错），返回结果则 `index.push(result)` 且 `key.set(result.name, result)`。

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
            match(tool,rule,index,key,this.error)
        tool.clean()
        return {name:this.name,index,key}
    }
}
```

**输入**：`name` 与任意条规则。**输出**：**永远**返回 `{ name, index, key }`，**永不返回 null**。**行为**：`backup()` 后按顺序逐条匹配；某条失配只报错、回退并跳过，**序列继续处理后续规则（非原子）**；最后 `clean()` 返回。全部成功 → `index` 含全部 token/子匹配；部分失配 → 返回**部分填充**的结果，游标停在失配点附近；空规则序列（如 `$.s('list_stmt')`）→ 返回空 `index` 的 match 且不消耗 token。

### OrGrammar（类）

```ts
export class OrGrammar implements Grammar{
    rules: Grammar[]
    constructor(public name:string,...rules:Grammar[]) { this.rules=rules }
    error:boolean=true
    match(tool: ParseStream): MatchResult {
        tool.backup()
        //禁止报错
        this.rules=this.rules.map(rule=>typeof rule=='object' ? {...rule,error:false} : rule)
        for(const rule of this.rules){
            const match=rule.match(tool)
            if(match){ tool.clean(); return match }
        }
        ToolError(tool,this.error)
        tool.restore()
        return null
    }
}
```

**输入**：`name` 与任意条 `Grammar` 分支。**输出**：命中时返回**第一个**成功分支的 `MatchResult`（**不另包一层**，直接沿用分支自身的 name/index/key）；全部失败返回 `null`。**行为**：`backup()` 后把 `this.rules` 用对象展开 `{...rule, error:false}` 重建（意图关闭子分支报错），再逐分支尝试；命中即 `clean()` 返回，全部失败则 `ToolError`+`restore()`+`null`。对象展开只拷贝自有可枚举属性，**类原型上的 `match` 方法不会被复制**——该路径当前必然抛 `TypeError`（见注意点 1）。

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

**输入/输出**：同 `SeqGrammar`。**行为**：由于 `super.match()` 永不返回 `null`，`match` 恒为 truthy，**空 match 回退分支不可达**；失配时返回的是内层序列命名的部分结果（如 `$.c('value',...)` 失败返回 `{ name:'value', index:[], key:{} }`）——这类空 `index` 的 match 正是 `location()` 崩溃的来源（运行时已验证：失败的可选组返回 `name:'opt'` 的结构而非 `name:''`）。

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
            if(!match){ tool.clean(); return {name:this.name,index,key} }
            index.push(match)
            key.set(match.name,match)
        }
    }
}
```

**输入**：`name` 与任意条 `Grammar`。**输出**：类型上返回聚合结果；**当前实现无法正常返回**。**行为**：循环 `super.match()` 并把结果推入 `index`/`key`；退出条件 `!match` **不可达**（`SeqGrammar.match` 永不返回 null）——子规则停止匹配后，每轮推入同一个空/部分 match 且游标不前进，无限循环（运行时已验证：循环持续运转、永不返回）。

### WhileGrammar（类）

```ts
export class WhileGrammar implements Grammar{
    constructor(public name:string,public data:Grammar,public split:Grammar) {}
    rules: GrammarParam[]=[]
    error: boolean=true
    match(tool: ParseStream): MatchResult { /* data (split data)* 循环 */ }
}`,''
**输入**：`name`；`data` 重复单元；`split` 分隔符。**输出**：至少一项时返回聚合 `{ name, index, key }`；**零项**（首个 data 即失败）时返回空 `index` 的 match（truthy，不报错）；**分隔符之后 data 失败**（逗号悬空）时报错、`restore()` 并返回 `null`——本文件唯一会真正返回 `null` 的常规路径。**行为**：`rules` 恒为空数组（仅为满足接口）；`key.set(match.name, match)` 同名覆盖，完整序列只能走 `index`。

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

**输入**：构造收 token 数组。**输出**：`ParseStream` 实现。**行为**：`now()`/`peek()` 取当前位置/后继（越界返回 `undefined`，类型标注撒谎）；`next()` **先自增后取值**（`token_list[++index]`），返回的是自增后的新位置 token，即「丢弃当前、返回下一个」（运行时已验证：对 `[a,b,c]` 调用一次 `next()` 得 `b` 且 `now()` 变 `b`）；`backup()` 压栈、`restore()` 弹栈并回退、`clean()` 仅弹栈，空栈时均静默忽略；`logger` 为自带 `ParseLogger`。

### ToolError（导出函数）

```ts
export function ToolError(tool:ParseStream,error:boolean){
    if(error)tool.logger.auto(ParseError(tool.now_line(),tool.now().value))
}
```

**输入**：`tool` 游标、`error` 开关。**输出**：无。**行为**：开关为真时以当前位置与 token 文本构造 `ParseError` 并经 `logger.auto` 输出；为假时静默。组合子用它实现 `error=false` 时的分支静默。

---

## 已知行为注意点

以下为对当前实现的客观记录（标注「运行时已验证」的条目已用临时探针在本副本上实际运行确认）：

1. **OrGrammar 对象展开丢失原型方法（运行时已验证）**：`{...rule, error:false}` 只拷贝自有可枚举属性（`name/rules/error`），原型上的 `match` 方法丢失，随后 `rule.match(tool)` 必然抛 `TypeError: rule.match is not a function`；且展开结果写回 `this.rules`，首次 match 后原实例的分支已被替换为普通对象。
2. **SeqGrammar 永不失败**：失配返回部分填充的 `MatchResult` 而非 `null`；序列非原子，失配规则被跳过后继续匹配后续规则。
3. **OptionalGrammar 回退分支不可达**：调用方拿到的是内层序列命名的（可能为空的）match，而非 `name:''` 的空 match。
4. **RepeatGrammar 无法终止（运行时已验证）**：退出条件 `!match` 不可达，子规则停止匹配后无限循环并无限增长 `index`。
5. **WhileGrammar 的 null 唯一出口**：仅「分隔符成功但随后的 data 失败」时返回 `null`；零项成功时返回空 `index` 的 match。
6. **location() 对空 index 崩溃（运行时已验证）**：`data.index` 为空时 `'name' in data.index[0]!` 作用于 `undefined`，抛 `TypeError: Cannot use 'in' operator ...`；而失败的可选组/零项 While/空序列恰好产出空 `index` 的 match。
7. **ParseTool.next() 与测试替身语义不一致（运行时已验证）**：`ParseTool.next()` 先自增后取值（返回下一个 token），`utils/test/helper.ts` 的 `TestStream.next()` 先取值后自增（返回当前 token）。引擎按「返回当前 token」使用 `next()`（`index.push(tool.next())`），在 `ParseTool` 上会错存 token 并一次跳过两个游标位。
8. **key 同名覆盖**：`key.set(result.name, result)` 以子结果自身 `name` 为键，同名子项只有最后一个可按名取到，完整序列只能走 `index`。
9. **Build 失败路径会退出进程**：未注册入口时 `error + flush()` 可能触发 `process.exit(114514)`（刻意行为）；未注册名/空名/token 传入 `build` 一律返回 `null`。