# 编译器前端 · Slang AST 工厂层

- 模块路径：`compiler/src/core/frontend/parse/factory`
- 职责：把语法层产出的 `MatchResult` 树转换为 `ast/decl`+`ast/slang/*`（Slang）与 `ast/decl`+`sasm` 的 AST 节点。工厂按「语法名 → 工厂函数」向 `SFactory` 注册，`FileFactory` 作 Slang 入口。
- 通用约定：工厂签名 `SlangASTFactory=(data,logger,build)`；子节点读取统一经 `util.ts` 的 `child_get/token_get/generate/has_child/each_child`；位置统一由 `location(data)` 合并；`build(result)` 按 `result.name` 分发（未注册名返回 `null`）。
- 本文档对应已提交 HEAD（05a31be，已吸收上一轮 fix.patch）+ 本轮 `cr_workspace/fix.patch` 之后的状态。

---

## factory/util.ts —— 提取工具（本提交新增）

### child_get<T>(data,name):T|null

**输入**：匹配结果与键名。**输出**：`child` 映射命中项，其次 `token` 映射命中项（裸 `Token`），否则 `null`。`data` 为 null 直接返回 null。

### token_get(data,name):string|undefined

**输入**：匹配结果与键名。**输出**：命名 token 的值。**行为**：`child_get` 命中裸 `Token` 时直接取 `value`（补丁修复：此前对 token 映射命中项再取 `.data` 恒为 undefined），命中复合节点时取 `data.value`。

### call<T>(data,build) / generate<T>(data,name,build)

**行为**：`call` 对非空结果执行 `build`；`generate = call(child_get(data,name),build)`——按键取子结果并递归构建。**注意**：`generate` 的 `data` 必须是"还含该键的父节点"；对已解析出的子节点再套 `generate` 会双重查找（本审查修复过此误用，见 ParenthesizedFactory）。

### has_child(data,name):boolean

**行为**：`child_get` 命中且非空（`child/token` 均空且 `data` 为 null 视为空，可选段失配的空节点因此判 false）。

### each_child(data,foreach(index,child))

**行为**：按整数索引键 `'0'/'1'/...` 顺序遍历 repeat/while 结果；`data` 为 null 时安全跳过（补丁修复：此前按 `child.size` 计数，会把名称/别名键一并当成迭代项，产出越界 undefined；引擎层 RepeatGrammar 修复后两侧一致）。

---

## factory/shared.ts 与 factory/slang/shared.ts —— 通用提取函数（本提交新增）

### DoGenericIden(data,build):Map<string,Type>

**输入**：含 `GenericIden` 的块层结果。**输出**：泛型声明映射 `{名 → 约束类型}`。**行为**：`child_get(data,'generic')` 取可选节点 → 取其 `'generic'` while（**注意**：`GenericIden` 的 while 名是 `generic`，不是 `generic_list`）→ 逐项取名（`token_get(item,'name')`）与约束（`has_child(item,'extends')` 时 `generate(child_get(item,'extends'),'type',build)`，缺省回退 `AnyType`）。

### DoParamIden(data,build):Map<string,Type>

**行为**：`child_get(data,'param')` → `'param_list'` while → 逐项 `名:类型` 收进 Map。

### DoGenericData(data,build):Type[]

**行为**：`GenericData` 实参提取——`has_child(data,'generic')` 判存在 → 取 `'generic'` 可选节点内的 `'generic_list'` while → **逐项直接 `build(item)`**（while 项即类型节点本身，经 `$.u` 别名 `type`；补丁修复：此前对每项再查 `'type'` 键恒得 null）。

### DoParamData(data,build):Expr[]（factory/slang/shared.ts）

**行为**：调用实参提取——剥 `'param'` 层后取 `'param_list'` → 逐项直接 `build(item)`（项即表达式节点，别名 `param_item`；补丁修复同上）。

---

## factory/slang/block.ts —— 块层工厂

### block_factory_register(factory:Factory)

**行为**：注册 `'link'/'modifier'/'module'/'enum'/'variable'/'operation'/'cast'/'interface'/'class'/'function'/'using'` 并 `EntrySet(FileFactory)`（本提交由 `BlockFactory` 更名，签名从 `SlangFactory` 具体类改为 `Factory` 接口）。

### FileFactory（入口）

