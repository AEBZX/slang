# 编译器前端 · Slang 文法定义层

- 模块路径：`compiler/src/core/frontend/parse/grammar`（`slang/`、`sasm/`、`shared.ts`、`type.ts`）
- 职责：用 `parse/utils/grammar.ts` 的组合子（`$`）声明语言产生式——只做形状声明，不做 AST 构造（构造在 `parse/factory/slang` 与 `parse/factory/sasm`）。
- 约定：`$.t/.s/.o/.c/.r/.w/.u/.a` 分别构造 Token/Seq/Or/Optional/Repeat/While/Call/Alias 组合子；第一个参数是产生式 `name`，也是工厂分发的键；组合子语义与数据契约见 `frontend-parse-model.md`。
- 注册约定：每个文法文件导出 `xxx_rule_register(rule:CallGrammar)`，把本文件产生式写入调用方的规则表（`set_rule`）。规则表目前是实例私有（引擎缺陷，见 model 文档），文法内部经 `$.u` 的相互引用因此失效——本文同时记录每个产生式的「当前可解析性」。

---

## grammar/slang/block.ts —— 文件与块层产生式

### block_rule_register(rule:CallGrammar)

```ts
export function block_rule_register(rule:CallGrammar)
```

**输入**：根规则表。**行为**：`set_rule('block', BlockGrammar)`、`set_rule('file', FileGrammar)`。

### FileGrammar

```ts
export const FileGrammar=$.s('file', $.r('link', LinkGrammar), $.r('children', $.u('children','block')))
```

**行为**：文件 = 任意条 link 行 + 任意个顶层块引用。`link` 为 WhileGrammar 形 repeat；`children` 为 repeat 包裹的 `$.u` 引用——**当前因 CallGrammar 规则表未共享，children 恒为空**（缺陷见 model 文档），顶层块无法经该入口解析。

### LinkGrammar / ModifierGrammar

- **LinkGrammar**：`'link' name 'as' as`，`as = $.w('as', $.s('name_chain', name), ',')`；`as` 捕获项是 `name_chain` 子匹配（内含 `name` token）。
- **ModifierGrammar**：`$.r('modifier', $.o('modifier_data', 'public'|'static'|'private'|'instance'))`，零次匹配返回空 repeat。

### BlockGrammar 及九个块产生式

`$.o('block', Module, Interface, Class, Function, Using, Enum, Variable, Operation, Cast)`。各产生式形状（`generic` 段用 `shared.ts` 的 `GenericIden`，`param` 段用 `ParamIden`）：

| 产生式 | 形状（简写） | 关键捕获 |
|---|---|---|
| ModuleGrammar | `modifier name ':' 'module' '{' children '}'` | `children`=块 repeat（经 $.u，当前恒空） |
| InterfaceGrammar | `modifier name ':' 'interface' generic? '{' children '}'` | `generic`、`children` |
| ClassGrammar | `modifier name ':' 'class' generic? ('extends' Type)? ('implements' Type)? '{' children '}'` | `extends`/`implements` 可选节点内含 `type` 别名引用 |
| FunctionGrammar | `modifier name ':' 'function' generic? Type param Stmt` | `type`(返回)、`stmt`(体)、`param` |
| UsingGrammar | `modifier name ':' 'using' generic? Type` | `type` |
| EnumGrammar | `modifier name ':' 'enum' '{' children(name 项 while) '}'` | `children` 项为 `children_item` 子匹配 |
| VariableGrammar | `modifier name ':' Type value?` | `type`、`value` 可选（内含 `expr` 别名引用） |
| OperationGrammar | `modifier name ':' 'operation' op param Type Stmt` | `op`、`type`、`stmt`、`param` |
| CastGrammar | `modifier name ':' 'cast' Type param Stmt` | `type`、`stmt`、`param` |

---

## grammar/slang/expr.ts —— 表达式产生式

### expr_rule_register(rule:CallGrammar)

**行为**：`set_rule('expr', ExprGrammar)`、`set_rule('postfix', PostfixExprGrammar)`、`set_rule('prefix', PrefixExprGrammar)`。

### 结构要点

- **二元链**：`Mul → Add → Shift → Relational → Equality → And → Xor → Or → LogicAnd → LogicOr` 十层，每层形如 `$.o('binary', seq('binary', $.a('left',下层), op, $.a('right',下层)), 下层)`——操作数用 `$.a` 别名捕获（直接引用，不经规则表，因此二元表达式可用）；每层带兜底分支实现"零个或一个操作符"。
- **三元**：`$.s('ternary', $.a('cond', LogicOr), '?', $.u('left','expr'), ':', $.u('right','expr'))`——`left/right` 经规则表引用，当前恒空（缺陷）。
- **前缀**：`inc_prefix/dec_prefix/cast_prefix/not/bit_not/plus/minus/new/postfix`；子表达式一律 `$.u('expr','prefix')`（当前恒空）。
- **后缀**：`inc_postfix/dec_postfix/index/member/arg/postfix(=primary)`；子表达式一律 `$.u('expr','postfix')`（当前恒空）。
- **primary**：`number/string/boolean/null/identifier/parenthesized/array/lambda`，全部直接引用，可用。其中：
  - `identifier = $.s('identifier', $.t('name', IDENTIFIER))`；
  - `array = $.s('array', '[', $.w('array_data', $.u('expr','expr'), ','), ']')`（元素经规则表引用，当前恒空）；
  - `lambda = $.s('lambda', GenericIden, ParamIden, '=>', $.u('type','type'), $.u('stmt','stmt'))`；
  - `parenthesized = $.s('parenthesized', '(', $.u('expr','expr'), ')')`。
