# 编译器前端 · Slang 文法定义层

- 模块路径：`compiler/src/core/frontend/parse/grammar`（`slang/`、`sasm/`、`shared.ts`、`type.ts`）
- 职责：用 `parse/utils/grammar.ts` 的组合子（`$`）声明语言产生式——只做形状声明，不做 AST 构造（构造在 `parse/factory/slang` 与 `parse/factory/sasm`）。
- 约定：`$.t/.s/.o/.c/.r/.w/.u/.a` 分别构造 Token/Seq/Or/Optional/Repeat/While/Call/Alias 组合子；第一个参数是产生式 `name`，也是工厂分发的键；组合子语义与数据契约见 `frontend-parse-model.md`。
- 注册约定：每个文法文件导出 `xxx_rule_register(rule:CallGrammar)`，把本文件产生式写入 `rule.set_rule(name, rule)` 并返回该 `CallGrammar`。`$.u(name, rule_name)` 引用在 `CallGrammar.std` 非空时使用共享规则表解析，`CallGrammar` 对同一规则在同一游标位置的重入调用返回 `null`。
- 公共段：`grammar/shared.ts` 提供 `GenericIden`（`<` `generic_item` while `,` `>`，项为 `name` + 可选 `extends type`）、`ParamIden`（`(` `param` while `,` `)`，项为 `name ':' type`）、`GenericData`（`<` `generic_list` while `,` `>`）；`grammar/slang/shared.ts` 提供 `ParamData`（`param_list` 项为 `$.u('param_item','expr')`）；`grammar/sasm/shared.ts` 提供 sasm 版 `ParamData`（项为 `$.u('param_item','operand')`）。

---

## grammar/slang/block.ts —— 文件与块层产生式

### block_rule_register(rule:CallGrammar)

```ts
export function block_rule_register(rule:CallGrammar)
```

**输入**：根规则表。**输出**：登记后的 `CallGrammar`。**行为**：`set_rule('block', BlockGrammar).set_rule('file', SlangFileGrammar)`。

### SlangFileGrammar（导出常量）

```ts
export const SlangFileGrammar=$.s('file',$.r('link',LinkGrammar),$.r('children',$.u('children','block')))
```

**行为**：文件 = 任意条 `link` 行 + 任意个顶层块；`link` 为 `LinkGrammar` repeat，`children` 为 `$.u('children','block')` repeat。

### LinkGrammar / ModifierGrammar

- **LinkGrammar**：`'link' name 'as' as`，`as = $.w('as', $.s('name_chain', name), ',')`；`as` 捕获项是 `name_chain` 子匹配（内含 `name` token）。
- **ModifierGrammar**：`$.r('modifier', $.o('modifier_data', 'public'|'static'|'private'|'instance'))`，零次匹配返回空 repeat。

### BlockGrammar 及九个块产生式

`$.o('block', Module, Interface, Class, Function, Using, Enum, Variable, Operation, Cast)`。各产生式形状（`generic` 段用 `GenericIden`，`param` 段用 `ParamIden`）：

| 产生式 | 形状（简写） | 关键捕获 |
|---|---|---|
| ModuleGrammar | `modifier name ':' 'module' '{' children '}'` | `children`=块 repeat（经 `$.u`） |
| InterfaceGrammar | `modifier name ':' 'interface' generic '{' children '}'` | `generic`、`children` |
| ClassGrammar | `modifier name ':' 'class' generic ('extends' Type)? ('implements' Type)? '{' children '}'` | `extends`/`implements` 可选节点内含 `type` 别名引用 |
| FunctionGrammar | `modifier name ':' 'function' generic Type param Stmt` | `type`(返回)、`stmt`(体)、`param` |
| UsingGrammar | `modifier name ':' 'using' generic Type` | `type` |
| EnumGrammar | `modifier name ':' 'enum' '{' children(name 项 while) '}'` | `children` 项为 `children_item` 子匹配 |
| VariableGrammar | `modifier name ':' Type value?` | `type`、`value` 可选（内含 `expr` 引用） |
| OperationGrammar | `modifier name ':' 'operation' op param Type Stmt` | `op`、`type`、`stmt`、`param` |
| CastGrammar | `modifier name ':' 'cast' Type param Stmt` | `type`、`stmt`、`param` |