**输入**：`file` 结果（`link`、`children` 两个 repeat）。**输出**：`SlangFile(location,'',link,children)`。**行为**：构建全部 link；构建全部顶层块，白名单校验（仅 `Module/Interface/Class/Function` 合法，违规 `logger.auto(error '文件中包含了编译器不让你包含的成员x')`），**构造 SlangFile 时过滤只留 Module**（补丁恢复过滤，避免非法节点流入下游；补丁修复读取键 `block`→`children`，与文法 repeat 名对齐）。

### LinkFactory

**行为**：`alias=token_get(data,'name')`；`as` while 逐项 `token_get(item,'name')` 拼导入链。输出 `Link(location,alias,as)`。

### ModifierFactory

**行为**：`each_child` 逐项取裸 token 值（`item?.data?.value`，repeat 项即 token 结果）收集修饰符名；**重复检测**：`length != Set.size` 时 warn「修饰符重复出现了」（补丁修复：被改成 == 后告警反转）；互斥检测：`public+private`、`static+instance` 并存时 error「有互斥的修饰符...」。输出 `Modifier(location, public_, static_)`——`public_`=`public?true:private?false:null`，`static_`=`instance?false:static?true:null`（补丁修复：第二分支此前误写为再次判 `instance`，`static` 永远落不进字段）。

### ModuleFactory / InterfaceFactory / ClassFactory

- **ModuleFactory**：`modifier`/`name`/`children` repeat 逐项 build。输出 `Module`。
- **InterfaceFactory**：同上 + `DoGenericIden`；children 白名单校验（仅 `Variable/Function/Operation/Cast`，违规报错不过滤）。输出 `Interface`。
- **ClassFactory**：同上 + `extends/implements`——可选节点内取 `'type'` 别名引用（补丁修复：此前按键 `'extends'`/`'implements'` 在内层查找，恒 null），缺省回退 `AnyType`。输出 `Class`（`implement_` 已在 AST 声明为公共字段，见 ast 修复）。

### FunctionFactory / UsingFactory / EnumFactory / VariableFactory / OperationFactory / CastFactory

| 工厂 | 读取 | 输出 | 校验 |
|---|---|---|---|
| FunctionFactory | `name/modifier` + `DoGenericIden`/`DoParamIden` + `'type'`(返回) + `'stmt'`(体) | `Function` | — |
| UsingFactory | `name/modifier` + `'type'` + `DoGenericIden` | `Using` | — |
| EnumFactory | `'children'` while 逐项 `token_get(item,'name')` | `Enum` | 成员重复 `length!=Set.size` 时 error |
| VariableFactory | `name/modifier` + `'type'` + `value` 可选（内层键 `expr`） | `Variable` | `AutoType` 且无初值报「无法占卜」（补丁恢复，此前仅 stmt 层校验） |
| OperationFactory | `name/modifier` + `DoParamIden` + `'type'` + `token_get('op')` + `'stmt'` | `Operation` | — |
| CastFactory | `name/modifier` + `DoParamIden` + `'type'`(目标) + `'stmt'` | `Cast` | — |

无初值时统一回退 `NullLiteralExpr(location(data))`。

---

## factory/slang/expr.ts —— 表达式工厂

### expr_factory_register(factory:Factory)

**行为**：注册 23 项：`'ternary'/'binary'/'new'/'minus'/'plus'/'bit_not'/'not'/'cast_prefix'/'arg'/'member'/'index'/'lambda'/'array'/'parenthesized'/'identifier'/'number'/'string'/'boolean'/'null'/'inc_prefix'/'dec_prefix'/'inc_postfix'/'dec_postfix'`（93bbd18 由 `ExprFactory` 更名，键名与文法产生式名对齐：`arg_postfix→arg`、`member_postfix→member`、`index_postfix→index`，并新增 `new`；05a31be 起签名为 `Factory` 接口）。

### 代表性工厂行为

