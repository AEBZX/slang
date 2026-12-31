# 编译器前端 · Slang 文法定义层

- 模块路径：`compiler/src/core/frontend/parse/grammar`（`slang/`、`sasm/`、`shared.ts`、`type.ts`）
- 职责：用 `parse/utils/grammar.ts` 的组合子（`$`）声明语言产生式——只做形状声明，不做 AST 构造（构造在 `parse/factory/slang` 与 `parse/factory/sasm`）。
- 约定：`$.t/.s/.o/.c/.r/.w/.u/.a` 分别构造 Token/Seq/Or/Optional/Repeat/While/Call/Alias 组合子；第一个参数是产生式 `name`，也是工厂分发的键；组合子语义与数据契约见 `frontend-parse-model.md`。
- 注册约定：每个文法文件导出 `xxx_rule_register(rule:CallGrammar)`，把本文件产生式写入调用方的规则表（`set_rule`）。`CallGrammar` 在运行时使用静态共享规则表 `CallGrammar.std`（由 `ParseDriver` 的 `GrammarDriver` 设置并恢复），并带左递归活动保护；`$.u` 引用的普通规则可用，左递归形式由保护直接返回 `null`。
- 公共段：`grammar/shared.ts` 提供 `GenericIden`（`<` `generic_item` while `,` `>`，项为 `name` + 可选 `extends type`）、`ParamIden`（`(` `param_item` while `,` `)`，项为 `name ':' type`）、`GenericData`（`<` `generic_list` while `,` `>`）；`grammar/slang/shared.ts` 提供 `ParamData`（`param_list` 项为 `$.u('param_item','expr')`）；`grammar/sasm/shared.ts` 提供 sasm 版 `ParamData`（项为 `$.u('param_item','operand')`）。

---

## grammar/slang/block.ts —— 文件与块层产生式

### block_rule_register(rule:CallGrammar)

```ts
export function block_rule_register(rule:CallGrammar)
```

**输入**：根规则表。**输出**：登记后的 `CallGrammar`。**行为**：`set_rule('block', BlockGrammar).set_rule('file', SlangFileGrammar)`（本提交把 `FileGrammar` 重命名为 `SlangFileGrammar`，避免与 sasm 侧同名导出冲突）。

### SlangFileGrammar（导出常量，本提交由 FileGrammar 更名）

```ts
export const SlangFileGrammar=$.s('file',$.r('link',LinkGrammar),$.r('children',$.u('children','block')))
```

**行为**：文件 = 任意条 `link` 行 + 任意个顶层块；`link` 为 `LinkGrammar` repeat，`children` 为 `$.u('children','block')` repeat。共享规则表生效后 `children` 可解析块。

### LinkGrammar / ModifierGrammar

- **LinkGrammar**：`'link' name 'as' as`，`as = $.w('as', $.s('name_chain', name), ',')`；`as` 捕获项是 `name_chain` 子匹配（内含 `name` token）。
- **ModifierGrammar**：`$.r('modifier', $.o('modifier_data', 'public'|'static'|'private'|'instance'))`，零次匹配返回空 repeat。

### BlockGrammar 及九个块产生式

`$.o('block', Module, Interface, Class, Function, Using, Enum, Variable, Operation, Cast)`。各产生式形状（`generic` 段用 `GenericIden`，`param` 段用 `ParamIden`）：

| 产生式 | 形状（简写） | 关键捕获 |
|---|---|---|
| ModuleGrammar | `modifier name ':' 'module' '{' children '}'` | `children`=块 repeat（经 `$.u`） |
| InterfaceGrammar | `modifier name ':' 'interface' generic? '{' children '}'` | `generic`、`children` |
| ClassGrammar | `modifier name ':' 'class' generic? ('extends' Type)? ('implements' Type)? '{' children '}'` | `extends`/`implements` 可选节点内含 `type` 别名引用 |
| FunctionGrammar | `modifier name ':' 'function' generic? Type param Stmt` | `type`(返回)、`stmt`(体)、`param` |
| UsingGrammar | `modifier name ':' 'using' generic? Type` | `type` |
| EnumGrammar | `modifier name ':' 'enum' '{' children(name 项 while) '}'` | `children` 项为 `children_item` 子匹配 |
| VariableGrammar | `modifier name ':' Type value?` | `type`、`value` 可选（内含 `expr` 引用） |
| OperationGrammar | `modifier name ':' 'operation' op param Type Stmt` | `op`、`type`、`stmt`、`param` |
| CastGrammar | `modifier name ':' 'cast' Type param Stmt` | `type`、`stmt`、`param` |

---

## grammar/slang/expr.ts —— 表达式产生式

### expr_rule_register(rule:CallGrammar)

**输入**：根规则表。**输出**：登记后的 `CallGrammar`。**行为**：仅 `set_rule('expr', ExprGrammar)`。`7416cfc` 将原先独立的 `postfix`/`prefix` 规则合并进表达式主链，不再单独注册 `postfix`/`prefix` 规则名。

### 结构要点

