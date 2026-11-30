# Slang Language and Toolchain Specification

**Document**: docs/standard/COMPILER.md
**Applies to**: Slang source programs; conforming compilers; the `bzx-ins1` interchange instruction set
**Style**: normative sections use *shall* / *ill-formed* / *undefined behavior (UB)* in the ISO C++ sense

本文档定义 Slang 语言的**语法、静态语义、运行时语义**，合觃编译器的工具链接口，以及编译器与虚拟机之间的交换指令集 `bzx-ins1`。

本规范描述**必须成立的性质与可观测行为**，不描述任何特定实现的内部机制。凡未由本规范规定的行为，其处理方式由实现自行决定；凡显式标注 UB 的行为，本规范不施加任何约束。

各节使用形如 [lex.number]、[static.overload]、[isa.call] 的锚点编号互相引用。

---

# 1 Scope [scope]

本规范适用于：

- Slang 源程序的语言语义；
- 合觃编译器的诊断要求与产物要求；
- 编译器工具链接口（[toolchain]）；
- 交换指令集 `bzx-ins1` 与二进制格式（[isa], [binfmt]）。

不适用于：VM 内部实现策略、标准库的具体实现方式。

---

# 2 Terms and definitions [terms]

| 术语 | 定义 |
|--|--|
| **well-formed** | 满足全部语法与静态语义 shall 规则的程序。合觃编译器必须接受并编译。 |
| **ill-formed** | 违反语法或静态语义规则的程序。合觃编译器必须诊断并拒绝编译，诊断消息不得为空。 |
| **UB** | undefined behavior。本规范对该构造不施加任何要求；实现可产生任意行为，包括拒绝编译。 |
| **slot** | 虚拟机的可寻址存储单元，以非负整数编号。 |
| **堆块** | 由 `ALLOC` 分配的连续槽序列，以基址（首槽编号）指称；独立于任何控制流层级存活。 |
| **帧块** | 函数调用发生时为其局部与参数分配的堆块（[isa.call]/1）。 |
| **帧链** | 各存活帧块的基址经值栈保存/恢复形成的嵌套关系（[isa.call]/2）。 |
| **lambda** | 匿名函数表达式（[grammar.lambda]），其值可赋值、传参、返回（[runtime.capture]）。 |

---

# 3 Conformance [conform]

- **[conform]/1** 合法编译器 shall 接受所有 well-formed 程序并产出符合 [binfmt] 的二进制。
- **[conform]/2** 合法编译器 shall 诊断所有 ill-formed 程序，并以非空诊断消息拒绝产出二进制。
- **[conform]/3** 诊断消息 shall 包含触发点的行号信息。
- **[conform]/4** 对标注 UB 的构造，编译器不承担 [conform]/2 的诊断义务。
- **[conform]/5** 目标 `bzx-ins1` 的合觃编译器 shall 按 [toolchain] 暴露工具链接口。

---

# 4 Toolchain interface [toolchain]

## 4.1 Entry point [toolchain.entry]

合法编译器暴露一个默认导出函数：

```typescript
function compile(source: string[],
        plugin: (pipeline: PeepholeTool[], config: any) => PeepholeTool[],
        config: any): Buffer{}
```

## 4.2 Pipeline [toolchain.pipeline]

**[toolchain.pipeline]/1** 管线由 8 个顺序阶段组成，阶段顺序 shall 与下表一致；每个阶段是一个对象，暴露 `run(previous): current`。

| # | 阶段 | 输入 → 输出 | 契约 |
|--|--|--|--|
| 1 | lexer | `string[]` → token 序列的序列 | [lex] |
| 2 | parser | token 序列的序列 → AST | [grammar] |
| 3 | checker | AST → AST（写入静态属性）并收集诊断 | [static] |
| 4 | desugar | AST → AST | [dsugar] |
| 5 | hir | AST → 带槽号 IR 树 | [hir] |
| 6 | ir-gen | IR 树 → 指令块集合 | [isa] |
| 7 | optimizer | 指令块集合 → 指令块集合 | 保持程序可观测行为不变 |
| 8 | generator | 指令块集合 → `Buffer` | [binfmt] |

**[toolchain.pipeline]/2** 阶段的内部组织、数据结构与命名 unspecified；仅上述输入/输出契约与可观测行为是规范性的。

**[toolchain.pipeline]/3** checker 阶段 shall 以异常形式抛出全部静态诊断；异常消息 shall 非空且 shall 包含触发点行号。

**[toolchain.pipeline]/4** optimizer 阶段 shall 保持程序的可观测行为不变；本规范版本中 optimizer 可以是恒等变换。

## 4.3 Plugin [toolchain.plugin]

**[toolchain.plugin]/1** 插件接收完整管线并返回替换后的管线；插件可在任意阶段插入、替换或移除。