- **字面量**：`number` 经 `infrastructure/number` 的 `convert` 归一——十进制小整数为二进制串，带小数点或前缀（`0x/0o/0b`）为 `[整数分段, 小数分段]` 结构，超 31 位整数按 31 位分段包成 `ArrayExpr`（本轮修复前缀转换，详见 `infrastructure-number.md`）；`string` 经 `JSON.parse` 去引号后按 `infrastructure/string` 脱糖为字符码 `ArrayExpr`（不再产出 `StringLiteralExpr`）；`boolean` 产出 `BooleanLiteralExpr`（本提交由 `BoolLiteralExpr` 更名）；`null` 忽略值产出 `NullLiteralExpr`。
- **IdentifierFactory**：`token_get(data,'name')`（补丁修复读取方式）。
- **ParenthesizedFactory**：`generate(data,'expr',build)` 后把节点位置覆写为括号整体位置（补丁修复：此前先 `child_get` 再 `generate` 双重查找，恒 null）。
- **ArrayFactory**：`'array_data'` while 逐项直接 `build(item)`（补丁修复：项即表达式节点；同时移除把元素位置覆写为整个数组位置的行为，保留元素自身位置）。
- **LambdaFactory**：`DoGenericIden`+`DoParamIden`+`'type'`(返回)+`'stmt'`(体)；输出 `LambdaExpr(location, generic, param, ret, body)`（补丁修复：实参顺序此前与构造器相反，泛型与参数互换）。
- **后缀/前缀**：`PostInc/PostDec/Index/Member/Arg/PreInc/PreDec/Cast/Not/BitNot/Plus/Minus/New` 均按键读取子节点；`ArgFactory` 组合 `DoGenericData`+`DoParamData`。
- **BinaryFactory/TernaryFactory**：按 `left/right/op` 与 `cond/left/right` 读取（文法经 $.a 别名捕获）。
- `inc_prefix/dec_prefix` 复用 `IncPostfixExpr/DecPostfixExpr` 节点（与后缀同构）。

---

## factory/slang/stmt.ts —— 语句工厂

### stmt_factory_register(factory:Factory)

**行为**：注册 22 项：`'var_decl'/'assign'/'expr_stmt'/'await'/'throw'/'break'/'continue'/'label'/'goto'/'delete'/'do_while'/'switch'/'stmt_line'/'switch_case'/'if'/'while'/'for'/'foreach'/'try'/'lock'/'list'`。

- 本提交由 `StmtFactory` 更名，键名与文法对齐（`await_stmt→await`、`if_stmt→if`、`switch_stmt→switch`、`list_stmt→list` 等），新增 `lock`；`return_stmt` 注册随文法一并移除（文法层本就没有 return 产生式，属死代码清理）。
- **补丁修复**：注册链中混入的第二条 `.Register('switch',ForFactory)` 使 switch 被错误覆盖为 for 工厂，已删除。

### 代表性工厂行为

- **VarDeclFactory**：`name/type`；`value` 可选内层键 `init`；`AutoType` 且值为 null 字面量时报「无法占卜」（含显式赋 null 的场景，消息注明）。
- **AssignFactory**：`left/right/op`。**ExprStmtFactory**：`expr`。**Await/Throw/Delete**：单子节点。
- **IfFactory**：`cond/then`，`else` 可选内层键 `else`，缺省空 `ListStmt`。
- **SwitchFactory**：`expr` + `case` repeat 逐项 build + `default` 可选内层键 `default`，缺省空 ListStmt。
- **DoWhileFactory**：脱糖为 `ListStmt([体, WhileStmt(条件,体)])`。
- **ForFactory**：`init/cond/step/stmt` 按键直取（文法已改别名）；`init` 非 `VarDeclStmt` 时报错并原样透传（不再构造占位变量）。
- **ForeachFactory**：脱糖为等价 for——临时变量 `;it`（AutoType）承接 `序列.成员调用` 形式（`iter/hasNext/next/value`），体内先声明迭代元素再执行原体（临时变量名由 `;Foreach变量` 改为 `;it`）。
- **TryFactory**：按键无条件读取 `try/name/type/catch/finally`（catch/finally 为强制段，作者确认；文法保证段存在,缺段数据由测试校验无法构建）。
- **LockFactory**：`expr/stmt`（本提交新增）。
- **ListFactory/StmtLineFactory**：把捕获的单条语句包进 `ListStmt`。

---

## factory/sasm —— SASM 工厂（本提交新增）

### command_factory_register(factory:Factory)

**行为**：注册 14 项命令工厂：`decl/assign/operand_command/ret/push/lock/unlock/int/int_set/jmp/jz/await/delete/in`。

