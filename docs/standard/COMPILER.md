# Slang 编译器规范

| 项目 | 内容 |
|--|--|
| 文档编号 | SLANG-SPEC-COMPILER |
| 版本 | 1.1（重写版，取代 1.0） |
| 状态 | 现行 |
| 适用对象 | Slang 编译器实现者、工具链作者、标准库作者 |
| 规范性引用 | [SPM 协议]、[bzx-ins1 指令集]（本文第 12 章）、[Slang 标准库规范]（待发布） |
| 关键词 | **shall**（必须）、**should**（建议）、**may**（可以）、**ill-formed**（非良构）、**UB**（未定义行为） |

**摘要**　本文档规定 Slang 语言的词法、语法、类型系统、静态语义与可观测运行时行为，规定编译器的实现契约（管线、插件、诊断、工具链接口），并给出编译器与虚拟机之间的交换指令集 `bzx-ins1` 与二进制格式。本文档只描述**必须成立的性质**与**可观测行为**；凡未规定的实现细节（包括语法糖的落地方式）均不属于本规范。

---

## 目录

1. [范围](#1-范围-scope)
2. [术语与定义](#2-术语与定义-terms)
3. [一致性](#3-一致性-conform)
4. [词法](#4-词法-lex)
5. [语法](#5-语法-grammar)
6. [类型系统](#6-类型系统-type)
7. [名字与作用域](#7-名字与作用域-name)
8. [静态语义](#8-静态语义-static)
9. [运行时行为](#9-运行时行为-runtime)
10. [编译器实现契约](#10-编译器实现契约-tool)
11. [中间表示契约](#11-中间表示契约-ir)
12. [指令集交换契约](#12-指令集交换契约-isa)
13. [交换二进制格式](#13-交换二进制格式-binfmt)
14. [标准库依赖](#14-标准库依赖-lib)
15. [未定义行为索引](#15-未定义行为索引-ub)
16. [附录](#16-附录)

---

# 1 范围 [scope]

本规范适用于：

- Slang 源程序的语言语义；
- 一致性编译器（下称**编译器**）的诊断义务与产物义务；
- 编译器的工具链接口、管线契约与插件契约；
- 编译器与虚拟机之间的交换指令集 `bzx-ins1` 与二进制格式。

以下内容**不属于**本规范：

- 虚拟机的内部实现策略（调度、内存回收、并发）；
- 语法糖的具体落地方式（是否脱糖、脱成什么）；
- 标准库的具体实现方式（由[标准库规范]规定）；
- 编译器的代码组织、数据结构与命名。

---

# 2 术语与定义 [terms]

| 术语 | 定义 |
|--|--|
| **良构（well-formed）** | 满足全部语法与静态语义 **shall** 规则的程序。编译器 **shall** 接受并产出二进制。 |
| **非良构（ill-formed）** | 违反语法或静态语义规则的程序。编译器 **shall** 诊断并拒绝产出二进制。 |
| **UB** | 未定义行为。本规范不施加任何要求；实现可产生任意行为，包括拒绝编译。 |
| **槽（slot）** | 虚拟机的可寻址存储单元，以非负整数编号。 |
| **堆块（heap block）** | 由 `ALLOC` 分配的连续槽序列，以基址指称，独立于控制流层级存活。 |
| **帧块（frame block）** | 函数调用发生时为其参数、局部与临时分配的堆块。 |
| **帧链（frame chain）** | 各存活帧块的基址经值栈保存/恢复形成的嵌套关系。 |
| **接收者（receiver）** | `unstatic` 成员函数隐含的第一个实参（语言层），即实例自身。 |
| **数组** | 元素类型为 T 的连续存储视图，类型记作 `T[]`；以堆块承载。 |
| **值语义（value semantics）** | 赋值、传参、返回均复制值（聚合值逐层复制）；引用与指针除外。 |
| **编译期（compile time）** | 从词法分析到 `generate` 阶段结束的整个过程。 |
| **运行期（run time）** | 虚拟机执行 `bzx-ins1` 指令序列的过程。 |

---

# 3 一致性 [conform]

- **[conform]/1** 一致性编译器 **shall** 接受所有良构程序，并产出符合第 13 章的二进制。
- **[conform]/2** 一致性编译器 **shall** 诊断所有非良构程序，并以非空诊断消息拒绝产出二进制。
- **[conform]/3** 诊断消息 **shall** 包含触发点的 1 基行号；**should** 包含 1 基列号与出错源行文本。
- **[conform]/4** 对标注 UB 的构造，编译器不承担 [conform]/2 的诊断义务。
- **[conform]/5** 一致性编译器 **shall** 按第 10 章暴露工具链接口，并**may**同时提供命令行工具链。
- **[conform]/6** 一致性编译器 **shall** 按第 12 章产出指令序列；除 UB 情形外，产物在一致性虚拟机上的可观测行为 **shall** 与本规范第 9 章一致。

---

# 4 词法 [lex]

## 4.1 源文本 [lex.source]

- **[lex.source]/1** 源文件为 UTF-8 文本；`\r\n` 在词法前归一化为 `\n`。
- **[lex.source]/2** 行号从 1 起算；每个 token 记录其起始行列，供诊断使用。
- **[lex.source]/3** 空白字符（空格、制表、换行）分隔 token，不产生 token；未识别字符被跳过。

## 4.2 词法单元 [lex.token]

| 类别 | 说明 |
|--|--|
| 标识符 | [lex.ident] |
| 关键字 | [annex.kw] 所列保留字与运算符/定界符 |
| 数值字面量 | [lex.number] |
| 字符串字面量 | [lex.string] |
| 注释 | [lex.comment]，语法层丢弃 |

## 4.3 标识符 [lex.ident]

- **[lex.ident]/1** 起始字符为 `A–Z a–z _ $`，后续字符另加 `0–9`。
- **[lex.ident]/2** 关键字按最长匹配识别；以字母或下划线结尾的关键字要求词边界（`for` 不匹配 `foreach` 的前缀）。

## 4.4 数值字面量 [lex.number]

- **[lex.number]/1** 十进制：`[0-9]+`；可带小数部分 `.[0-9]+`。
- **[lex.number]/2** 进制前缀：`0x/0X`（十六进制）、`0b/0B`（二进制）、`0o/0O`（八进制）。
- **[lex.number]/3** 前缀后无合法数字时，仅前缀前的 `0` 构成字面量，进制字符被重新扫描。
- **[lex.number]/4** 指数部分：`e/E` 后接可选符号与至少一位数字；否则 `e` 不属于字面量。
- **[lex.number]/5** 小数点的 `.` 后必须紧跟数字；否则 `.` 属于成员访问。
- **[lex.number]/6** 字面量的取值规则见 [num.literal]。

## 4.5 字符串字面量 [lex.string]

- **[lex.string]/1** 定界符为单引号、双引号或反引号三者之一，成对出现；不同定界符之间不互相闭合。
- **[lex.string]/2** `\` 引导转义，转义表与 JSON 一致（`\n \t \r \" \\ \uXXXX` 等）；JSON 未定义的转义（如 `\q`）保留转义符后的字符本身。
- **[lex.string]/3** 未闭合的字符串消耗至文件末尾仍构成一个字符串字面量（其值不含定界符）。
- **[lex.string]/4** 字符串字面量的取值规则见 [str.model]。

## 4.6 注释 [lex.comment]

- **[lex.comment]/1** `//` 至行尾；`/*` 至最近的 `*/`，可跨行，不可嵌套；未闭合的块注释消耗至文件末尾。
- **[lex.comment]/2** 注释在词法层产生 token，语法层丢弃；注释不改变所在行的行号。

---

# 5 语法 [grammar]

本节使用扩展巴科斯范式；`?` 表示可选，`*` 表示零或多次，`|` 表示选择，`'…'` 为终结符。

## 5.1 文件 [grammar.file]

```
file        ::= link* top*
link        ::= 'link' type 'as' ident ';'
top         ::= block | value
value       ::= 'value' basicType '{' (operation | cast)* '}'
```

- **[grammar.file]/1** 顶层只能是块或 value 块；其他构造 ill-formed。
- **[grammar.file]/2** `link` 别名在同一文件内唯一，否则 ill-formed；被链接的模块不存在 ill-formed。
- **[grammar.file]/3** value 块无名字，其字面量类型决定实例化后的模块名（`number`/`boolean`）。
- **[grammar.file]/4** value 块子项只能是 operation 或 cast（[grammar.value]）。

## 5.2 块 [grammar.block]

```
block       ::= modifier* ident ':' blockBody
blockBody   ::= module | class | interface | enum | function | variable | operation | cast
module      ::= 'module' '{' block* '}'
class       ::= 'class' genericList? ('implements' basicType)? '{' block* '}'
interface   ::= 'interface' genericList? ('implements' basicType)? '{' block* '}'
enum        ::= 'enum' '{' ident (',' ident)* '}'
function    ::= genericList? type '(' params? ')' (commands | ';')
variable    ::= type ('=' expression)? ';'
```

- **[grammar.block]/1** 函数体省略（`;`）表示无实现声明；无实现声明的函数不可被调用（调用点无法决议），但可参与类型与重载检查。
- **[grammar.block]/2** 同一作用域内的同名函数构成重载组；同名非函数块与函数块混用 ill-formed。
- **[grammar.block]/3** enum 成员重名 ill-formed；成员类型为 `number`，取值依次为 `0,1,…`。
- **[grammar.block]/4** class/interface 的 `implements` 只能引用 interface，否则 ill-formed。
- **[grammar.block]/5** class/interface 的成员只能是函数、变量、operation、cast；module 的成员只能是块；enum 的成员只能是标识符。
- **[grammar.block]/6** class/interface 的 operation/cast 成员不带名字，其重载键为宿主类型（[static.op]）。

## 5.3 修饰符 [grammar.mod]

```
modifier    ::= 'public' | 'private' | 'static' | 'unstatic' | 'async' | 'sync'
```

- **[grammar.mod]/1** 互斥对 `(public,private)`、`(static,unstatic)`、`(async,sync)` 同时出现为 UB；同一修饰符重复出现为 UB。
- **[grammar.mod]/2** module/class/interface/enum 强制 `static`、`sync`；value 块强制 `public`、`static`、`sync`。
- **[grammar.mod]/3** module 内变量 **shall** 为 `static`，否则 ill-formed。
- **[grammar.mod]/4** 仅 `unstatic` 函数携带隐式接收者；其余函数为静态函数。

## 5.4 类型 [grammar.type]

```
type        ::= basicType typePostfix*
typePostfix ::= '[' ']' | '*' | '&'
basicType   ::= 'number' | 'boolean' | 'void' | '@' ident
              | '(' type ')' | lambdaType | classPath
classPath   ::= ident ('.' ident)* ('<' type (',' type)* '>')?
lambdaType  ::= genericList? '(' params? ')' '=>' type
genericList ::= '<' genericParam (',' genericParam)* '>'
genericParam::= ident ('implements' type)?
```

- **[grammar.type]/1** `T[]` 为元素类型 T 的数组；`T*` 为指向 T 的指针；`T&` 为对 T 的引用。三者可叠加，自左向右结合（`number*[]` 为「指向 number 的指针」的数组）。
- **[grammar.type]/2** `@T` 为泛型形参引用；`classPath` 支持点分路径与显式泛型实参。

## 5.5 value 块与 operation/cast [grammar.value]

```
operation   ::= 'operation' opSymbol lambda
cast        ::= 'cast' type lambda
opSymbol    ::= '[' ']' | '(' ')' | operator
```

- **[grammar.value]/1** value 块的字面量类型只能是 `number` 或 `boolean`，否则 ill-formed。
- **[grammar.value]/2** cast 的 lambda **shall** 恰有一个参数，否则 ill-formed；operation 的 lambda **shall** 至少有一个参数（接收者）。
- **[grammar.value]/3** `[]` 与 `()` 为双 token 运算符，源码中不加引号；加引号形式 ill-formed。
- **[grammar.value]/4** 同类型多个 value 块的合并语义 unspecified。

## 5.6 表达式 [grammar.expr]

```
expression  ::= ternary
ternary     ::= logicOr ('?' expression ':' expression)?
logicOr     ::= logicAnd ('||' logicAnd)*
logicAnd    ::= bitOr ('&&' bitOr)*
bitOr       ::= bitXor ('|' bitXor)*
bitXor      ::= bitAnd ('^' bitAnd)*
bitAnd      ::= equality ('&' equality)*
equality    ::= relational (('==' | '!=') relational)*
relational  ::= shift (('<' | '>' | '<=' | '>=') shift)*
shift       ::= additive (('<<' | '>>') additive)*
additive    ::= multiplicative (('+' | '-') multiplicative)*
multiplicative ::= unary (('*' | '/' | '%') unary)*
unary       ::= prefix* postfix
prefix      ::= '++' | '--' | '!' | '~' | '-' | '*' | '&' | 'new' | '(' type ')'
postfix     ::= primary postfixOp*
postfixOp   ::= '++' | '--' | '.' ident
              | '[' expression ']'
              | ('<' type (',' type)* '>')? '(' args? ')'
primary     ::= number | string | 'true' | 'false' | 'null'
              | ident | lambda | '(' expression ')' | array
array       ::= '[' (expression (',' expression)*)? ']'
args        ::= expression (',' expression)*
```

- **[grammar.expr]/1** 优先级自低到高如上述产生式；同层二元运算左结合；三元运算右结合。
- **[grammar.expr]/2** `*` 作前缀为指针解引用，`&` 作前缀为取地址；`(T)` 作前缀为显式转换。
- **[grammar.expr]/3** 后缀调用可携带显式泛型实参（`f<number>(…)`）。
- **[grammar.expr]/4** `new C(args)` 构造 C 的实例（[runtime.new]）。

## 5.7 语句 [grammar.stmt]

```
commands    ::= blockCommand | basicCommand
blockCommand::= if | while | doWhile | for | switch | try | foreach
              | '{' commands* '}'
basicCommand::= varDecl | assign | expression ';' | await | return
              | break ';' | continue ';' | throw | vm | label | goto | delete
varDecl     ::= 'var' ident ':' type ('=' expression)? ';'
assign      ::= expression assignOp expression ';'
assignOp    ::= '=' | '+=' | '-=' | '*=' | '/=' | '%=' | '<<=' | '>>='
              | '&=' | '|=' | '^=' | '&&=' | '||='
if          ::= 'if' '(' expression ')' commands ('else' commands)?
while       ::= 'while' '(' expression ')' commands
doWhile     ::= 'do' commands 'while' '(' expression ')' ';'
for         ::= 'for' '(' varDecl* expression? ';' basicCommand* ')' commands
switch      ::= 'switch' '(' expression ')' '{'
                ('case' expression '=>' commands)*
                ('default' '=>' commands)? '}'
try         ::= 'try' commands ('catch' '(' ident ':' type ')' commands)?
                ('finally' commands)?
throw       ::= 'throw' expression ';'
await       ::= 'await' commands
return      ::= 'return' expression? ';'
label       ::= ident ':'
goto        ::= 'goto' ident ';'
delete      ::= 'delete' expression ';'
vm          ::= 'vm' '(' string (',' expression)* ')' ';'
```

- **[grammar.stmt]/1** `for` 的 init 只允许变量声明，step 只允许基本语句（不含块语句）。
- **[grammar.stmt]/2** `vm(命令, 参数…)` 为宿主直通语句；命令名与参数个数由宿主 ABI 定义（[isa.host]）。参考实现只接受 `"in"` 与 `"out"`。
- **[grammar.stmt]/3** `delete e` 释放 e 引用的堆块（[isa.ins]）。

## 5.8 lambda [grammar.lambda]

```
lambda      ::= genericList? '(' params? ')' '=>' type commands
```

- **[grammar.lambda]/1** lambda 的类型为其 lambda 类型；参数与返回类型构成调用签名。
- **[grammar.lambda]/2** lambda 为一等值：可赋值、传参、返回、存入数组。
- **[grammar.lambda]/3** lambda 体在独立作用域与帧内求值；对外部名字的引用构成捕获（[runtime.capture]）。

---

# 6 类型系统 [type]

## 6.1 类型分类 [type.kind]

| 类别 | 形式 | 说明 |
|--|--|--|
| 基本类型 | `number` `boolean` `void` | 内建值域，见 [num.model]、[num.bool] |
| 数组 | `T[]` | 元素连续存放；索引产生元素引用 |
| 指针 | `T*` | 指向 T 的引用值 |
| 引用 | `T&` | 指向存储位置的引用值，分为标识符引用与指针引用 |
| 类/接口 | 点分路径 | 实例含字段与方法 |
| 枚举 | 路径 | 其值为 number |
| 函数/lambda | `(P…) => R` | 可调用值 |
| 泛型形参 | `@T` | 仅在泛型声明内有效 |

## 6.2 引用与指针 [type.ref]

- **[type.ref]/1** 引用类型变量 **shall** 在声明处初始化，且初始化表达式 **shall** 为左值（标识符、索引、成员或解引用），否则 ill-formed。
- **[type.ref]/2** 指针是引用值的可存储形式：`&x` 取得 x 的存储位置，`*p` 得到 p 所指位置的引用；二者可被 operation 重载遮蔽（[static.op]）。
- **[type.ref]/3** 引用不引入新的存储：对引用的读即读取目标，对引用的写即写入目标。

## 6.3 数组 [type.array]

- **[type.array]/1** `T[]` 的索引 `a[i]`（i 为 number）产生元素类型的引用；越出数组边界为 UB（[ub.alloc]）。
- **[type.array]/2** 数组字面量 `[e₁,…,eₙ]` 产生含 n 个元素的数组值，元素类型为各元素类型的最小超类型。
- **[type.array]/3** 数组是值：赋值与传参复制整个数组（逐元素深复制）；数组元素本身若为聚合则递归复制。

## 6.4 子类型与相容 [type.sub]

- **[type.sub]/1** 类型 T 与 T 相容；`void` 与任何类型相容。
- **[type.sub]/2** 引用类型与其目标类型互相相容；数组/指针/函数类型按元素、目标、参数与返回类型递归相容。
- **[type.sub]/3** 类 C 与接口 I 相容当且仅当 C 实现 I（直接或经继承链）；枚举类型按路径相等比较。
- **[type.sub]/4** 其余同种基本类型（number、boolean、字面量）自反相容。

## 6.5 隐式转换 [type.cast]

- **[type.cast]/1** 当表达式 E 的类型不可赋给目标类型 T 时，编译器 **shall** 在 E 的宿主类型（类成员或 value 块）中查找**输出类型**与 T 相容的 cast，并按具体性决议唯一候选（[static.op]）。
- **[type.cast]/2** 隐式转换的适用位置：变量初始化、赋值、return、调用与构造实参、operation 实参、foreach 数据、switch case 条件、索引表达式与被索引值、显式转换 `(T)E`。
- **[type.cast]/3** 无可用 cast 时该使用点 ill-formed；cast 决议不唯一时 ill-formed。

## 6.6 泛型 [type.generic]

- **[type.generic]/1** 泛型形参以 `@T` 引用；泛型实参可显式给出（`f<number>`）或在决议时由实参类型注入。
- **[type.generic]/2** 泛型相容性按 [type.sub] 逐项检查；数目不一致 ill-formed。

## 6.7 number 模型 [num.model]

- **[num.model]/1** `number` 的运行时表示是 32 位整数（二补码）；内建值的范围为 `-2^31 … 2^31-1`，按 32 位位型解释。
- **[num.model]/2** `boolean` 的底层表示是 number 的 `0`/`1`（[num.bool]）。
- **[num.model]/3** 超出 32 位内建域的 number 值以嵌套块表示（[num.big]），其算术由标准库解释；直接对内建域外的值使用内建 BINARY 为 UB（[ub.bignum]）。

### 6.7.1 字面量取值 [num.literal]

- **[num.literal]/1** 进制字面量按声明进制换算为整数（`0x` 十六、`0b` 二、`0o` 八）；只有 `0` 前缀而无合法数字时值为 0（[lex.number]/3）。
- **[num.literal]/2** 十进制字面量若带小数部分或指数部分，为 ill-formed；check 阶段报 `number 字面量不支持小数或指数`。`number` 只表示 32 位整数，编译器不再静默截断（旧实现会把 `1.5` 当作 1）。
- **[num.literal]/3** 十进制字面量的整数部分不小于 `2^32` 时，按 [num.big] 分解为块结构。

### 6.7.2 大数分解 [num.big]

- **[num.big]/1** 大数字面量分解为 `[[hi, lo], [fhi, flo]]` 的嵌套 number 数组：
  - `hi`、`lo`：整数部分按 `2^32` 进制的高、低位（每元素 < `2^32`）；
  - `fhi`、`flo`：小数部分按同一基数分解的高、低位；无小数部分时为 `[0, 0]`。
- **[num.big]/2** 该布局是编译器与标准库之间的契约（[lib]/5）；其数值解释与算术由标准库规范定义。

### 6.7.3 内建算术 [num.arith]

- **[num.arith]/1** `+ - *` 在 32 位位型上进行；结果超出 32 位时截断为低 32 位（二补码）。
- **[num.arith]/2** `/ %` 为截断除法与取余；除数为 0 为 UB（[ub.div0]）。
- **[num.arith]/3** `<< >>` 为按位左/右移；移位位数小于 0 或不小于 32 为 UB（[ub.shift]）；`>>` 对负数按算术右移解释。
- **[num.arith]/4** `& | ^ ~` 为按位运算，按 32 位位型进行。
- **[num.arith]/5** `== != < > <= >=` 产生 boolean（以 0/1 表示）；number 的有序比较按二补码有符号解释，boolean 的比较按 0/1。
- **[num.arith]/6** `!` 要求 boolean 操作数，或命中 `!` 重载，或可经 cast 转换为 boolean；否则 ill-formed。0 得 1，其余得 0。

### 6.7.4 布尔 [num.bool]

- **[num.bool]/1** boolean 只有 `true`（1）与 `false`（0）两个值；将其他 number 值用作 boolean 是类型错误。
- **[num.bool]/2** 布尔域的 `& | ^` 与比较运算结果为 boolean。

### 6.7.5 转换 [num.conv]

- **[num.conv]/1** number 与 boolean 之间**没有**内建隐式转换；需要时由标准库以 cast 提供（[type.cast]）。
- **[num.conv]/2** 显式转换 `(T)e` 按 [static.expr]/6 的 cast 决议执行。

## 6.8 字符串模型 [str.model]

- **[str.model]/1** 字符串字面量在词法阶段完成转义解码（[lex.string]），其值为码点序列。
- **[str.model]/2** 字符串字面量的类型与值：
  - 长度 0：值为 `null`，类型按 number 处理；
  - 长度 1：类型为 number，值为该码点的打包整数（[str.encode]）；
  - 长度 ≥ 2：类型为 `number[]`，每个元素为一个码点的打包整数。
- **[str.model]/3** 字符串因此是 number 数组；索引、迭代、传参与宿主交互均以 number 数组进行。

### 6.8.1 编码 [str.encode]

- **[str.encode]/1** 每个码点先编码为 UTF-8 字节序列（码点 ≤ `0x7F` 一字节，≤ `0x7FF` 两字节，≤ `0xFFFF` 三字节，否则四字节），再按大端拼成一个 32 位整数：
  `n = (((b₀·256 + b₁)·256 + b₂)·256 + b₃)`（字节数不足四时按实际字节数）。
- **[str.encode]/2** 例：`'A'` → 65；`'中'` → `0xE4B8AD` = 14989485。
- **[str.encode]/3** 1 字节码点的打包值即 ASCII 码；空字符串不是元素，见 [str.model]/2。

### 6.8.2 宿主交互 [str.host]

- **[str.host]/1** 宿主命令（附录 B）以 number 数组接收与返回字符串；宿主 **shall** 按 [str.encode] 解码/编码。
- **[str.host]/2** 数组元素不是合法码点时为 UB（[ub.string]）。
- **[str.host]/3** 字符串的长度、比较、拼接与查找由标准库提供（[lib]/4）；`string` 关键字不构成类型（附录 A）。

---

# 7 名字与作用域 [name]

## 7.1 作用域链 [name.scope]

- **[name.scope]/1** 标识符按词法作用域链解析：内层块 → 外层块 → 包围函数 → 包围结构（module/class/interface）→ 文件级；未解析 ill-formed。
- **[name.scope]/2** 变量以其类型登记；module/class/function 以块实体登记。
- **[name.scope]/3** 同一函数帧内重复声明同名变量 ill-formed；跨函数边界（lambda 与包围函数之间）的同名声明为 shadowing，内层优先（[runtime.capture]）。
- **[name.scope]/4** 块（module/class/interface/enum）名在其父作用域内唯一；函数例外（构成重载组）。

## 7.2 this 与 up [name.this]

- **[name.this]/1** class/interface 内 `this` 指称当前实例，类型为宿主类的引用。
- **[name.this]/2** module 内 `up` 指称父块（module 自身）。

## 7.3 link 与模块 [name.link]

- **[name.link]/1** `link M as A;` 将顶层块 M 引入当前文件，别名 A 指称 M；M 不存在 ill-formed。
- **[name.link]/2** 同一文件内别名唯一，否则 ill-formed。

## 7.4 重载组 [name.overload]

- **[name.overload]/1** 同一作用域内同名函数构成重载组；调用点按 [static.call] 决议。
- **[name.overload]/2** 非函数块与函数块同名 ill-formed。

## 7.5 label 与 goto [name.label]

- **[name.label]/1** label 的作用域为其所在函数；同一函数内唯一，否则 ill-formed。
- **[name.label]/2** goto 允许前向引用；目标 label 不存在 ill-formed。
- **[name.label]/3** goto 不得跨函数边界。

---

# 8 静态语义 [static]

## 8.1 表达式 [static.expr]

- **[static.expr]/1** 内建二元运算：两侧同为 number 时结果为 number；比较运算（`== != < > <= >=`）与布尔域的 `& | ^` 结果为 boolean。
- **[static.expr]/2** 一元 `-`/`~` 要求 number；`!` 要求 boolean；前后缀 `++`/`--` 要求 number 左值或命中重载。
- **[static.expr]/3** 索引 `a[i]`：a 为数组且 i 为 number 时结果为元素引用；否则按 `[]` operation 决议。
- **[static.expr]/4** 赋值 `x = v`：v 可赋给 x 的类型（必要时经 cast）；复合赋值 `x op= v` 与 `x = x op v` 语义等价（[runtime.order]）。
- **[static.expr]/5** 三元 `c ? a : b`：a 与 b 的公共类型为结果类型；无公共类型 ill-formed。
- **[static.expr]/6** 显式转换 `(T)E`：命中输出类型为 T 的 cast，否则 ill-formed。
- **[static.expr]/7** 数组字面量：元素类型取各元素类型的最小超类型；无可用的公共类型时 ill-formed。

## 8.2 语句 [static.stmt]

- **[static.stmt]/1** `return e` 要求 e 可赋给函数返回类型（必要时 cast）；无值 `return` 要求返回类型为 void；否则 ill-formed。
- **[static.stmt]/2** `throw e` 无类型约束。
- **[static.stmt]/3** `delete e` 要求 e 为引用类型。
- **[static.stmt]/4** `break`/`continue` 只能出现在循环内；否则 ill-formed。
- **[static.stmt]/5** `catch (x: T)` 中 T 为 catch 变量的类型；catch 变量在 catch 体内可见。
- **[static.stmt]/6** `switch` 的 case 条件 **shall** 与 switch 条件同类型（必要时经 cast）；case 条件不要求常量。

## 8.3 条件语境 [static.cond]

- **[static.cond]/1** if/while/do-while/for 的条件为 boolean 时直接使用；否则求值语义为“条件 ≠ null”（真当且仅当值非 null）。switch 的条件不转为 boolean，按 [runtime.loop]/7 与各 case 比较。

## 8.4 调用决议 [static.call]

- **[static.call]/1** 调用 `f(a₁,…,aₙ)` 的候选为同名重载组全体；候选按形参个数、泛型实参、实参相容性筛选（实参可经 cast 相容）。
- **[static.call]/2** 精确相容（无需 cast）的候选优先于需要 cast 的候选。
- **[static.call]/3** 具体性决议：若存在形参比候选更具体的其他候选，则该候选被淘汰；具体性比较要求两者形参个数相同。
- **[static.call]/4** 恰有一个存活候选则决议成功；零个或多个 ill-formed。
- **[static.call]/5** `new C(args)` 按 `constructor` 重载组决议；无匹配构造 ill-formed。
- **[static.call]/6** `unstatic` 成员调用以接收者作为隐式实参与其余实参一同传递（其位置见 [isa.call]/4）；接收者 **shall** 与该成员的宿主类型相容。

## 8.5 operation/cast 决议 [static.op]

- **[static.op]/1** operation 的候选来自接收者类型（类成员或 value 块）中同名运算符的 operation；按参数相容性筛选后具体性决议，必须唯一。
- **[static.op]/2** cast 的候选来自源类型中输出类型与目标相容的 cast；按输出具体性决议，必须唯一。
- **[static.op]/3** 决议成功的使用点绑定到被选中 operation/cast 的指称（`运算符@序号` / `cast@序号`）；绑定是编译期的，运行期不可改变。

## 8.6 诊断 [static.diag]

- **[static.diag]/1** 全部静态诊断 **shall** 在检查阶段以异常抛出；消息 **shall** 非空并包含 1 基行号（**should** 含列号与源行文本）。
- **[static.diag]/2** 存在任一静态诊断时编译器 **shall** 不产出二进制。
- **[static.diag]/3** 诊断消息的措辞不作规定；实现 **should** 保持稳定，便于工具匹配。

---

# 9 运行时行为 [runtime]

本章描述**可观测行为**；实现可以采用任意机制产生相同行为。语法糖的落地方式不属于本章。

## 9.1 求值顺序 [runtime.order]

- **[runtime.order]/1** 语句按出现顺序依次求值。
- **[runtime.order]/2** 二元运算：先左后右，再产生结果；同层运算按左结合顺序求值。
- **[runtime.order]/3** 一元/后缀运算：先求值操作数。
- **[runtime.order]/4** 赋值 `x = v`：先求值 v，再求值 x 的存储位置，最后写入（值语义复制）。
- **[runtime.order]/5** 复合赋值 `x op= v` 的可观测行为与 `x = x op v` 一致：按 [runtime.order]/2 与 /4 的顺序求值 x 与 v，计算后写回 x。
- **[runtime.order]/6** 调用：实参自左向右求值，随后求值被调指称，随后发生调用。
- **[runtime.order]/7** 三元 `c ? a : b`：先求 c，仅求值被选中分支。
- **[runtime.order]/8** 数组字面量：元素自左向右求值并写入。
- **[runtime.order]/9** `&&`/`||`/`!=` 无内建求值顺序；其语义由标准库 operation 定义（[lib]），缺省时为 UB（[ub.logic]）。
- **[runtime.order]/10** 表达式语句：求值并丢弃结果。
- **[runtime.order]/11** lambda 表达式求值时建立捕获环境；lambda 体在被调用时才求值。

## 9.2 存储与变量 [runtime.var]

- **[runtime.var]/1** 变量声明在其函数帧内引入一个位置；有初始化器时声明即执行初始化。
- **[runtime.var]/2** 无初始化器的声明其内容为 null（[runtime.null]）。
- **[runtime.var]/3** 标识符读取求值为其当前内容；标识符作为左值或取地址目标时求值为其存储位置。
- **[runtime.var]/4** 被捕获变量的存储位于声明者帧内；lambda 内对其读写经捕获链直达该位置。
- **[runtime.null]/1** null 为独立值，表示“无值”；未初始化变量、无值 `return`、空字符串字面量均求值为 null。
- **[runtime.null]/2** 非 boolean 条件按“值 ≠ null”判定真伪（[static.cond]/1）。

## 9.3 函数调用 [runtime.call]

- **[runtime.call]/1** 函数名指称函数实体；重载组按 [static.call] 决议。
- **[runtime.call]/2** 调用以栈传参，被调函数执行至返回；返回值为 `return` 的表达式的值（值语义复制）。
- **[runtime.call]/3** 无值 `return` 交付 null；void 函数执行至末尾等同无值返回。
- **[runtime.call]/4** 非 void 函数执行至末尾而无显式 `return` 为 UB（[ub.ret]）。
- **[runtime.call]/5** `unstatic` 成员调用时，接收者作为隐式实参与其余实参一同传递，并绑定到函数的接收者参数。
- **[runtime.call]/6** lambda 调用：lambda 值即函数实体；调用点以其为目标发起调用，实参按签名传递。

## 9.4 对象与构造 [runtime.new]

- **[runtime.new]/1** `new C(a₁,…,aₙ)` 创建一个 C 的实例，并以该实例为接收者调用 `C.constructor`，实参为 a₁..aₙ。
- **[runtime.new]/2** 构造函数的帧块即实例的存储：构造返回时该帧块继续存活；实例字段在帧块内的布局由实现定义。
- **[runtime.new]/3** 构造函数体内 `this` 指称该实例；构造体结束时的返回值为该实例，`new` 表达式的值即该实例。
- **[runtime.new]/4** 实例的成员访问 `a.f`/`a.m()` 以实例为接收者；`unstatic` 方法与构造函数的接收者绑定规则相同。
- **[runtime.new]/5** 无构造函数的类使用空构造；有参构造缺失 ill-formed（[static.call]/5）。

## 9.5 lambda 与捕获 [runtime.capture]

- **[runtime.capture]/1** lambda 体引用包围函数的局部变量或形参构成**捕获**；捕获为引用语义，双向可见。
- **[runtime.capture]/2** 捕获环境在 lambda 求值时建立，记录声明者帧的位置；捕获变量按其在声明者帧内的偏移访问。
- **[runtime.capture]/3** 帧块为堆分配；声明者返回后帧块继续存活，lambda 及其捕获可逃逸（赋值、传参、返回均安全）。
- **[runtime.capture]/4** lambda 值为其函数实体；调用点以此为动态目标，并将调用环境作为隐式接收环境。
- **[runtime.capture]/5** lambda 内声明与捕获变量同名的局部为 shadowing：内层优先，此后对内层名字的引用不再构成捕获。
- **[runtime.capture]/6** 对捕获变量的赋值即对声明者变量本身的赋值；声明者的后续赋值对 lambda 可见。

## 9.6 循环与跳转 [runtime.loop]

- **[runtime.loop]/1** `while (c) body`：重复求值 c，为真时执行 body；c 为假时结束。
- **[runtime.loop]/2** `do body while (c)`：先执行 body 一次，再按 while 的规则重复。
- **[runtime.loop]/3** `for (init; c; step) body`：执行 init（一次），随后循环求值 c、body、step；c 为假时结束。
- **[runtime.loop]/4** `break` 终止最近层循环；`continue` 结束本轮 body，转入 step（for）或条件求值（while/do-while）。
- **[runtime.loop]/5** `foreach (v: data) body`：对 data 的每个元素依次以 v 绑定并执行 body；data 为数组时按元素顺序迭代。非数组的 data **shall** 可经 cast 转换为数组（[type.cast]）。
- **[runtime.loop]/6** label/goto 提供函数内非结构控制转移；转移不调整任何运行期栈。
- **[runtime.loop]/7** switch：求值条件一次；依次以 `==` 比较各 case 条件，首个相等者执行其 commands；全不相等时执行 default；无 fallthrough。

## 9.7 异常 [runtime.exc]

- **[runtime.exc]/1** `throw e` 以 e 的值为异常值引发中断（[isa.int]）。
- **[runtime.exc]/2** 中断被最近的外围 `try` 捕获，catch 变量绑定异常值；catch 体执行后执行 finally（若存在）。
- **[runtime.exc]/3** finally 在 try 正常结束与 catch 结束后各执行一次。
- **[runtime.exc]/4** 无处理块覆盖的中断为 UB（[ub.throw]）。
- **[runtime.exc]/5** 异常值可为任意类型；catch 变量类型与异常值不相容时的转换行为由实现定义。

## 9.8 协程 [runtime.await]

- **[runtime.await]/1** `await commands` 将 commands 作为独立协程启动；当前执行流不阻塞，二者的相对执行顺序 unspecified。
- **[runtime.await]/2** 协程共享进程的堆与宿主资源；对共享变量的并发访问无同步保证。

## 9.9 宿主直通 [runtime.vm]

- **[runtime.vm]/1** `vm(命令, 参数…)` 按宿主 ABI（[isa.host]）执行宿主命令；命令名为字符串字面量。
- **[runtime.vm]/2** 参考实现仅定义 `"in"`（调用宿主命令）与 `"out"`（取回宿主结果）两种命令名；其他命令名为 UB。

---

# 10 编译器实现契约 [tool]

## 10.1 入口 [tool.entry]

一致性编译器 **shall** 暴露一个默认导出的编译函数：

```typescript
type Plugin = (pipeline: PeepholeTool[], config: any) => PeepholeTool[]

function compile(
    code: string[],          // 源文件文本数组，顺序对应输入顺序
    plugin?: Plugin[],       // 插件链，缺省为空
    config?: any             // 实现定义；随管线传递
): Buffer                    // 符合第 13 章的二进制
```

- **[tool.entry]/1** `code` 中每个元素为一个完整源文件；文件的相对顺序不改变语义（模块以名字解析）。
- **[tool.entry]/2** 检查阶段存在诊断时 `compile` **shall** 抛出异常；异常消息 **shall** 非空并包含全部诊断。
- **[tool.entry]/3** `config` 的内容与用途由实现定义；未识别字段 **should** 被忽略。

## 10.2 管线与阶段 [tool.pipeline]

管线由 8 个顺序阶段组成，每个阶段是具有 `name` 与 `run(param)` 的对象：

| # | 阶段 | 输入 → 输出 | 契约 |
|--|--|--|--|
| 1 | `lexer` | `string[]` → token 序列的序列 | 第 4 章 |
| 2 | `parser` | token 序列 → AST | 第 5 章 |
| 3 | `check` | AST → AST（写入静态属性）并收集诊断 | 第 6–8 章 |
| 4 | desugar | AST → AST | 语义保持重写；规则属实现细节 |
| 5 | `hir` | AST → 带槽号的 IR 树 | 第 11 章 |
| 6 | `ir` | IR 树 → 指令块集合 | 第 12 章 |
| 7 | `optimize` | 指令块集合 → 指令块集合 | 保持可观测行为不变 |
| 8 | `generate` | 指令块集合 → `Buffer` | 第 13 章 |

- **[tool.pipeline]/1** 阶段顺序 **shall** 如上行；各阶段的内部组织 unspecified。
- **[tool.pipeline]/2** 检查阶段内部可分批遍历 AST；分批方式不改变诊断义务。
- **[tool.pipeline]/3** 优化阶段 **may** 是恒等变换；不得改变程序可观测行为。
- **[tool.pipeline]/4** 各阶段 **may** 共享配置对象，但不得依赖未在本文档中规定的输入。

## 10.3 插件 [tool.plugin]

- **[tool.plugin]/1** 插件接收完整管线数组与配置，返回替换后的管线；可插入、替换、移除任意阶段。
- **[tool.plugin]/2** 被插件替换或移除的阶段不再受本文档约束；未被替换阶段的输出契约仍适用。
- **[tool.plugin]/3** 插件导致的行为为 UB（[ub.foreign]）。

## 10.4 诊断 [tool.diag]

- **[tool.diag]/1** 诊断至少包含：消息文本、1 基行号；**should** 包含 1 基列号与源行文本。
- **[tool.diag]/2** 单次编译可产生多条诊断；编译器 **should** 尽可能报告全部诊断而不是遇错即停。
- **[tool.diag]/3** 诊断语言不作规定。

## 10.5 命令行工具链 [tool.cli]

参考工具链以项目配置文件驱动，文件名 `slang.json`：

| 字段 | 类型 | 含义 |
|--|--|--|
| `name`/`version`/`author`/`license` | string | 项目元数据 |
| `ignore` | string[] | 发布打包时排除的路径片段 |
| `optimize` | number | 优化级别（0–2） |
| `output` | string | 产物文件名，缺省补 `.sbin` 后缀 |
| `venv.dir` | string | 工具链目录 |
| `venv.compiler`/`venv.vm` | string | 工具链版本标识 |
| `venv.compiler_version`/`venv.vm_version` | string | 小版本标识 |
| `dependency` | `{name,version}[]` | 依赖 |
| `lib.local`/`lib.data` | string / `{name,version}[]` | 本地库目录与已安装库 |
| `lock` | `{name,dependencies}[]` | 依赖锁（可选） |

- **[tool.cli]/1** `slang compiler` 读取 `slang.json`，动态导入 `<venv.dir>/compiler.js`（ESM，默认导出为 [tool.entry] 的 `compile`），收集项目内全部 `.sl` 源文件（排除 `venv.dir` 与 `node_modules`，按路径排序），以 `config = {optimize}` 调用 `compile`，并将返回的二进制写入 `<output>.sbin`。
- **[tool.cli]/2** `slang run` 以产物路径为唯一参数启动 `<venv.dir>/vm`（Windows 下补 `.exe`）。
- **[tool.cli]/3** `slang go` 依次执行 `compiler` 与 `run`。
- **[tool.cli]/4** 工具链退出码：0 表示成功；非 0 表示诊断、IO 或宿主错误。

## 10.6 产物 [tool.artifact]

- **[tool.artifact]/1** 产物为第 13 章定义的二进制，**shall** 自包含（不依赖外部符号表或常量池）。
- **[tool.artifact]/2** 产物的块顺序不作规定；入口块号 **shall** 由块 0 的引导指令确定（[ir.register]）。

---

# 11 中间表示契约 [ir]

## 11.1 块与槽 [ir.block]

- **[ir.block]/1** 每个函数（含 lambda、构造函数、operation、cast）分配唯一**块号**；块号与槽号共享同一 id 空间。
- **[ir.block]/2** 每个函数帧分配一个**帧基址槽**；帧内参数、局部与临时以**帧内偏移**指称，绝对槽号 = 基址 + 偏移。
- **[ir.block]/3** 编译期分配的块号与槽号构成 id 空间前缀；运行期堆分配 **shall** 从该前缀之后开始（[binfmt]/2）。
- **[ir.block]/4** 全局临时槽与帧基址槽 **shall** 标记为线程独占（[isa.ins] `THREAD_ONLY`），以支持多执行流。

## 11.2 函数注册与入口 [ir.register]

- **[ir.register]/1** 块 0 为注册区；对每个函数，块 0 **shall** 将「符号槽 ← 该函数的块号」以间接写固定下来。
- **[ir.register]/2** 入口块号为 `main` 函数的体块；块 0 的引导指令为 `JMP(value(entry槽), frame=0)`，其中 entry 槽在注册区末尾固定。
- **[ir.register]/3** 函数引用（函数名、lambda 值）在运行期解析为块号；不得依赖编译期地址。

## 11.3 标签 [ir.label]

- **[ir.label]/1** label 在其函数内静态分配块号；goto 与 label 经块号对接。
- **[ir.label]/2** label 所在位置 **shall** 结束当前块并以 `JMP(label块号, frame=0)` 收尾，goto 产生同样的跳转（[isa.flow]）。

## 11.4 捕获 [ir.capture]

- **[ir.capture]/1** lambda 帧块末尾含捕获区，记录声明者帧块的位置；捕获变量以其声明者帧内偏移经捕获区访问。
- **[ir.capture]/2** 捕获区的布局由编译器决定，但 **shall** 保证 lambda 逃逸后捕获仍然有效（帧块堆分配）。

---

# 12 指令集交换契约 [isa]

本章是编译器与虚拟机之间的交换契约。一致性编译器 **shall** 产出本章定义的指令序列；一致性虚拟机 **shall** 按本章语义执行。

## 12.1 编码 [isa.enc]

- **[isa.enc]/1** 每条指令 16 字节：4 字节操作码 + 3 个 4 字节大端参数 `(v1,v2,v3)`；缺失参数按 `reg 0` 填充。
- **[isa.enc]/2** 操作码 = `(基号 + 子号) × 8 + 寻址位`；寻址位 = `(v1 为 value ? 4 : 0) + (v2 为 value ? 2 : 0) + (v3 为 value ? 1 : 0)`。
- **[isa.enc]/3** 基号表：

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

- **[isa.enc]/4** BINARY 子号：`add 0 / sub 1 / mul 2 / div 3 / mod 4 / shl 5 / shr 6 / and 7 / or 8 / xor 9 / eq 10 / grt 11 / smr 12`；BINARY 的完整基号 = `23 + 子号`。

## 12.2 操作数模型 [isa.op]

| 位置 | `reg n` | `value n` |
|--|--|--|
| 目标（左值） | 槽 n ← 源 | p ← 槽 n 的内容；*p ← 源（间接写） |
| 源（右值） | 立即数 n | 槽 n 的内容 |

- **[isa.op]/1** 操作数角色（目标/源）由具体指令定义：MOV/ALLOC/BINARY 等首操作数为目标，其余为源；OFFSET_SET/OFFSET_GET 的 `obj` 为堆块基址（源），`idx` 为下标值（立即数或槽内容），`val`/`dst` 为数据槽。
- **[isa.op]/2** 同一形式在不同角色下含义不同：目标 `reg n` 写槽 n，源 `reg n` 是立即数 n；目标 `value n` 经槽 n 内容间接写，源 `value n` 取槽 n 内容。

## 12.3 指令语义 [isa.ins]

| 指令 | 形式 | 语义 |
|--|--|--|
| MOV dst, src | 2 | 按 [isa.op] 写入（值语义复制） |
| REF dst, src | 2 | dst ← 引用值（指向 src 内容所指位置） |
| ALLOC dst, size | 2 | dst ← 新分配堆块的基址，块含 size 个槽；块独立于帧存活 |
| THREAD_ONLY slot | 1 | 将 slot 标记为线程独占：每个执行流持有独立副本 |
| NOT dst, src | 2 | dst ← !src（src 为 0 得 1，否则 0） |
| BIT_NOT dst, src | 2 | dst ← ~src（按 32 位取反） |
| BINARY op, dst, l, r | 3 | dst ← l op r，语义见 [num.arith] |
| OFFSET_SET obj, idx, val | 3 | obj[idx] ← val（obj 为堆块基址，obj[idx] = obj + idx） |
| OFFSET_GET dst, obj, idx | 3 | dst ← obj[idx]；idx 越界为 UB（[ub.alloc]） |
| PUSH x / POP dst | 1 | 值栈：PUSH value n 入栈槽 n 的内容，PUSH reg n 入栈槽 n 的引用；POP 弹出并按 [isa.op] 写入 dst |
| DELETE obj, idx | 2 | 释放 obj[idx] 引用的堆块 |
| IN oper, target | 2 | 调用宿主命令 oper，参数为 target（[isa.host]） |
| OUT oper, target | 2 | 取回宿主结果写入 target（[isa.host]） |
| INT data | 1 | 以 data 槽内容为异常值引发中断 |
| INT_REGISTER block | 1 | 注册中断处理块 |
| INT_GET dst | 1 | 取当前异常值写入 dst |

## 12.4 控制转移 [isa.flow]

- **[isa.flow]/1** target 的解释由操作数形式决定，与 frame 无关：`reg n` 为立即数块号 n；`value n` 为槽间接（槽 n 的内容为块号）。
- **[isa.flow]/2** `frame` 标记进入方式：`frame=0` 为跳转（不压栈）；`frame=1` 为调用（压栈，返回时恢复调用点）。
- **[isa.flow]/3** JZ/CZ/TZ 为带条件的 JMP/CALL/THREAD（target, frame, cond）：cond 槽内容为 1 时执行，为 0 时跳过。
- **[isa.flow]/4** 块尾：由调用进入的块执行至末尾视同 RET，返回调用点；由 `frame=0` 跳转进入的块 **shall** 以显式 `JMP` 收尾。无调用帧的块执行至末尾即运行时结束。
- **[isa.flow]/5** goto/label 的编译见 [ir.label]。

## 12.5 调用约定 [isa.call]

- **[isa.call]/1** 帧模型：每个函数帧由一条 `ALLOC` 建立（帧块）；帧基址保存于帧基址槽，帧内变量以基址 + 偏移指称。
- **[isa.call]/2** 调用方序列：`PUSH value(自身帧基址槽)`（保存帧链）→ 逐实参自左向右求值并 `PUSH value(实参)` → `CALL(target, frame=1)` → 非 void 调用 `POP dst`（接收返回值）→ `POP`（恢复帧基址槽）。
- **[isa.call]/3** 被调方序列：`ALLOC 帧基址槽, size` 开帧 → 按形参声明顺序的**逆序** `POP value(形参槽)` 接收实参 → 执行函数体 → 非 void 以 `PUSH value(结果)` 交付返回值，void 不推返回值 → `RET`。
- **[isa.call]/4** `unstatic` 函数的接收者是声明顺序中的**最后一个**形参，因此调用方把接收者作为最后一个实参压栈、被调方以逆序第一个 `POP` 接收。
- **[isa.call]/5** 构造函数的帧块即实例存储（[runtime.new]/2）；构造函数按普通函数调用，无接收者实参，`this` 由运行环境绑定到该帧块。
- **[isa.call]/6** lambda 帧除参数与局部外含捕获区；捕获区记录声明者帧的位置（[ir.capture]）。
- **[isa.call]/7** 实参与被调方的临时槽随 `RET` 一并出栈；调用方在 `CALL` 后 **shall** 按 [isa.call]/2 的序列恢复栈。

## 12.6 中断 [isa.int]

- **[isa.int]/1** `INT_REGISTER block` 保存当前帧并登记处理块；`INT data` 以 data 为异常值转入处理块；`INT_GET dst` 取出异常值。
- **[isa.int]/2** 中断不改变值栈的可见内容（实现可保存并恢复调用帧）。

## 12.7 宿主 ABI [isa.host]

- **[isa.host]/1** `IN oper, target`：`oper` 为命令字（number），`target` 为参数槽；命令字集合与参数格式由宿主定义（参考宿主见附录 B）。
- **[isa.host]/2** 宿主结果经结果栈交付，`OUT oper, target` 将栈顶结果写入 `target`。
- **[isa.host]/3** 字符串以 number 数组表示：每个元素为一个码点的 UTF-8 字节按大端拼成的 32 位整数（[str.encode]）。
- **[isa.host]/4** 非法码点（> U+10FFFF 或代理区）转换为 UB。

---

# 13 交换二进制格式 [binfmt]

```
'SLANG'             5 字节魔数
'bzx-ins1'          8 字节格式版本
uint64BE            id 空间总长（块号与槽号的上界）
'CODE_START'
  ('BLOCK_START' uint32BE 块号 (16 字节指令)* 'BLOCK_END')*
'CODE_END'
```

- **[binfmt]/1** 无常量池：立即数与函数块号直接内联于指令操作数。
- **[binfmt]/2** id 空间总长是编译期分配的块号与槽号上界；运行期堆分配 **shall** 从该上界之后开始。
- **[binfmt]/3** 块以任意顺序出现；解析器 **shall** 按块号索引，而非按出现顺序。
- **[binfmt]/4** 文件结束标记缺失、魔数不匹配或块不完整时，虚拟机 **shall** 拒绝执行（非良构产物）。

---

# 14 标准库依赖 [lib]

- **[lib]/1** 以下 operation 由标准库提供，签名与语义由标准库规范定义；缺失时相关使用点为 UB（[ub.logic]）：`!=`、`&&`、`||`。
- **[lib]/2** 上述之外的运算符内建于 [static.expr] 与第 12 章。
- **[lib]/3** number 的任意精度算术（超过 32 位的值）由标准库在 uint32 块上实现；直接对内建域外的值使用内建 BINARY 为 UB（[ub.bignum]）。
- **[lib]/4** 字符串与容器设施由标准库提供；字符串以 number 数组为底层表示（[str.model]）。
- **[lib]/5** 字面量分解出的块布局（[num.big]）是编译器与标准库之间的契约，由标准库规范定义。

---

# 15 未定义行为索引 [ub]

| 条目 | 触发 |
|--|--|
| [ub.mod] | 互斥修饰符同时出现，或同一修饰符重复出现 |
| [ub.logic] | 使用 `!=`/`&&`/`||` 而标准库未提供对应 operation |
| [ub.bignum] | 对超出 32 位内建域的值使用内建 BINARY 运算 |
| [ub.div0] | 内建除法/取模的除数为 0 |
| [ub.shift] | 内建移位的位数 ≥ 32 |
| [ub.ret] | 非 void 函数执行至末尾而无显式 `return` |
| [ub.alloc] | 索引越出数组/堆块边界 |
| [ub.throw] | 无处理块覆盖的中断 |
| [ub.enc] | 生成阶段遇到未定义编码输入（undefined/NaN 一律写 0） |
| [ub.foreign] | 插件替换或移除阶段后的行为 |
| [ub.string] | 非法码点（> U+10FFFF 或代理区）经宿主转换 |
| [ub.vm] | `vm` 语句使用未定义的命令名 |

---

# 16 附录

## 附录 A 关键字与符号 [annex.kw]

**保留字**：`link module class enum interface implements function var as operation cast value of new delete await try catch finally throw foreach vm if else switch case default for while do break continue return public private static unstatic async sync number boolean string void null true false`

**运算符与定界符**：`+ - * / % & | ^ ~ ! << >> && || == != >= <= > < = += -= *= /= %= <<= >>= &&= ||= &= |= ^= ++ -- => ? : . , ; ( ) [ ] { } @`

- **[annex.kw]/1** `string`、`of`、`function` 为保留字，当前语法未赋予其产生式；以这些名字声明标识符 ill-formed。
- **[annex.kw]/2** `true`/`false` 为 boolean 字面量；`null` 为 null 字面量。

## 附录 B 参考宿主命令字 [annex.host]

参考宿主以命令字 number 分派 `IN`；参数与结果的类型如下（`arr` 为 number 数组，`num` 为 number，`bool` 以 0/1 表示）：

| 命令字 | 名称 | 参数 | 结果 |
|--|--|--|--|
| 0 | print | arr | 无 |
| 1 | input | 无 | arr |
| 2 | writeText | arr 路径, arr 内容 | bool |
| 3 | writeBinary | arr 路径, arr 内容 | bool |
| 4 | readText | arr 路径 | arr |
| 5 | readText（兼容） | arr 路径 | arr |
| 6 | create | arr 路径 | bool |
| 7 | mkdir | arr 路径 | bool |
| 8 | rmdir | arr 路径 | bool |
| 9 | remove | arr 路径 | bool |
| 10 | exists | arr 路径 | bool |
| 11 | isFile | arr 路径 | bool |
| 12 | isDir | arr 路径 | bool |
| 13 | command | arr 命令行 | 无 |
| 14 | list | arr 目录 | arr 数组 |
| 15 | cwd | 无 | arr |
| 16 | homedir | 无 | arr |
| 17 | sleep | num 毫秒 | 无 |
| 18 | args | 无 | arr 数组 |
| 19 | net.connect | arr 地址 | num 连接号 |
| 20 | net.send | num 连接号, arr 数据 | 无 |
| 21 | net.recv | num 连接号 | arr |
| 22 | stop | 无 | 无 |

- **[annex.host]/1** 命令字集合与语义由宿主定义；上表为参考实现，其他宿主 **may** 扩展或替换。

## 附录 C 诊断 [annex.diag]

编译器 **should** 覆盖以下诊断类别（措辞不作规定）：

| 类别 | 示例触发 |
|--|--|
| 词法 | 未闭合字符串、无法识别的字符 |
| 语法 | 缺少 `;`、括号不匹配、顶层出现非块构造 |
| 名字 | 未解析标识符、重复声明、label 重复、goto 目标缺失 |
| 类型 | 赋值/返回/实参类型不相容、引用未初始化、条件类型不可用 |
| 重载 | 候选为零或决议不唯一、泛型实参数目不符 |
| cast | 无可用 cast、cast 决议不唯一 |
| 控制流 | break/continue 不在循环内、goto 跨函数 |

## 附录 D 一致性检查清单 [annex.conform]

| # | 检查项 | 依据 |
|--|--|--|
| 1 | 所有良构程序被接受并产出可执行二进制 | [conform]/1 |
| 2 | 所有非良构程序被诊断且不产出二进制 | [conform]/2 |
| 3 | 诊断包含 1 基行号 | [conform]/3 |
| 4 | 工具链接口与 [tool.entry] 一致 | [tool.entry] |
| 5 | 产物符合第 13 章字节布局 | [binfmt] |
| 6 | 第 9 章的可观测行为在一致性虚拟机上成立 | [conform]/6 |
| 7 | 重载/cast 决议唯一且具体性正确 | [static.call]、[static.op] |
| 8 | number 字面量与内建运算语义符合第 6.7 节 | [num.literal]、[num.arith] |
| 9 | 字符串字面量的类型与编码符合 6.8 节 | [str.model]、[str.encode] |

## 附录 E 修订历史 [annex.history]

| 版本 | 日期 | 说明 |
|--|--|--|
| 1.0 | — | 初版：词法、语法、静态语义、运行时、ISA、二进制格式 |
| 1.1 | 2026-12 | 重写：补齐工具链契约、HIR/IR 契约、number 与字符串模型、宿主 ABI、一致性清单；移除语法糖改写规则（属实现细节）；修正调用约定与 `this` 的表述 |