**[toolchain.plugin]/2** 被插件修改过的管线，其行为由插件定义；本规范仅约束未修改阶段的输出契约。

## 4.4 HIR contract [hir]

**[hir]/1** hir 阶段将 AST 映射为带槽号的 IR 树：每个函数（含 lambda）分配独立的**块号**；帧内变量、参数与临时以帧内**槽偏移**指称；函数引用以**符号槽号**指称。

**[hir]/2** label 在其函数内静态分配块号，goto 与 label 经块号对接（[isa.flow]/5）。

**[hir]/3** 函数的块号经块 0 的注册序列写入其符号槽（[isa.call]/4）；`main` 函数的体块号即程序入口（[binfmt]）。

---

# 5 Lexical conventions [lex]

## 5.1 Tokens [lex.token]

| 类别 | 定义 |
|--|--|
| identifier | `[A-Za-z_$][A-Za-z0-9_$]*` |
| keyword | 保留字：`if else while do for foreach switch case default try catch finally throw await return break continue goto delete new var link as module class interface enum value operation cast number boolean void null true false public private static unstatic async sync` |
| number | [lex.number] |
| string | [lex.string] |
| comment | [lex.comment] |

## 5.2 Identifiers [lex.ident]

- **[lex.ident]/1** 标识符以字母、`_` 或 `$` 开头，后续为字母、数字、`_`、`$`。

## 5.3 Numbers [lex.number]

- **[lex.number]/1** 十进制、`0x/0X` 十六进制、`0b/0B` 二进制、`0o/0O` 八进制。
- **[lex.number]/2** 小数：`.` 后必须跟数字，否则该 `.` 属于后缀/成员。
- **[lex.number]/3** 科学计数：`1e3`、`1.5e-2`、`2E+5`。
- **[lex.number]/4** 进制前缀后无合法数字时，仅前缀前的 `0` 为数字字面量。

## 5.4 Strings [lex.string]

- **[lex.string]/1** 定界符为 `'`、`"`、`` ` ``，成对出现。
- **[lex.string]/2** `\` 引导转义；转义表与 JSON 一致；未知转义保留转义符后的原字符。

## 5.5 Comments [lex.comment]

- **[lex.comment]/1** `//` 至行尾；`/* */` 可跨行。注释在词法层产出 token，语法层丢弃。

---

# 6 Grammar [grammar]

## 6.1 Files [grammar.file]

```
file        := link* top-block*
link        := 'link' 路径 'as' 标识符 ';'
top-block   := module-block | value-block
module-block := 修饰符* 名字 ':' 'module' '{' 块* '}'
value-block := 'value' 字面量类型 '{' (operation | cast)* '}'
```

- **[grammar.file]/1** 顶层只能是 module 块或 value 块；否则 ill-formed。
- **[grammar.file]/2** link 别名在同一文件内唯一；否则 ill-formed。
- **[grammar.file]/3** value 块无名字，其类型决定实例化后的模块名（number/boolean）。
- **[grammar.file]/4** value 块的子项只能是 operation 或 cast（[grammar.value]）。

## 6.2 Blocks [grammar.block]

```
块        := 修饰符* 名字 ':' 块体
块体      := module 体 | class 体 | interface 体 | enum 体 | 函数 | 变量 | operation体 | cast 体
函数      := 泛型声明? 返回类型 '(' 参数 (',' 参数)* ')' 命令块
函数体    := 命令块 | ';'
变量      := 类型 ('=' 表达式)? ';'
enum      := 'enum' '{' 标识符 (',' 标识符)* '}'
class     := 'class' 泛型声明? 'implements' 类型? '{' 块* '}'
```

- **[grammar.block]/1** 函数体省略（`;`）表示无实现声明。
- **[grammar.block]/2** 同一作用域内同名函数构成重载组；同名非函数块与函数块混用 ill-formed。
- **[grammar.block]/3** enum 子项重名 ill-formed。
- **[grammar.block]/4** class/interface 的 `implements` 子句可选；引用的必须是 interface，否则 ill-formed。
- **[grammar.block]/5** class/interface 的成员只能是函数、变量、operation 或 cast（[grammar.op]）；module 的成员只能是块；enum 的成员只能是标识符。
- **[grammar.block]/6** class/interface 的 operation/cast 成员不带名字前缀；其重载键为该类实例类型（[static.overload]）。

## 6.3 Modifiers [grammar.mod]

```
修饰符 := ('public'|'private'|'static'|'unstatic'|'async'|'sync')*
```

- **[grammar.mod]/1** 互斥对 `(public,private)`、`(static,unstatic)`、`(async,sync)` 同时出现 UB；同一修饰符重复出现 UB。
- **[grammar.mod]/2** module/class/interface/enum 块强制 static、sync；value 块强制 public、static、sync。
- **[grammar.mod]/3** module 内变量必须 static，否则 ill-formed。
- **[grammar.mod]/4** 规范规定 module 下函数均为 static：仅 `unstatic` 的函数在调用约定中携带隐式接收者（[isa.call]/5）。