- **`no_operation` 可选标记**：可带操作标记的表达式产生式在序列最前插入 `$.c('no_operation', $.s('no_operator', 'operator'))`。源文本出现 `operator` 关键字时该可选节点非空，工厂据此把 `operation` 置 `false`；未出现时可选节点为空，工厂默认 `true`。
- **二元链**：`Mul → Add → Shift → Relational → Equality → And → Xor → Or → LogicAnd → LogicOr` 十层，每层 `$.o('binary', 多个 $.s('binary', 可选no_operation, $.a('left',下层), $.t('op',符号), $.a('right',下层)), 下层)`。可选 `no_operation` 位于每个二元备选序列的首项；若作为 `$.o` 的独立分支，`OptionalGrammar` 恒真会抢先匹配空串并吞掉整条表达式链。
- **三元**：`$.s('ternary', $.a('cond', LogicOr), '?', $.u('left','expr'), ':', $.u('right','expr'))`。
- **后缀**：`PostfixExprGrammar = $.s('postfix', 可选no_operation, $.a('primary', PrimaryExprGrammar), $.r('fix_list', $.o('fix', inc '++' / dec '--' / index '[' expr ']' / member '.' name / arg GenericData ParamData)))`。`fix_list` 以 repeat 迭代消费后缀修正符，替代旧左递归 `$.u('expr','postfix')` 形态，`x++`、`a.b` 等后缀形式可由共享规则表正常解析。
- **前缀**：`PrefixExprGrammar = $.s('prefix', 可选no_operation, $.r('fix_list', $.o('fix', inc '++' / dec '--' / cast type 'to' / not '!' / bit_not '~' / plus '+' / minus '-' / new 'new')), $.a('primary', PostfixExprGrammar))`。**本轮复核与修复**：`7416cfc` 原稿把 `PostfixExprGrammar` 写在 `fix_list` 之前，导致前缀修正符（尤其 `+`/`-`）在操作数之后被 greedy 消费，`1+2` 被误解析为 `prefix` 而非 `binary`；`f67bcbb` 已把操作数移到 `fix_list` 之后但将别名误写为 `prefix`，与 `PrefixFactory` 按 `'primary'` 取操作数的契约不符（真实管线触发 `Cannot set properties of null`）。现统一为 `fix_list` 在前、操作数在后的顺序，并把 `PostfixExprGrammar` 别名恢复为 `primary` 供工厂读取。`cast` 分支为新文法采用的 `type to expr` 形态。
- **primary**：`number/string/boolean/null/identifier/parenthesized/array/lambda`；`array = '[' $.w('array_data', $.u('expr','expr'), ',') ']'`；`lambda = GenericIden ParamIden '=>' $.u('type','type') $.u('stmt','stmt')`；`ternary` 无 `no_operation`。
- **本轮修复（风格）**：移除 `7416cfc` 在 `grammar/slang/expr.ts` 中遗留的未使用导入 `PrefixExpr`。

---

## grammar/slang/stmt.ts —— 语句产生式

### stmt_rule_register(rule:CallGrammar)

**行为**：`set_rule('stmt', StmtGrammar)`。

### 结构要点

- **StmtGrammar**：`$.o('stmt', stmt_line, label, stmt_block)`；
  - `stmt_line = $.s('stmt_line', $.o('stmt_data', goto/delete/var_decl/assign/expr_stmt/await/内嵌stmt/throw/break/continue), ';')`；
  - `stmt_block = $.o('stmt_block', switch/if/do_while/while/for/foreach/try/lock/list)`。
- **VarDeclStmtGrammar**：`$.s('var_decl', 可选no_operation, 'var', name, ':', $.u('type','type'), $.c('value','=',$.u('init','expr')))`（本提交加入操作标记）。
- **AssignStmtGrammar**：`$.s('assign', 可选no_operation, $.u('left','expr'), op 备选, $.u('right','expr'))`（本提交加入操作标记）。
- **IfStmtGrammar**：`'if' '(' cond ')' then else?`，`else = $.c('else','else',$.u('else','stmt'))`。
- **SwitchStmtGrammar**：`'switch' '(' expr ')' case repeat default?`；`case = $.s('switch_case','case',value,'=>',stmt)`；`default` 为 `$.c('default','default','=>',$.u('default','stmt'))`。
- **ForStmtGrammar**：`'for' '(' init ';' cond ';' step ')' stmt`；`init` 用 `$.a('init',VarDeclStmtGrammar)`。
- **TryStmtGrammar**：`try` 体 + 强制 `catch (name: Type) body` + 强制 `finally body`（作者确认的设计）。
- **ListStmtGrammar**：`'{' $.u('stmt','stmt') '}'`（仅单语句块，多条语句块仍未支持）。
- **LockStmtGrammar**：`'lock' '(' expr ')' stmt`。
- **自引用限制**：`stmt` 通过 `$.u('stmt','stmt')` 自引用时受左递归活动保护影响；`for/if/while` 的 `$.u('cond','expr')`、`$.u('type','type')` 等非递归引用可工作。

---

## grammar/type.ts 与 grammar/shared.ts —— 类型与公共段

### type_rule_register(rule:CallGrammar)