---

## grammar/slang/expr.ts —— 表达式产生式

### expr_rule_register(rule:CallGrammar)

**输入**：根规则表。**输出**：登记后的 `CallGrammar`。**行为**：仅 `set_rule('expr', ExprGrammar)`；`postfix` 与 `prefix` 作为内联序列产生式存在于表达式链中，不单独登记规则名。

### 结构要点

- **`no_operation` 可选标记**：可带操作标记的表达式产生式在序列最前插入 `$.c('no_operation', $.s('no_operator', 'operator'))`。源文本出现 `operator` 关键字时该可选节点非空，工厂据此把 `operation` 置 `false`；未出现时为空的 Optional 节点，工厂计算为 `true`。
- **二元链**：`Mul → Add → Shift → Relational → Equality → And → Xor → Or → LogicAnd → LogicOr` 十层，每层为 `$.o('binary', 多个 $.s('binary', 可选no_operation, $.a('left',下层), $.t('op',符号), $.a('right',下层)), 下层)`。每个二元备选序列的首项为可选 `no_operation`；末尾备选为下一层/前缀表达式。
- **三元**：`$.s('ternary', $.a('cond', LogicOr), '?', $.u('left','expr'), ':', $.u('right','expr'))`。
- **后缀**：`PostfixExprGrammar = $.s('postfix', 可选no_operation, $.a('primary', PrimaryExprGrammar), $.r('fix_list', $.o('fix', inc '++' / dec '--' / index '[' expr ']' / member '.' name / arg GenericData ParamData)))`。`fix_list` 以 repeat 迭代消费后缀修正符。
- **前缀**：`PrefixExprGrammar = $.s('prefix', 可选no_operation, $.r('fix_list', $.o('fix', inc '++' / dec '--' / cast type 'to' / not '!' / bit_not '~' / plus '+' / minus '-' / new 'new')), $.a('primary', PostfixExprGrammar))`。`fix_list` 在前、操作数在后，操作数结果别名为 `primary` 供工厂读取；`cast` 分支匹配 `type 'to'` 后的表达式。
- **primary**：`$.o('primary', number, string, boolean, null, identifier, parenthesized, array, lambda)`；`parenthesized = '(' $.u('expr','expr') ')'`；`array = '[' $.w('array_data', $.u('expr','expr'), ',') ']'`；`lambda = GenericIden ParamIden '=>' $.u('type','type') $.u('stmt','stmt')`。

---

## grammar/slang/stmt.ts —— 语句产生式

### stmt_rule_register(rule:CallGrammar)

**行为**：`set_rule('stmt', StmtGrammar)`。

### 结构要点

- **StmtGrammar**：`$.o('stmt', stmt_line, label, stmt_block)`；
  - `stmt_line = $.s('stmt_line', $.o('stmt_data', goto/delete/var_decl/assign/expr_stmt/await/内嵌stmt/throw/break/continue), ';')`；
  - `stmt_block = $.o('stmt_block', switch/if/do_while/while/for/foreach/try/lock/list)`。