## 6.4 Value blocks [grammar.value]

- **[grammar.value]/1** value 块的字面量类型只能是 `number` 或 `boolean`；其他类型 ill-formed。
- **[grammar.value]/2** 子项语法：`operation 运算符 lambda` 与 `cast 类型 lambda`；子项不带名字。
- **[grammar.value]/3** operation 的运算符取自全部可重载符号（含 `[]` `()`）。
- **[grammar.value]/4** cast 的 lambda 必须恰有一个参数；否则 ill-formed。
- **[grammar.value]/5** value 块实例化后的模块名固定为其字面量类型名（`number`/`boolean`）；同类型多个 value 块的合并语义 unspecified。

## 6.5 Types [grammar.type]

```
类型      := 基本类型 后缀*
后缀      := '[' ']' | '*' | '&'
基本类型  := 'number'|'boolean'|'void'|'@'标识符|'(' 类型 ')'|类路径|lambda 类型
类路径    := 标识符 ('.' 标识符)* 泛型实参?
lambda 类型 := 泛型声明? '(' 参数类型 (',' 参数类型)* ')' '=>' 类型
```

- **[grammar.type]/1** `T*` 为指向 T 的指针类型；`T&` 为对 T 的引用类型；`T[]` 为元素类型 T 的数组类型；三者可叠加（如 `number*[]`）。

## 6.6 number model [grammar.number]

- **[grammar.number]/1** `number` 的存储为任意精度：uint32 范围内的值直接表示；超出 uint32 的字面量在编译期分解为 uint32 块的嵌套数组。
- **[grammar.number]/2** 直接参与内建 BINARY 运算的值超出 uint32 时，运算行为 UB（[ub.bignum]）；任意精度算术由标准库在 uint32 块上实现（[std]/3）。
- **[grammar.number]/3** boolean 以 0/1 数表示。

## 6.7 Operations and casts [grammar.op]

```
operation := 'operation' 运算符 lambda
cast      := 'cast' 类型 lambda
运算符    := 全部二元/一元运算符 | '[' ']' | '(' ')'
```

- **[grammar.op]/1** cast 的 lambda 必须恰有一个参数；否则 ill-formed。
- **[grammar.op]/2** operation 的 lambda 必须至少有一个参数；否则 ill-formed。
- **[grammar.op]/3** 后缀 `++`/`--` 与前缀 `++`/`--` 的 operation 签名均为 `(操作数)` 单参数，共用同一重载；双参版本与单参版本可共存，按使用点参数个数区分。
- **[grammar.op]/4** 运算符 `[]` 与 `()` 为双 token 构成，源码中 shall 不加引号书写（`operation []`、`operation ()`）；加引号形式 ill-formed。

## 6.8 Expressions [grammar.expr]

```
表达式    := 三元 | 二元
三元      := 二元 '?' 表达式 ':' 表达式
二元      := 按优先级从低到高:
             '||' → '&&' → '|' → '^' → '&' → ('==' '!=')
             → ('<' '>' '<=' '>=') → ('<<' '>>') → ('+' '-')
             → ('*' '/' '%') → 一元
一元      := 前缀* 后缀
前缀      := '++' | '--' | '!' | '~' | '-' | '*' | '&' | 'new' | '(' 类型 ')'
后缀      := ('++' | '--' | '.' 标识符 | '[' 表达式 ']' | 泛型实参? '(' 实参列表 ')')*
 primary  := number | string | boolean | 'null' | 标识符 | lambda | '(' 表达式 ')' | 数组字面量
数组字面量 := '[' 表达式 (',' 表达式)* ']'
lambda    := 泛型声明? '(' 参数 (',' 参数)* ')' '=>' 类型 命令块      （[grammar.lambda]）
```

- **[grammar.expr]/1** 二元运算按上表优先级从低到高结合；同层二元运算左结合；`&&`/`||` 之外的同层运算均左结合。
- **[grammar.expr]/2** `*` 作前缀为指针解引用，`&` 作前缀为取地址；`(类型)` 前缀为显式类型转换。
- **[grammar.expr]/3** 后缀调用可携带显式泛型实参（`f<number>(…)`）。
- **[grammar.expr]/4** `new 类路径(实参)` 构造类实例（[runtime.call]/6）。

## 6.9 Statements [grammar.stmt]