- **cast_prefix**：转型语法本提交起改为 `Type ( expr )`（作者确认的有意调整；节点仍为 `CastPrefixExpr`，`cast_type` 存目标类型）；`new` 前缀为本提交新增。

---

## grammar/slang/stmt.ts —— 语句产生式

### stmt_rule_register(rule:CallGrammar)

**行为**：`set_rule('stmt', StmtGrammar)`。

### 结构要点

- **StmtGrammar**：`$.o('stmt', stmt_line, label, stmt_block)`；
  - `stmt_line = $.s('stmt_line', $.o('stmt_data', goto/delete/var_decl/assign/expr_stmt/await/内嵌stmt/throw/break/continue), ';')`；
  - `stmt_block = $.o('stmt_block', switch/if/do_while/while/for/foreach/try/lock/list)`。
- **VarDeclStmtGrammar**：`'var' name ':' Type value?`；补丁把类型段从 `$.t('type','type')`（字面量匹配，仅 `var x: type` 能中）修正为 `$.u('type','type')` 规则引用——引用解析依赖 CallGrammar 缺陷修复。
- **IfStmtGrammar**：`'if' '(' cond ')' then else?`，`else = $.c('else','else',$.u('else','stmt'))`。
- **SwitchStmtGrammar**：`'switch' '(' expr ')' case repeat default?`；`case = $.s('switch_case', 'case' value '=>' stmt)`；补丁把 default 内层从 `$.u('stmt','stmt')` 改名 `$.u('default','stmt')`，与 SwitchFactory 读取键对齐。
- **ForStmtGrammar**：`'for' '(' init ';' cond ';' step ')' stmt`；补丁把 `init/cond/step` 从 `$.s` 包裹改为 `$.a('init',...)`/`$.u` 直接别名，供 ForFactory 按键直取子节点。
- **TryStmtGrammar**：`try` 体 + 强制 `catch (name: Type) body` + 强制 `finally body`（catch/finally 强制为作者确认的设计，提交 93bbd18 起；`catch` 段含 `name` token 与 `type`/`catch` 引用，`finally` 段含 `finally` 引用）。
- **ListStmtGrammar**：`'{' stmt '}'`，名称由 `list_stmt` 改为 `list`；**单语句块**——多条语句的块文法上无法匹配（设计现状，见审查报告）。
- **LockStmtGrammar**：本提交新增：`'lock' '(' expr ')' stmt`。

---

## grammar/type.ts 与 grammar/shared.ts —— 类型与公共段

### type_rule_register(rule:CallGrammar)

**行为**：`set_rule('type', TypeGrammar)`。

### TypeGrammar

`$.o('type', number_type, boolean_type, void_type, pointer_type, ref_type, array_type, lambda_type, auto_type, custom_type)`：

- `number/boolean/void/auto`：字面量 seq；`auto` 已被补丁移到 `custom` 之前（此前 `auto` 恒被 custom_type 吞并，AutoTypeFactory 不可达）。
- `pointer/ref/array`：`Type ('*'|'&'|'[]')` 后缀式——**被基础类型分支遮蔽**（见 model 文档缺陷 2），后缀操作符被遗留。
- `lambda_type`：`GenericIden ParamIden '=>' Type`（返回类型引用别名 `ret_type`）。
- `custom_type`：`$.w('custom_name', chain, ',') + GenericData`；泛型实参经 `$.u('type','type')`（当前恒空）。

### shared.ts（根）

- `GenericIden = $.c('generic', '<', $.w('generic', generic_item, ','), '>')`——泛型声明段，while 名为 `generic`，项为 `generic_item = name + extends?`（`extends` 可选节点内含 `type` 引用）。
- `ParamIden = $.s('param', '(', $.w('param_list', param_item, ','), ')')`——参数声明段，项为 `param_item = name ':' Type`。
- `GenericData = $.c('generic', '<', $.w('generic_list', Type, ','), '>')`——泛型实参段，while 名为 `generic_list`。
- 注意 `GenericIden` 的 while 名是 `generic` 而 `GenericData` 的是 `generic_list`，提取函数须分别取键（本审查曾在此误改一处女键名，已恢复）。

---

## grammar/sasm —— SASM 产生式

- `zone.ts`：`zone_rule_register` 注册 `file`（`DefineGrammar` repeat）；`zone` 体改为 `$.r('body',...)` 重复捕获多条命令。
- `command.ts`：`command_rule_register` 注册 `command`；本提交新增 `push/lock/unlock` 命令产生式，`CommandGrammar` 从导出常量改为经注册函数登记，新增 `in`、移除 `int_get/alloc` 命令形态；`ret/push/lock/int/jz/delete/in` 的操作数引用改挂 `literal_operand`（字面量收窄）。本审查轮修复：`int_set` 的标识捕获键改为 `catch`、`await` 的裸标识改为具名 `body` 捕获（此前无名/错名捕获使工厂读取恒空）。
- `operand.ts`：`operand_rule_register` 注册 `operand` 与 `literal_operand`；本提交新增 `pop/out/int_get/alloc` 操作数与 `Literal` 组合（`$.o('literal',number/string/boolean/null/identifier)`），一元命令操作数内嵌收窄为字面量。

---

## 已知行为注意点

1. 文法内部经 `$.u` 的相互引用当前全部失效（CallGrammar 规则表未共享 + 左递归无终止，引擎级缺陷，见 model 文档与审查报告）；本文各产生式标注的"当前恒空/无法解析"均源于此。
2. 类型后缀（pointer/ref/array）被基础类型分支遮蔽（文法级缺陷）。
3. `list` 块仅匹配单条语句，多条语句的块需要文法扩展。
4. `try` 的 catch/finally 为强制段（作者确认）；裸 `try` 整句失配。`new`/`lock`/`push`/`pop`/`unlock` 为本提交新增能力。