**行为**：`set_rule('type', TypeGrammar)`。

### TypeGrammar

`$.o('type', AutoTypeGrammar, FixTypeGrammar)`：

- `AutoTypeGrammar`：`auto` 字面量 seq；必须排在 `FixTypeGrammar` 前，否则 `auto` 会被 `custom_type` 的标识符链吞掉而解析为 `fix_type(custom_type("auto"))`。
- `FixTypeGrammar = $.s('fix_type', $.o('type', number_type, boolean_type, void_type, lambda_type, custom_type), $.r('fix_list', $.o('fix', pointer '*', reference '&', array '[' ']')))`：基础类型放进 `type` 子结果，后缀指针/引用/数组作为可重复 `fix_list` 项按出现顺序收集，不再使用 `$.u('type','type')` 左递归，也不再有分支遮蔽问题。
- `number/boolean/void`：字面量 seq。
- `array` 后缀必须是分离的 `'['`、`']'` 两个 token（词法 `SYMBOL_LIST` 只定义了单独的 `[`、`]`，原 `'[]'` 单 token 永远无法匹配）；本轮已修复为 `'[', ']'`。
- `lambda_type`：`GenericIden ParamIden '=>' $.u('type','ret_type')`。
- `custom_type`：`$.w('custom_name', chain, ',') + GenericData`；`GenericData` 内 `$.u('type','type')` 实参经共享规则表递归解析。
- **本轮修复**：类型文法保持 `fix_type` 形态；补上 `fix_type` 工厂注册、修复 `array` 方括号 token、把 `AutoTypeGrammar` 提到 `FixTypeGrammar` 前，并同步更新类型语法与工厂测试（启用指针/数组/泛型实参用例）。

---

## grammar/sasm —— SASM 产生式

- `grammar/sasm/zone.ts`：`zone_rule_register` 注册 `SAsmFileGrammar`（本提交由 `FileGrammar` 更名）到 `'file'`：`$.s('file', $.r('defines', DefineGrammar))`；`DefineGrammar = $.w('name', chain, '.') GenericIden ParamIden '{' $.r('zones', ZoneGrammar) '}'`；`ZoneGrammar = $.s('zone', name, ':', $.r('body', $.u('command','command')))`。`$.u('command','command')` 依赖共享规则表。
- `grammar/sasm/command.ts`：`command_rule_register` 注册 `'command'`；`decl` 与 `assign` 首部加入可选 `no_operation`：`decl [no_operation] type name operand?`、`[no_operation] left '=' right`；`int_set` 捕获键为 `catch`；`await` 为 `$.t('body', IDENTIFIER)`；`ret/push/lock/int/jz/delete/in` 的操作数引用 `literal_operand`。`operand_command` 改为 `$.s('operand_command', $.u('operand','operand'))` 显式包装（本轮修复：此前为直通 `$.u`，结果 `name` 保持操作数种类、工厂无法按 `operand_command` 分发）。
- `grammar/sasm/operand.ts`：`operand_rule_register` 注册 `operand` 与 `literal_operand`；`literal_operand` 为 `number/string/boolean/null/identifier`（identifier 需 `%` 前缀）；一元命令操作数（`address/deref/plus/minus/not/bit_not/post_inc/post_dec/pre_inc/pre_dec`）在助记符前带可选 `no_operation`；`cast`、`alloc`、`pop`、`out`、`int_get`、`member` 无操作标记；`index`、`call`（带 `'call'` 助记符）、`binary`（`op` 为 `add/sub/mul/div/mod/eq/ne/lt/le/gt/ge/and/or/xor/lsh/rsh`）带可选 `no_operation`；`member` 为本轮新增产生式 `'member' $.u('operand','operand') IDENTIFIER`，捕获子操作数 `operand` 与成员名 `name`。

---

## 已知行为注意点

1. **其余左递归形式仍不可解析**（引擎级，作者将自行处理）：表达式与类型后缀已由 `fix_list` 迭代形式替代，不再依赖左递归；但 `stmt`/`block` 等仍通过 `$.u` 自引用，由活动保护直接返回 `null`（如部分嵌套语句/嵌套模块形式仍无法匹配）；需引入记忆化左递归或改写文法为迭代形式。既有 `stmt`/`block` 相关用例保持 `test.skip`，类型后缀/泛型实参用例已在本轮启用。
2. **类型层顺序与词法约束**：`AutoTypeGrammar` 必须排在 `FixTypeGrammar` 前，否则 `auto` 被 `custom_type` 吞掉；数组后缀必须匹配分离的 `[`、`]` token，不能用 `'[]'` 单 token。本轮均已修复。
3. **二元链回溯开销**：十层优先级 × 多运算符备选，每层重复解析左操作数；表达式解析仍可能指数级耗时，后续建议改为迭代/表驱动或加入通用 packrat 缓存。
4. **`list` 仅匹配单条语句**；`try` 的 catch/finally 为强制段（作者确认）；裸 `try` 整句失配。
5. **sasm `member` 新语法**：确定为 `member <operand> <name>`，对应 `MemberOperand(value,name)`；本轮新增产生式与工厂对齐。