```
语句      := 变量声明 | 赋值 | 表达式语句 | 'if' | 'while' | 'do-while' | 'for'
           | 'foreach' | 'switch' | 'try' | 'throw' | 'await' | 'return'
           | 'break' | 'continue' | label | 'goto' | 'delete' | 'vm' | 命令块
变量声明   := 'var' 标识符 ':' 类型 ('=' 表达式)? ';'
赋值      := 左值 赋值运算符 表达式 ';'
赋值运算符 := '=' | '+=' | '-=' | '*=' | '/=' | '%=' | '&=' | '|=' | '^='
           | '&&=' | '||=' | '<<=' | '>>='
表达式语句 := 表达式 ';'
if        := 'if' '(' 表达式 ')' 命令块 ('else' 命令块)?
while     := 'while' '(' 表达式 ')' 命令块
do-while  := 'do' 命令块 'while' '(' 表达式 ')' ';'
for       := 'for' '(' 变量声明* 表达式? ';' 语句* ')' 命令块
foreach   := 'foreach' '(' 标识符 ':' 表达式 ')' 命令块
switch    := 'switch' '(' 表达式 ')' '{' ('case' 表达式 '=>' 命令块)* ('default' '=>' 命令块)? '}'
try       := 'try' 命令块 ('catch' '(' 标识符 ':' 类型 ')' 命令块)? ('finally' 命令块)?
throw     := 'throw' 表达式 ';'
await     := 'await' 命令块
return    := 'return' 表达式? ';'
label     := 标识符 ':'
goto      := 'goto' 标识符 ';'
delete    := 'delete' 表达式 ';'
vm        := 'vm' '(' 字符串 (',' 表达式)* ')' ';'
命令块    := '{' 语句* '}' | 单条语句
```

- **[grammar.stmt]/1** `vm(命令字, 参数…)` 为宿主直通语句：命令字为字符串字面量，语义由宿主定义（[isa.data] IN/OUT）。
- **[grammar.stmt]/2** `delete e` 释放 e 引用的堆块（[isa.data] DELETE）。

## 6.10 Lambdas [grammar.lambda]

```
lambda := 泛型声明? '(' 参数 (',' 参数)* ')' '=>' 类型 命令块
```

- **[grammar.lambda]/1** lambda 的类型为其 lambda 类型（[grammar.type]）；参数与返回类型构成其调用签名。
- **[grammar.lambda]/2** lambda 为一等值：可赋值、作为实参、作为返回值、存入数组（[runtime.capture]）。
- **[grammar.lambda]/3** lambda 体在独立的作用域与帧内求值；其对外部名字的引用构成捕获（[runtime.capture]）。

---

# 7 Static semantics [static]

## 7.1 Name resolution [static.name]

- **[static.name]/1** 标识符按词法作用域链解析：内层块 → 外层块 → 包围函数 → 包围结构（模块/类）→ 文件级；未解析标识符 ill-formed。
- **[static.name]/2** 变量在符号表中以其类型登记；module/class/function 以块实体登记。
- **[static.name]/3** link 别名指称被链接的顶层块；被链接模块不存在 ill-formed。
- **[static.name]/4** class/interface 内 `this` 指称自身实例；module 内 `up` 指称父块。
- **[static.name]/5** label 的作用域为其所在函数；同一函数内 label 唯一，否则 ill-formed；goto 允许前向引用。
- **[static.name]/6** lambda 体引用包围函数的局部变量或形参构成**捕获**（[runtime.capture]）；捕获标识符按声明者帧内偏移解析。
- **[static.name]/7** 同一函数帧内的重复变量声明 ill-formed；跨函数边界（lambda 与其包围函数之间）的同名声明为 shadowing，合法且内层优先（[runtime.capture]/5）。

## 7.2 Type rules [static.type]

- **[static.type]/1** 内建二元运算要求两侧操作数同为 number，结果为 number；比较运算（`== != < > <= >=` 及布尔域的 `| & ^`）结果为 boolean。
- **[static.type]/2** 一元 `-`/`~` 要求 number；`!` 要求 boolean；前缀/后缀 `++`/`--` 要求 number 左值，或命中对应重载。
- **[static.type]/3** 索引 `a[i]`：a 为数组且 i 为 number，结果为元素类型的引用；或命中 `'[]'` 重载。
- **[static.type]/4** 赋值 `x = v`：v 可赋给 x 的类型；复合赋值 `x op= v` 等价 `x = x op v`。
- **[static.type]/5** 引用类型变量必须初始化且初始化必须是左值；否则 ill-formed。
- **[static.type]/6** 函数返回：`return e` 要求 e 可赋给函数返回类型（或命中 cast）；无值 `return` 要求返回类型为 void；否则 ill-formed。
- **[static.type]/7** 三元 `c ? a : b`：a 与 b 的公共类型为结果类型；无公共类型 ill-formed。
- **[static.type]/8** 条件语境（if/while/do-while/for 条件）：非 boolean 条件按 `条件 ≠ null` 的语义求值（[dsugar]/10）。
- **[static.type]/9** 指针解引用 `*p` 要求 p 为指针类型，结果为指向类型的引用；取地址 `&x` 要求 x 为左值，结果为指针类型；两者可被重载遮蔽（[static.overload]/4）。
- **[static.type]/10** 显式转换 `(T)e`：命中输出类型为 T 的 cast，否则 ill-formed。

