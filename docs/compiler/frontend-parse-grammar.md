# 编译器前端 · Slang 文法定义层

- 模块路径：`compiler/src/core/frontend/parse/grammar/slang`
- 职责：用 `parse/utils/grammar.ts` 的组合子（`$`）声明 Slang 语言全部产生式——文件/块层（block.ts）、表达式（expr.ts）、语句（stmt.ts）、类型（type.ts）；只做形状声明，不做 AST 构造（构造在 `parse/factory/slang`）。
- 约定：`$.s/.o/.c/.r/.w` 分别构造 Seq/Or/Optional/Repeat/While 组合子；第一个参数是产生式的 `name`（工厂分发与 `key` 登记的键）。字面量与 token 类型也会按序进入 `MatchResult.index`。

---

## grammar/slang/block.ts —— 文件与块层产生式

### FileGrammar（导出入口）

```ts
export function FileGrammar()
```

**输入**：无（文法定义）。**输出**：`$.s('file', $.r('link', LinkGrammar()), $.r('children', BlockGrammar()))`。**行为**：文件 = 任意条 link 行 + 任意个顶层块；两个 `RepeatGrammar` 恒产出 `MatchResult`（可为空 `index`），分别登记在 `key['link']`、`key['children']`。

### LinkGrammar

```ts
function LinkGrammar()
```

**行为**：`'link' IDENTIFIER 'as' ($.w('as', name_chain, ','))`；`key['as']` 为 WhileGrammar 结果，其 `index` 是若干 `name_chain` 子匹配。

### ModifierGrammar

**行为**：`$.r('modifier', $.o('modifier_data', 'public'|'static'|'private'|'instance'))`；重复调用可累积任意修饰符，`key['modifier_data']` 只保留最后一个。

### BlockGrammar

**行为**：`$.o('block', Module, Interface, Class, Function, Using, Enum, Variable, Operation, Cast)` 九选一；被 Module/Interface/Class 的 `children` 递归引用（模块内可嵌块）。

### ModuleGrammar / InterfaceGrammar / ClassGrammar / FunctionGrammar / UsingGrammar / EnumGrammar / VariableGrammar / OperationGrammar / CastGrammar

各产生式形状（`generic` 段均为 `$.c('generic', $.s('generic','<', $.w('generic_list', generic_item, ','), '>'))`，`generic_item = $.s('generic_data', IDENTIFIER, $.c('extends','extends',TypeGrammar()))`；`param` 段均为 `$.w('param', $.s('param_item', IDENTIFIER, ':', TypeGrammar()), $.s('',','))`）：

| 产生式 | 形状（简写） | 关键捕获 |
|---|---|---|
| ModuleGrammar | `modifier IDENTIFIER ':' 'module' '{' children '}'` | `key['children']`=块 repeat |
| InterfaceGrammar | `modifier ID ':' 'interface' generic? '{' children '}'` | 同上 |
| ClassGrammar | `modifier ID ':' 'class' generic? ('extends' Type)? ('implements' Type)? '{' children '}'` | `key['extends']`/`key['implements']`/`key['children']` |
| FunctionGrammar | `modifier ID ':' 'function' generic? Type '(' param? ')' Stmt` | `index[5]`=返回类型、`index[9]`=函数体 |
| UsingGrammar | `modifier ID ':' 'using' generic? Type` | `index[5]`=被别名类型 |
| EnumGrammar | `modifier ID ':' 'enum' '{' children(ident repeat) '}'` | `key['children']` |
| VariableGrammar | `modifier ID ':' Type ($.c('value', $.s('value','='), ExprGrammar()))?` | `key['value']`=可选结果（内含 `'='` seq 与 `key['expr']`） |
| OperationGrammar | `modifier ID ':' 'operation' ($.o('op', SYMBOL|IDENTIFIER)) '(' param? ')' Type Stmt` | `index[4]`=op、`index[8]`=返回、`index[9]`=体 |
| CastGrammar | `modifier ID ':' 'cast' Type '(' param? ')' Stmt` | `index[4]`=目标类型、`index[8]`=体 |

### 已知行为注意点

- 各组合子只声明形状；能否实际匹配取决于引擎（`utils/grammar.ts`）——当前 `OrGrammar` 对类实例分支做对象展开复制会丢失 `match` 方法（详见 frontend-parse-model.md 注意点），故含真实分支的 `$.o(...)`（包括本文件全部多分支产生式）在匹配时抛 `TypeError`。
- `ClassGrammar` 的捕获名是 `'extends'`/`'implements'`，消费方（ClassFactory）需按此名取键。
- `VariableGrammar` 的可选值捕获 `$.c('value', ...)`：失配时 OptionalGrammar 返回的是**部分结果**（含空的 `'='` seq 子匹配），而非空 `name` 结果（引擎死代码兜底，见 model 文档）。

---