- **VarDeclStmtGrammar**：`$.s('var_decl', 可选no_operation, 'var', name, ':', $.u('type','type'), $.c('value','=',$.u('init','expr')))`。
- **AssignStmtGrammar**：`$.s('assign', 可选no_operation, $.u('left','expr'), op 备选, $.u('right','expr'))`，`op` 备选包括 `=`、`+=`、`-=`、`*=`、`/=`、`%=`、`<<=`、`>>=`、`&=`、`^=`、`|=`、`&&=`。
- **IfStmtGrammar**：`'if' '(' cond ')' then else?`，`else = $.c('else','else',$.u('else','stmt'))`。
- **SwitchStmtGrammar**：`'switch' '(' expr ')' case repeat default?`；`case = $.s('switch_case','case',value,'=>',stmt)`；`default` 为 `$.c('default','default','=>',$.u('default','stmt'))`。
- **ForStmtGrammar**：`'for' '(' init ';' cond ';' step ')' stmt`；`init` 用 `$.a('init',VarDeclStmtGrammar)`。
- **ForeachStmtGrammar**：`'foreach' '(' name ':' expr ')' stmt`。
- **TryStmtGrammar**：`try stmt 'catch' '(' name ':' type ')' stmt 'finally' stmt`（catch 与 finally 段均为必需）。
- **ListStmtGrammar**：`'{' $.u('stmt','stmt') '}'`（花括号内匹配单条语句）。
- **LockStmtGrammar**：`'lock' '(' expr ')' stmt`。
- 其余无子结构的语句：`break`、`continue`、`label`（`name ':'`）、`goto`（`'goto' name`）、`await`（`'await' stmt`）、`throw`（`'throw' expr`）、`delete`（`'delete' expr`）、`do_while`（`'do' stmt 'while' '(' expr ')'`）、`while`（`'while' '(' expr ')' stmt`）。

---

## grammar/type.ts 与 grammar/shared.ts —— 类型与公共段

### type_rule_register(rule:CallGrammar)

**行为**：`set_rule('type', TypeGrammar)`。

### TypeGrammar

`$.o('type', AutoTypeGrammar, FixTypeGrammar)`：

- `AutoTypeGrammar`：`'auto'` 字面量 seq，位于 `FixTypeGrammar` 之前。
- `FixTypeGrammar = $.s('fix_type', $.o('type', number_type, boolean_type, void_type, lambda_type, custom_type), $.r('fix_list', $.o('fix', pointer '*', reference '&', array '[' ']')))`：基础类型放进 `type` 子结果；后缀指针/引用/数组作为可重复 `fix_list` 项按出现顺序收集，数组后缀匹配独立的 `'['` 与 `']'` 两个 token。
- `number/boolean/void`：字面量 seq。
- `lambda_type`：`GenericIden ParamIden '=>' $.u('type','ret_type')`。
- `custom_type`：`$.w('custom_name', chain, ',') + GenericData`；`GenericData` 内的 `$.u('type','type')` 实参通过共享规则表递归解析。

---

## grammar/sasm —— SASM 产生式

- `grammar/sasm/zone.ts`：`zone_rule_register` 将 `SAsmFileGrammar` 登记到 `'file'`：`$.s('file', $.r('defines', DefineGrammar))`；`DefineGrammar = $.w('name', chain, '.') GenericIden ParamIden '{' $.r('zones', ZoneGrammar) '}'`；`ZoneGrammar = $.s('zone', name, ':', $.r('body', $.u('command','command')))`，`body` 逐项经 `$.u('command','command')` 解析命令。
- `grammar/sasm/command.ts`：`command_rule_register` 注册 `'command'`；`decl = 'decl' no_operation? type name operand?`（`operand` 为 `$.c('operand', $.u('operand','operand'))`），`assign = no_operation? left '=' right`；`operand_command = $.s('operand_command', $.u('operand','operand'))`；`ret/push/lock/int/delete/in` 引用 `literal_operand` 或操作数；`int_set` 捕获键为 `catch`；`jmp` 捕获 `label`；`jz` 捕获 `cond/true/false`；`await` 为 `$.t('body', IDENTIFIER)`；`unlock` 无子项。
- `grammar/sasm/operand.ts`：`operand_rule_register` 注册 `operand` 与 `literal_operand`；`literal_operand = $.o('literal', number/string/boolean/null/identifier)`，`identifier` 匹配 `'%' name`；一元操作数（`address/deref/plus/minus/not/bit_not/post_inc/post_dec/pre_inc/pre_dec`）在助记符前带可选 `no_operation`；`cast`（`'cast' type operand`）、`alloc`（`'alloc' size`）、`pop`、`out`、`int_get`、`member`（`'member' operand name`）无 `no_operation`；`index`（`'index' operand index`）、`call`（`'call' operand GenericData ParamData`）、`binary`（`op` 备选 `add/sub/mul/div/mod/eq/ne/lt/le/gt/ge/and/or/xor/lsh/rsh`，`left/right` 操作数）带可选 `no_operation`。