## 7.3 Overload resolution [static.overload]

- **[static.overload]/1** 调用 `f(a₁,…,aₙ)` 的候选为同名重载组全体；候选按参数相容筛选后按具体性决议：若存在参数比候选更具体的其他候选，则该候选被淘汰。
- **[static.overload]/2** 恰有一个存活候选 → 决议成功；零个或多个 → ill-formed。
- **[static.overload]/3** 显式泛型实参在相容筛选前注入。
- **[static.overload]/4** operation/cast 决议同上：先按签名相容筛选，再做具体性决议，必须唯一；具体性比较只在通过筛选的候选间进行，且要求候选参数个数相同。
- **[static.overload]/5** operation 的重载键为接收者类型（第一形参）；cast 的重载键为其输出类型，使用点按目标类型查询。
- **[static.overload]/6** 命中重载后，使用点绑定到被选中 operation/cast 的指称（`运算符@序号` / `cast@序号`），脱糖按接收者形态落地为调用：类成员为 `接收者.指称(实参)`，value 块为 `宿主模块.指称(接收者, 实参)`。

## 7.4 Diagnostics [static.diag]

- **[static.diag]/1** 全部静态诊断 shall 在 checker 阶段以异常抛出，消息 shall 非空并 shall 包含行号。
- **[static.diag]/2** 存在任一静态诊断时编译器 shall 不产出二进制。

---

# 8 Runtime semantics [runtime]

## 8.1 Evaluation order [runtime.order]

除另有规定外：

- **[runtime.order]/1** 语句按出现顺序依次求值。
- **[runtime.order]/2** 二元运算：先求左操作数，后求右操作数，再产生结果。
- **[runtime.order]/3** 一元/后缀运算：先求操作数。
- **[runtime.order]/4** 赋值 `x = v`：先求 v，再求 x 的地址，最后写入。
- **[runtime.order]/5** 复合赋值 `x op= v` 等价于 `x = x op v`（x 的左值只求一次地址）。
- **[runtime.order]/6** 调用 `f(a₁,…,aₙ)`：实参自左向右求值，随后求值被调指称，随后发生调用。
- **[runtime.order]/7** 三元 `c ? a : b`：先求 c；仅求值被选中分支。
- **[runtime.order]/8** 数组/对象字面量：元素/成员自左向右求值并写入。
- **[runtime.order]/9** `&&`/`||`/`!=` 无内建语义，求值顺序由其标准库 operation 定义（[std]）。
- **[runtime.order]/10** 表达式语句：求值表达式并丢弃其值。
- **[runtime.order]/11** lambda 表达式求值建立其捕获环境（[runtime.capture]/2）；lambda 体直到被调用才求值。

## 8.2 Variables [runtime.var]

- **[runtime.var]/1** 变量声明在其函数帧块内引入一个偏移位置（[isa.call]/1）；有初始化器时声明即执行初始化赋值。
- **[runtime.var]/2** 无初始化器的声明仅引入位置，其内容为 null。
- **[runtime.var]/3** 标识符读取求值为变量的当前内容；标识符作为左值/取地址目标时求值为变量的槽地址。
- **[runtime.var]/4** 被捕获变量的存储位于声明者帧块内；lambda 内对它的读写经捕获链穿透到该块（[runtime.capture]/3）。

## 8.3 Functions and calls [runtime.call]

- **[runtime.call]/1** 函数名指称一个函数实体；重载组按 [static.overload] 决议。
- **[runtime.call]/2** 调用按 [isa.call] 以栈传参执行至返回。
- **[runtime.call]/3** `return e` 求值 e 并将值作为调用结果交付（[isa.call]/3）；无值 `return` 交付 null。
- **[runtime.call]/4** 非 void 函数体执行至末尾缺失显式 `return` 为 UB（[ub.ret]）；void 函数体执行至末尾等同无值 `return`。
- **[runtime.call]/5** 类成员经接收者调用：接收者占据实参首位并绑定第一形参（`a.oper(b)` 形式）。
- **[runtime.call]/6** `new C(a₁,…,aₙ)` 求值为调用 `C.constructor`，实参为 a₁..aₙ，接收者为正在构造的实例；constructor 体末尾隐式返回该实例，实例即 `new` 表达式的值。
- **[runtime.call]/7** lambda 调用：lambda 值为该 lambda 的函数块号；调用点以其为目标发起 CALL，实参按其签名传递（[runtime.capture]/4）。

## 8.4 Loops [runtime.loop]