## grammar/slang/expr.ts —— 表达式产生式（优先级链）

`ExprGrammar()`（导出）：`$.o('expr', ternary → logic_or → logic_and → or → xor → and → equality → relational → shift → add → mul → prefix)`，二元层全部左结合，`ternary` 为 `cond '?' true ':' false`。

### 一元前缀（PrefixExprGrammar，优先级最高）

| 函数 | 形状 |
|---|---|
| IncPrefixExprGrammar | `$.s('inc_prefix','++',PrefixExprGrammar())` |
| DecPrefixExprGrammar | `$.s('dec_prefix','--',PrefixExprGrammar())` |
| CastPrefixExprGrammar | `$.s('cast_prefix','(',TypeGrammar(),')',PrefixExprGrammar())` |
| NotExprGrammar / BitNotExprGrammar | `'!'` / `'~'` + Prefix |
| PlusExprGrammar / MinusExprGrammar | `'+'` / `'-'` + Prefix |

`PrefixExprGrammar = $.o('prefix', 上表全部, PostfixExprGrammar)`。

### 后缀（PostfixExprGrammar）

| 函数 | 形状 | 关键捕获 |
|---|---|---|
| IncPostfixExprGrammar / DecPostfixExprGrammar | `Postfix '++' / '--'` | `index[0]`=子表达式 |
| IndexPostfixExprGrammar | `Postfix '[' Expr ']'` | `index[0]`、`index[2]` |
| MemberPostfixExprGrammar | `Postfix '.' IDENTIFIER` | `index[2]`=成员名 token |
| ArgPostfixExprGrammar | `Postfix '<' $.w('generic',Type,',') '>' '(' $.w('param',Expr,',') ')'` | `key['generic']`、`key['param']` |

`PostfixExprGrammar = $.o('postfix', 上表全部, PrimaryExprGrammar)`。

### PrimaryExprGrammar

`$.o('primary', Number, String, Boolean, Null, Identifier, Parenthesized, Array, Lambda)`，其中：

- `NumberLiteralGrammar = $.s('number', TokenType.NUMBER)`；`StringLiteralGrammar` 同理 STRING；
- `BooleanLiteralGrammar = $.o('boolean', $.s('boolean','true'), $.s('boolean','false'))`；`NullLiteralGrammar = $.s('null','null')`；
- `IdentifierExprGrammar = $.s('identifier', TokenType.IDENTIFIER)`；
- `ParenthesizedExprGrammar = $.s('parenthesized','(',ExprGrammar(),')')`——子 ExprGrammar 结果名为 `'expr'`，经 `key.set(result.name,...)` 登记为 `key['expr']`；
- `LambdaExpGrammar = $.s('lambda', generic(seq), '(', $.w('param', param_iden, ','), ')', '=>', TypeGrammar(), StmtGrammar())`，generic 段形状同 block 层（`key['generic_list']` 为 WhileGrammar 结果，项为 `generic_data`）；param 的 WhileGrammar 结果登记为 `key['param']`，项为 `param_iden`；
- `ArrayExprGrammar = $.s('array','[', $.w('array_data', $.r('expr'), $.s('',',')), ']')`。

### 已知行为注意点

- `ArrayExprGrammar` 的元素子规则写作 `$.r('expr')`——**零规则的 RepeatGrammar**：它不消耗任何 token 且恒产出真值结果，数组元素永远无法捕获、`]` 也无法对齐。应为 `ExprGrammar()`（或命名捕获），当前数组文法实际不可用。
- `ArgPostfixExprGrammar` 的 `generic`/`param` 都是 WhileGrammar：无实参时也产出空 `MatchResult`（`key` 恒有这两键）。
- 与引擎缺陷叠加的问题同 block.ts 注意点第一条。

---

## grammar/slang/stmt.ts —— 语句产生式

`StmtGrammar()`（导出）= `$.o('stmt', stmt_line, LabelStmtGrammar, stmt_block)`；`stmt_line` = `$.o('stmt_data', goto/delete/var_decl/assign/expr_stmt/await/return/throw/break/continue) ';'`；`stmt_block` = `$.o('stmt_block', switch/if/do_while/while/for/foreach/try/list_stmt)`。