- **DeclFactory**：`type/name/operand`（操作数可选，缺省回退 `NullLiteralOperand(location,'')`）；`AutoType` 且无操作数时报「无法占卜」。
- **AssignFactory**：按键 `left/right` 读取，按位置传入 `AssignCommand(location,name,operand)`（旧 AST 字段即 `name/operand`，分别承载左右操作数）。
- **IntSet/Jmp/Jz/AwaitFactory**：标签经 `token_get` 读 `catch/label/true+false/body`（本轮修复：文法捕获键与工厂读取键对齐）。
- 其余命令按单/双 `literal_operand` 键构建。

### operand_factory_register(factory:Factory)

**行为**：注册 `number/string/boolean/null/identifier/address/deref/plus/minus/not/bit_not/post_inc/post_dec/pre_inc/pre_dec/pop/out/int_get/alloc/cast/index/call/binary`。

- **本轮修复**：`null` 误注册为 `NumberLiteralFactory` 改回 `NullLiteralFactory`；补上漏写的 `AllocFactory`（文法已有 `alloc` 产生式、AST 已有 `AllocOperand`，缺失时 `alloc` 构建恒 null）；`deref_of` 注册键对齐文法名 `deref`。
- **StringLiteralFactory**：`JSON.parse` 去引号后转字符码语义（操作数类型收窄为 `LiteralOperand` 子类）。

### ZoneFactory / DefineFactory（factory/sasm/zone.ts）

- **ZoneFactory**：`name` + `body` repeat 逐项 `build` 为 `Command[]`，输出 `Zone`。
- **DefineFactory**：`name` while 链 + `DoGenericIden/DoParamIden` + `zones` repeat，输出 `Define`。

### DoParamData(data,build):LiteralOperand[]（factory/sasm/shared.ts）

**行为**：`child_get(child_get(data,'param'),'param_list')`（本轮修复：与 slang 侧对齐，先剥 `'param'` 层）→ 逐项直接 `build(item)`（项即操作数节点，别名 `param_item`；此前对每项再查 `'param_item'` 键恒得 null，实参列表恒空）。

---

## factory/type.ts —— 类型工厂

### type_factory_register(factory:Factory)

**行为**：注册 9 项：`'number_type'/'boolean_type'/'void_type'/'array_type'/'pointer_type'/'ref_type'/'lambda_type'/'custom_type'/'auto_type'`。

- **补丁修复**：`lambda_type/custom_type/auto_type` 三个工厂定义在提交中被删除且未注册——任何自定义类型（用户类/接口名）构建结果恒为 null，本轮按新提取函数补回：
  - **LambdaTypeFactory**：`DoGenericIden`+`DoParamIden`+`'ret_type'`；输出 `LambdaType(location,generic,param,ret)`。
  - **CustomTypeFactory**：`custom_name` while 逐项拼接裸 token 值为点分名；`GenericData` 实参直接 `build` 逐项（键取类型自身的 `CustomType.name`，非自定义类型退化为空串键）。
  - **AutoTypeFactory**：仅位置。
- 包裹类型（pointer/ref/array）：`generate(data,'type')` 为内层，null 时返回 null，输出 `FixType` 子类（字段 `element`）。

---

## 已知行为注意点

1. 上述「当前恒空/无法解析」的文法侧引用问题（CallGrammar 规则表、类型后缀遮蔽、单语句块）同样限制工厂层在真实 token 流上的可达性——工厂单元测试以手工构造的 `MatchResult` 验证逻辑本身，引擎问题详见 `frontend-parse-model.md` 与审查报告。
2. Interface/Class 的 children 校验只报错不过滤，非法子节点仍混入 `children` 数组（仅 File 层过滤）。
3. `ArgPostfixExpr` 节点另有恒空的 `call_target`/`add_this` 字段，由后续阶段填写。
4. `operand_command` 工厂按键读取 `operand` 子节点，但真实管线中 `$.u('operand_command','operand')` 是直通节点（别名改写、无包装层），且 `Factory.Build` 按 `result.name` 分发——该注册键在当前引擎下不可达，需作者决策（改直通构建或引擎支持按别名分发）。
5. `member` 操作数有工厂注册但文法无对应产生式（死注册）；`AssignCommand` 字段名 `name/operand` 与 left/right 语义错位属旧 AST 声明，本轮未动，需作者决策。