- **[runtime.loop]/1** `while (c) body`：重复求值 c，为真时求值 body；c 为假时循环结束。
- **[runtime.loop]/2** `do body while (c)`：先求值 body 一次，随后与 while 相同。
- **[runtime.loop]/3** `for (init; c; step) body`：求值 init（一次）、c、body、step 循环往复；c 为假时结束。
- **[runtime.loop]/4** `break` 终止最近层循环；`continue` 跳过本轮剩余体并进入条件求值（for 含 step）。
- **[runtime.loop]/5** foreach 对数据的每个元素以迭代标识符执行体；数据须为数组或命中转换（[runtime.call]）。集合为数组字面量时按静态长度迭代；其他数据以「元素为 null」为终止条件（依赖 [std]/1 的 `!=`，标准库缺失时按 [ub.logic]）。
- **[runtime.loop]/6** label/goto 提供函数内非结构控制转移；转移不调整任何栈。

## 8.5 Exceptions [runtime.exc]

- **[runtime.exc]/1** `throw e` 以 e 为异常值引发中断（[isa.int]）。
- **[runtime.exc]/2** 中断被最近的 `try` 的处理块捕获；catch 变量绑定异常值。
- **[runtime.exc]/3** finally 体在 try 正常结束与 catch 结束后各执行一次。
- **[runtime.exc]/4** 无处理块覆盖的中断：行为 UB。

## 8.6 Lambdas and capture [runtime.capture]

- **[runtime.capture]/1** lambda 体引用包围函数的局部变量或形参构成**捕获**；捕获为引用语义：lambda 内对捕获变量的读写经声明者帧块进行，双向可见。
- **[runtime.capture]/2** 捕获环境在 lambda 表达式求值时建立：lambda 帧块的捕获区记录声明者帧块的基址（[isa.call]/1）；捕获变量以其声明者帧内偏移经该基址访问。
- **[runtime.capture]/3** 帧块为堆分配，声明者返回后帧块继续存在；lambda 及其捕获随之可逃逸（赋值、传参、返回均安全）。
- **[runtime.capture]/4** lambda 值为该 lambda 的函数块号；调用点以此为动态目标发起调用（[isa.call]/2），并将自身作为隐式接收环境。
- **[runtime.capture]/5** lambda 内声明的与捕获变量同名的局部为 shadowing：内层优先，此后对内层名字的引用不再构成捕获。
- **[runtime.capture]/6** lambda 体对捕获变量的赋值即对声明者变量本身的赋值；声明者对变量的后续赋值对 lambda 可见。

## 8.7 Semantic equivalences [dsugar]

以下改写为规范性的语义等价：改写前后程序的可观测行为 shall 相同。实现可以采用任何产生相同可观测行为的机制。

- **[dsugar]/1** `var x: T = v;` ≡ 引入位置 x 并执行赋值 x = v。
- **[dsugar]/2** `x op= v;` ≡ `x = x op v`。
- **[dsugar]/3** 表达式语句 ≡ 求值表达式并丢弃其值。
- **[dsugar]/4** `while (c) body` ≡ 重复`求值 c；为真则求值 body`；`do body while (c)` ≡ 先求值 body 一次再循环；`for (init; c; step) body` ≡ init、`while (c) { body; step }`。
- **[dsugar]/5** `break`/`continue` ≡ 转移到最近层循环的出口/继续点。
- **[dsugar]/6** `switch (x) { case v₁ => s₁ … default => sd }` ≡ 依序比较 x 与各 vᵢ，命中执行对应 sᵢ，否则执行 sd。
- **[dsugar]/7** 函数指称 ≡ 一个以其形参、返回类型与体定义的函数值；module 下函数为 static（无接收者）。
- **[dsugar]/8** enum `E { A, B }` ≡ 一组以成员名指称、值为序号的 number 常量。
- **[dsugar]/9** value 块 ≡ 以字面量类型名指称的 operation/cast 集合。
- **[dsugar]/10** 非 boolean 条件 `c` 的求值 ≡ `c != null`。
- **[dsugar]/11** 数组字面量 `[e₁,…,eₙ]` ≡ 分配 n 个槽的堆块并按序写入各元素。
- **[dsugar]/12** 未绑定 `!=` operation 时，`a != b` ≡ `!(a == b)`。

## 8.8 await [runtime.await]

- **[runtime.await]/1** `await 命令块` 将命令作为独立协程启动；不阻塞当前执行流，两者的相对顺序 unspecified。

---

# 9 Instruction set bzx-ins1 [isa]

> 本节是编译器与 VM 之间的交换契约。合觃编译器产出本节定义的指令序列；合觃 VM 按本节语义执行。

## 9.1 Encoding [isa.enc]