| 产生式 | 形状 | 关键捕获/index |
|---|---|---|
| VarDeclStmtGrammar | `'var' ID ':' Type ($.c('value', $.s('','='), ExprGrammar()))?` | `index[1]`=名、`index[3]`=类型、`key['value']`/`key['expr']` |
| AssignStmtGrammar | `Expr ($.o('op', '=','+=','-=','*=','/=','%=','<<=','>>=','&=','^=','|=','&&=')) Expr` | `index[0]/[1]/[2]`、`key['op']` |
| ExprStmtGrammar | `ExprGrammar()` | `index[0]` |
| AwaitStmtGrammar | `'await' StmtGrammar()` | `index[1]` |
| ReturnStmtGrammar | `'return' ($.c('expr', ExprGrammar()))?` | `key['expr']`=可选结果（其 `index[0]` 才是值表达式） |
| ThrowStmtGrammar | `'throw' Expr` | `index[1]` |
| BreakStmtGrammar / ContinueStmtGrammar | `'break'` / `'continue'` | — |
| LabelStmtGrammar | `IDENTIFIER ':'` | `index[0]`=名 |
| GotoStmtGrammar | `'goto' IDENTIFIER` | `index[1]`=目标 |
| DeleteStmtGrammar | `'delete' Expr` | `index[1]` |
| IfStmtGrammar | `'if' '(' Expr ')' Stmt ($.c('else','else',Stmt))?` | `index[2]`=条件、`index[4]`=then、`key['else']` |
| SwitchStmtGrammar | `'switch' '(' Expr ')' $.r('case', SwitchCaseStmtGrammar) ($.c('default','default','=>',Stmt))?` | `index[2]`=条件、`key['case']`/`key['default']` |
| SwitchCaseStmtGrammar | `'case' Expr '=>' Stmt` | `index[1]`/`index[3]` |
| WhileStmtGrammar | `'while' '(' Expr ')' Stmt` | `index[2]`/`index[4]` |
| DoWhileStmtGrammar | `'do' Stmt 'while' '(' Expr ')' ';'` | `index[1]`=体、`index[4]`=条件 |
| ForStmtGrammar | `'for' '(' $.s('init',VarDeclStmtGrammar) ';' $.s('cond',ExprGrammar) ';' $.s('step',ExprGrammar) ')' Stmt` | `index[2]/[4]/[6]/[8]` |
| ForeachStmtGrammar | `'foreach' '(' IDENTIFIER ':' ExprGrammar ')' StmtGrammar` | `index[2]`=名、`index[4]`=序列、`index[6]`=体 |
| TryStmtGrammar | `'try' Stmt ($.c('catch','catch','(',ID,':',Type,')',Stmt))? ($.c('finally','finally',Stmt))?` | `key['catch']`/`key['finally']` |
| ListStmtGrammar | `$.s('list_stmt',)`——**零规则** | 无任何捕获 |

### 已知行为注意点

- `ListStmtGrammar` 是零规则 SeqGrammar：匹配空输入恒成功，不捕获任何语句；`'{'`/`'}'` 都不在产生式里，块语句实际无法消费花括号。
- `ForeachStmtGrammar` 不含类型段（`IDENTIFIER ':' Expr`），而 ForeachStmtFactory 按 `index[3]` 读类型（见 factory 文档注意点）。
- 字面量分号/括号按序占 `index` 位，工厂按索引取值时必须计入。

---

## grammar/slang/type.ts —— 类型产生式

`TypeGrammar()`（导出）= `$.o('type', Number, Boolean, Void, Pointer, Ref, Array, Lambda, Auto, Custom)`。

| 产生式 | 形状 | 关键捕获/index |
|---|---|---|
| NumberTypeGrammar / BooleanTypeGrammar / VoidTypeGrammar / AutoTypeGrammar | `'number'` / `'boolean'` / `'void'` / `'auto'` | — |
| PointerTypeGrammar | `TypeGrammar '*'` | `index[0]`=内层 |
| RefTypeGrammar | `TypeGrammar '&'` | `index[0]` |
| ArrayTypeGrammar | `TypeGrammar '[]'` | `index[0]` |
| LambdaTypeGrammar | `$.s('generic','<',$.w('generic_list',$.s('generic_data',ID,$.c('extends','extends',Type)),',','>')` + `$.s('param','(',$.w('param_list',$.s('param_data',ID,':',Type)),')')` + `'=>' Type` | `key['generic']→key['generic_list']`、`key['param']→key['param_list']`、`index[3]`=返回 |
| CustomTypeGrammar | `$.w('custom_name',$.s('chain',ID),',')` + `$.s('generic','<',$.w('generic_list',TypeGrammar(),','),'>')` | `key['custom_name']`、`key['generic']→key['generic_list']` |

### 已知行为注意点

- `CustomTypeGrammar` 的 `generic` 段是**必选**的 SeqGrammar（非 `$.c`）：不带 `<...>` 的自定义类型无法命中该产生式；同时 LambdaType 的 `param` 段也是必选。
- `CustomTypeGrammar` 的 `generic_list` 元素是裸 `TypeGrammar()`（项名即 `'type'`），没有 `generic_data` 包装——与 block 层、lambda 层的泛型项形状不一致，消费方取键时需分别对待。
- `LambdaTypeGrammar` 的 `generic_data` 把约束类型包在 `$.c('extends', ...)` 内：约束的 TypeGrammar 结果登记在 `extends` 可选结果的 `key['type']` 下，两级访问。