- **[isa.enc]/1** 每条指令 16 字节：4 字节操作码 + 3 个 4 字节大端参数（v1,v2,v3）；缺失参数按 `reg 0` 填充。
- **[isa.enc]/2** 操作码 = `(基号+子号) × 8 + 寻址位`；寻址位 = `(v1 是 value ? 4:0) + (v2 是 value ? 2:0) + (v3 是 value ? 1:0)`。

基号表：

| 基号 | 指令 | 基号 | 指令 | 基号 | 指令 |
|--|--|--|--|--|--|
| 0 | MOV | 8 | CALL | 16 | OUT |
| 1 | REF | 9 | THREAD | 17 | DELETE |
| 2 | ALLOC | 10 | RET | 18 | INT |
| 3 | THREAD_ONLY | 11 | PUSH | 19 | INT_REGISTER |
| 4 | JZ | 12 | POP | 20 | INT_GET |
| 5 | CZ | 13 | OFFSET_SET | 21 | NOT |
| 6 | TZ | 14 | OFFSET_GET | 22 | BIT_NOT |
| 7 | JMP | 15 | IN | 23 | BINARY |

BINARY 子号：`add 0 / sub 1 / mul 2 / div 3 / mod 4 / shl 5 / shr 6 / and 7 / or 8 / xor 9 / eq 10 / grt 11 / smr 12`；BINARY 的完整基号 = 23 + 子号。

## 9.2 Operand model [isa.op]

| 位置 | `reg n` | `value n` |
|--|--|--|
| 目标（左值） | 槽 n ← 源 | p ← 槽 n 的内容；*p ← 源（间接写） |
| 源（右值） | 立即数 n | 槽 n 的内容 |

- **[isa.op]/1** 操作数的角色（目标/源）由具体指令定义：`MOV`/`ALLOC`/`BINARY` 等的首操作数为目标，其余为源；`OFFSET_SET`/`OFFSET_GET` 的 `obj` 为堆块基址（源），`idx` 为下标值（立即数或槽内容），`val`/`dst` 为数据槽。
- **[isa.op]/2** 同一操作数形式在不同角色下含义不同：目标 `reg n` 写槽 n，源 `reg n` 是立即数 n；目标 `value n` 经槽 n 内容间接写，源 `value n` 取槽 n 内容。

## 9.3 Data instructions [isa.data]

| 指令 | 形式 | Effects |
|--|--|--|
| MOV dst, src | 2 | 按 [isa.op] 写入 |
| REF dst, src | 2 | dst ← 引用值（指向 src 槽内容所表示的位置） |
| ALLOC dst, size | 2 | dst ← 新分配堆块的基址，块含 size 个槽；块独立于任何帧存活，由 [isa.call] 的帧模型与捕获使用 |
| THREAD_ONLY slot | 1 | 将 slot 标记为线程独占；VM 保证该槽不被跨线程共享（帧块基址与全局临时以此注册） |
| NOT / BIT_NOT dst, src | 2 | dst ← !src / ~src |
| BINARY op, dst, l, r | 3 | dst ← l op r（op ∈ 子号表） |
| OFFSET_SET obj, idx, val | 3 | obj[idx] ← val（obj 为堆块基址，obj[idx] = obj + idx） |
| OFFSET_GET dst, obj, idx | 3 | dst ← obj[idx] |
| PUSH x / POP dst | 1 | 值栈：`PUSH value n` 将槽 n 的内容入栈，`PUSH reg n` 将槽 n 本身（槽引用）入栈；POP 弹出并按 [isa.op] 写入 dst。调用与返回的栈配对见 [isa.call] |
| DELETE obj, idx | 2 | 释放 obj[idx] 引用的堆块 |
| IN oper, target / OUT oper, target | 2 | 宿主交互：oper=命令字，target=数据槽；命令字集合由宿主定义 |

## 9.4 Control transfer [isa.flow]

- **[isa.flow]/1** target 的解释由操作数类型决定，与 frame 无关：`reg n` = 立即数块号 n；`value n` = 槽间接（读槽 n 内容得目标块号）。
- **[isa.flow]/2** frame 标记是否函数帧：`frame=0` 块级——`CZ/JZ` 进入的块执行到块尾自动返回调用点，`THREAD` 将块作为协程启动；`frame=1` 函数级——`CALL` 创建新函数帧，`RET` 执行提前返回。
- **[isa.flow]/3** 函数帧的块尾自动返回；非 void 函数缺失显式 `return` 为 UB（[ub.ret]）。
- **[isa.flow]/4** JZ/CZ/TZ = 带条件的 JMP/CALL/THREAD（target, frame, cond 三操作数）：cond 槽内容 = 1 执行，= 0 不执行。frame=0 视为跳转（不压栈），frame=1 视为调用（压栈，块尾或 `RET` 返回调用点）。
- **[isa.flow]/5** goto/label 编译为块边界：label 处结束当前块（以 `JMP(label块号, frame=0)` 收尾）并从该块号开新块；goto 产生 `JMP(label块号, frame=0)`。
- **[isa.flow]/6** 块尾：由调用（`CALL` 或 `CZ frame=1`）进入的块执行到末尾视同 `RET`，返回调用点；由 `frame=0` 跳转进入的块 shall 以显式 `JMP` 收尾（if 分支以 `JMP(汇合块, frame=0)` 收尾）。没有调用帧的块执行到末尾即运行时结束。

## 9.5 Calling convention [isa.call]

- **[isa.call]/1** 帧模型：每个函数帧为一条 `ALLOC` 分配的堆块（帧块）；帧块基址保存于该函数的帧 offset 槽，帧内变量与参数以块内偏移指称，绝对槽址 = 基址 + 偏移。
- **[isa.call]/2** 调用方序列：`PUSH value(自身帧 offset)`（保存帧链）→ 逐实参求值并 `PUSH value(实参)` → `CALL(value(目标槽), frame=1)` → 非 void 调用 `POP dst`（接收返回值）→ `POP`（恢复帧 offset）。目标槽内容为被调函数的块号，运行期求得（函数引用注册见 [isa.call]/4）。
- **[isa.call]/3** 被调方序列：`ALLOC 帧, size` 开帧 → 体执行 → 非 void 以 `PUSH value(结果)` 交付返回值（显式 `return`；缺失为 [ub.ret]），void 不推任何返回值 → `RET(frame=1)`。`RET` 恢复最近一次调用压入的帧，pc 指向该调用之后的下一条（[isa.flow]/6 的块尾返回与之等价）。实参与形参的对应及形参槽偏移由编译器布局；CALL/RET 以栈标记界定本次调用的栈段，实参与被调方临时随 `RET` 一并出栈。
- **[isa.call]/4** 函数引用注册：块 0 为注册区，对每个函数以 value 形态间接写将「符号槽 ← 该函数的块号」；入口块号经 entry 槽间接由 bootstrap `JMP(value(entry槽), frame=0)` 固定于注册区末尾。
- **[isa.call]/5** `unstatic` 函数经接收者调用时，接收者占据实参首位并绑定第一形参（[runtime.call]/5）。
- **[isa.call]/6** lambda 帧：lambda 的帧块除局部与参数外，末尾含捕获区；捕获区记录声明者帧块的基址，lambda 体经其访问捕获变量（[runtime.capture]）。

## 9.6 Interrupts [isa.int]

| 指令 | Effects |
|--|--|
| INT_REGISTER block | 注册中断处理块 |
| INT data | 以 data 槽内容为异常值引发中断 |
| INT_GET dst | 取出当前中断异常值写入 dst |

---

# 10 Interchange binary format [binfmt]

```
'SLANG'            5 字节魔数
'bzx-ins1'         8 字节格式版本
uint64BE           id 空间总长（块号+槽号上限）
'CODE_START'
  ('BLOCK_START' uint32BE 块号 指令×16字节* 'BLOCK_END')*
'CODE_END'
```

- **[binfmt]/1** 无常量池：立即数与函数块号直接内联于指令操作数。
- **[binfmt]/2** id 空间总长是块号与槽号的上界：编号小于该值的槽由编译器静态分配，VM shall 让堆分配从该上界之后开始。

---

# 11 Standard library requirements [std]

- **[std]/1** 以下 operation 由标准库提供，签名与语义由标准库规范定义；标准库缺失时程序按 [ub.logic] 处理：`!=` `&&` `||`。
- **[std]/2** `!=`/`&&`/`||` 之外的运算符内建于 [static.type] 与 [isa]；指针解引用/取地址内建于 [static.type]/9。
- **[std]/3** 任意精度 number 算术由标准库在 uint32 块上实现（[grammar.number]/1）；直接对超限值使用内建 BINARY 为 UB（[ub.bignum]）。
- **[std]/4** 字符串及容器设施由标准库提供。
- **[std]/5** 字面量分解的块布局（[grammar.number]/1）为编译器与标准库之间的契约，由标准库规范定义。

---

# 12 Undefined behavior index [ub]

| 条目 | 触发 |
|--|--|
| [ub.mod] | 互斥修饰符同时出现；同一修饰符重复出现 |
| [ub.logic] | 使用 `!=`/`&&`/`||` 而标准库未提供对应 operation |
| [ub.bignum] | 直接参与内建 BINARY 运算的 number 值超出 uint32 |
| [ub.ret] | 非 void 函数体缺失显式 `return`（void 函数块尾自动返回为约定行为） |
| [ub.enc] | 生成阶段遇到未定义编码输入（undefined/NaN 参数写 0） |
| [ub.foreign] | 插件替换阶段后的行为 |
| [ub.alloc] | 访问越出堆块边界（obj[idx] 的 idx ≥ 块大小） |
