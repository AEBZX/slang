# 编译器前端 · Slang AST 工厂层

- 模块路径：`compiler/src/core/frontend/parse/factory`
- 职责：把语法层产出的 `MatchResult` 树转换为 `ast/decl`+`ast/slang/*`（Slang）与 `ast/decl`+`sasm` 的 AST 节点。工厂按「语法名 → 工厂函数」向 `SFactory` 注册，Slang 与 SASM 分别由 `FileFactory` 入口。
- 通用约定：工厂签名 `SlangASTFactory=(data,logger,build)`；子节点读取统一经 `util.ts` 的 `child_get/token_get/generate/has_child/each_child`；位置统一由 `location(data)` 合并；`build(result)` 按 `result.name` 分发（未注册名返回 `null`）。

---

## factory/util.ts —— 提取工具

### child_get<T>(data,name):T|null

**输入**：匹配结果与键名。**输出**：先查 `child` 映射，再查 `token` 映射（裸 `Token`），都未命中或 `data` 为 `null` 时返回 `null`。

### token_get(data,name):string|undefined

**输入**：匹配结果与键名。**输出**：命名 token 的值。**行为**：`child_get` 命中裸 `Token` 时取 `found.value`，命中复合节点时取 `found.data?.value`；未命中返回 `undefined`。

### call<T>(data,build) / generate<T>(data,name,build)

**行为**：`call` 对非空结果执行 `build`，空结果返回 `null`；`generate(data,name,build)` 等价于 `call(child_get(data,name), build)`。可选段 `$.c(name, inner...)` 产生名为 `name` 的包装节点，内层结果在其子映射中：读取时先用 `child_get(data,name)` 剥出可选节点，再按内层别名取结果。

### has_child(data,name):boolean

**行为**：对 `child_get(data,name)` 结果判空：命中项为 `null` 或 `child/token` 均空且 `data` 为 `null` 时返回 `false`，否则 `true`。工厂据此判断 `no_operation` 与其它可选段是否命中。

### each_child(data,foreach(index,child))

**行为**：按整数索引键 `'0'/'1'/...` 顺序遍历 `data.child` 映射，遇到缺失索引即停止；`data` 为 `null` 时直接返回。裸 token 的 while 结果项位于 `token` 映射且同时以索引键存入 `child`，回调参数为对应 token 匹配结果。

---

## factory/shared.ts 与 factory/slang/shared.ts —— 通用提取函数

### DoGenericIden(data,build):Map<string,Type>

**输入**：含 `GenericIden` 的块层结果。**输出**：泛型声明映射 `{名 → 约束类型}`。**行为**：`has_child(data,'generic')` 为假时返回空 Map；否则取 `child_get(data,'generic')` 可选节点内的 `'generic'` while，逐项取 `token_get(item,'name')` 与约束：`has_child(item,'extends')` 时提取 `generate(child_get(item,'extends'),'type',build)`，缺省使用 `AnyType`。

### DoParamIden(data,build):Map<string,Type>

**行为**：取 `child_get(data,'param')` 内的 `'param_list'` while，逐项读取 `token_get(item,'name')` 与 `generate(item,'type',build)` 并收入 Map。

### DoGenericData(data,build):Type[]

**行为**：`has_child(data,'generic')` 为假时返回空数组；否则取 `'generic'` 可选节点内的 `'generic_list'` while，逐项 `build(item)` 并把非空结果收进数组。

### DoParamData(data,build):Expr[]（factory/slang/shared.ts）

**行为**：取 `child_get(data,'param')` 内的 `'param_list'` while，逐项 `build(item)` 并把非空结果收进数组。

---

## factory/slang/block.ts —— 块层工厂

### block_factory_register(factory:Factory)

**行为**：注册 `'link'/'modifier'/'module'/'enum'/'variable'/'operation'/'cast'/'interface'/'class'/'function'/'using'` 并 `EntrySet(FileFactory)`。

### FileFactory（入口）

**输入**：`file` 结果（`link`、`children` 两个 repeat）。**输出**：`SlangFile(location,'',link,children)`。**行为**：构建全部 link 与顶层块；对顶层块做白名单校验（仅 `Module/Interface/Class/Function` 合法，违规调用 `logger.auto` 报 error），构造 `SlangFile` 时只保留 `Module`。

### LinkFactory

**行为**：`alias=token_get(data,'name')`；`as` while 逐项 `token_get(item,'name')` 拼导入链，输出 `Link(location,alias,as)`。

### ModifierFactory

**行为**：`each_child` 逐项取裸 token 值收集修饰符名；重复（`length != Set.size`）时 warn；`public+private`、`static+instance` 并存时 error。输出 `Modifier(location, public_, static_)`：`public_`=`public?true:private?false:null`，`static_`=`instance?false:static?true:null`。

### ModuleFactory / InterfaceFactory / ClassFactory

- **ModuleFactory**：读取 `modifier`/`name`/`children` repeat 逐项 build，输出 `Module`。
- **InterfaceFactory**：同 ModuleFactory 并增加 `DoGenericIden`；children 白名单校验（仅 `Variable/Function/Operation/Cast` 合法，违规报 error，非法成员仍保留在结果数组中）；输出 `Interface`。
- **ClassFactory**：同 ModuleFactory 并增加 `DoGenericIden`、`extends/implements` 可选节点（缺省回退 `AnyType`）；children 校验规则与 InterfaceFactory 相同（违规报 error，不过滤非法成员）；输出 `Class`。

### FunctionFactory / UsingFactory / EnumFactory / VariableFactory / OperationFactory / CastFactory

| 工厂 | 读取 | 输出 | 校验 |
|---|---|---|---|
| FunctionFactory | `name/modifier` + `DoGenericIden`/`DoParamIden` + `'type'`(返回) + `'stmt'`(体) | `Function` | — |
| UsingFactory | `name/modifier` + `'type'` + `DoGenericIden` | `Using` | — |
| EnumFactory | `'children'` while 逐项 `token_get(item,'name')` | `Enum` | 成员重复时 error |
| VariableFactory | `name/modifier` + `'type'` + `value` 可选（剥 `value` 后按内层 `expr` 取） | `Variable` | `AutoType` 且无初值时报「无法占卜」 |
| OperationFactory | `name/modifier` + `DoParamIden` + `'type'` + `token_get('op')` + `'stmt'` | `Operation` | — |
| CastFactory | `name/modifier` + `DoParamIden` + `'type'`(目标) + `'stmt'` | `Cast` | — |

无初值时统一使用 `NullLiteralExpr(location(data))` 作为 `value`。

---

## factory/slang/expr.ts —— 表达式工厂

### expr_factory_register(factory:Factory)

**行为**：注册 12 项：`'ternary'/'binary'/'lambda'/'array'/'parenthesized'/'identifier'/'number'/'string'/'boolean'/'null'/'postfix'/'prefix'`。

### 代表性工厂行为

- **字面量**：`number` 经 `infrastructure/number` 的 `convert` 归一——十进制小整数为二进制串，带小数点或前缀（`0x/0o/0b`）为 `[整数分段, 小数分段]` 结构，超 31 位整数按 31 位分段包成 `ArrayExpr`（详见 `infrastructure-number.md`）；`string` 经 `JSON.parse` 去引号后经 `infrastructure/string` 脱糖为字符码 `ArrayExpr`；`boolean` 产出 `BooleanLiteralExpr`；`null` 忽略值产出 `NullLiteralExpr`。
- **IdentifierFactory**：`token_get(data,'name')`。
- **ParenthesizedFactory**：`generate(data,'expr',build)` 后把节点位置覆写为括号整体位置。
- **ArrayFactory**：`'array_data'` while 逐项直接 `build(item)`（项即表达式节点，保留元素自身位置）。
- **LambdaFactory**：`DoGenericIden`+`DoParamIden`+`'type'`(返回)+`'stmt'`(体)；输出 `LambdaExpr(location, generic, param, ret, body)`。
- **PostfixFactory**：按 `'primary'` 取基础表达式；`operation=!has_child(data,'no_operation')`；读取 `'fix_list'` repeat 后从左到右逐个包裹：`inc/dec` → `IncPostfixExpr/DecPostfixExpr`（传 `operation`）；`index` → `IndexPostfixExpr`（经 `item` 内 `'index'` 取子表达式，传 `operation`）；`member` → `MemberPostfixExpr`（取 `'name'` token，节点 `operation` 固定 `false`）；`arg` → `ArgPostfixExpr`（组合 `DoGenericData`+`DoParamData`，传 `operation`）。无修正符时直接返回基础表达式，不覆写其 `operation`。
- **PrefixFactory**：按 `'primary'` 取操作数（文法中为 `postfix` 结果）；`operation=!has_child(data,'no_operation')`；读取 `'fix_list'` repeat 收集项后**逆序**包裹：`inc/dec` → `IncPostfixExpr/DecPostfixExpr`，`not/plus/minus/bit_not/new` → 对应前缀节点，均传入 `operation`；`cast` 经 `'type'` 取类型产出 `CastPrefixExpr`（其 `operation` 固定 `false`）。当 `fix_list` 为空且 `operation` 为 `false` 时，把取到的基础表达式 `operation` 置为 `false`。
- **BinaryFactory**：按 `left/right/op` 读取，`operation=!has_child(data,'no_operation')`，输出 `BinaryExpr(location,left,right,op,operation)`。
- **TernaryFactory**：按 `cond/left/right` 读取，输出 `TernaryExpr(location,cond,left,right)`。

---

## factory/slang/stmt.ts —— 语句工厂

### stmt_factory_register(factory:Factory)

**行为**：注册 22 项：`'var_decl'/'assign'/'expr_stmt'/'await'/'throw'/'break'/'continue'/'label'/'goto'/'delete'/'do_while'/'switch'/'stmt_line'/'switch_case'/'if'/'while'/'for'/'foreach'/'try'/'lock'/'list'`。

### 代表性工厂行为

- **VarDeclFactory**：`name/type`；`operation=!has_child(data,'no_operation')`；`value` 可选（剥 `value` 后按 `init` 取，缺省 `NullLiteralExpr`）；`AutoType` 且值为 `NullLiteralExpr` 时报「无法占卜」，输出 `VarDeclStmt(location,name,type,value,operation)`。
- **AssignFactory**：`left/right/op`，`operation=!has_child(data,'no_operation')`，输出 `AssignStmt(location,left,right,op,operation)`。
- **ExprStmtFactory**：`expr`。**Await/Throw/Delete**：单子节点。**Break/Continue**：仅位置。
- **IfFactory**：`cond/then`，`else` 可选（剥 `else` 后按 `else` 取），缺省空 `ListStmt`。
- **SwitchFactory**：`expr` + `case` repeat 逐项 build + `default` 可选，缺省空 `ListStmt`。
- **DoWhileFactory**：脱糖为 `ListStmt([体, WhileStmt(条件,体)])`。
- **ForFactory**：`init/cond/step/stmt` 按键读取；`init` 非 `VarDeclStmt` 时报 error 并原样透传。
- **ForeachFactory**：脱糖为等价 for——临时变量 `;it`（AutoType）承接 `iter/hasNext/next/value`，体内先声明迭代元素再执行原体；构造的 `ArgPostfixExpr`、`VarDeclStmt` 均显式传 `operation=true`。
- **TryFactory**：读取 `try/name/type/catch/finally`，输出 `TryStmt`。
- **LockFactory**：`expr/stmt`，输出 `LockStmt`。
- **ListFactory/StmtLineFactory**：把捕获的单条语句包进 `ListStmt`。

---

## factory/sasm —— SASM 工厂

### command_factory_register(factory:Factory)

**行为**：注册 14 项命令工厂：`decl/assign/operand_command/ret/push/lock/unlock/int/int_set/jmp/jz/await/delete/in`。

- **DeclFactory**：`type/name`；`operation=!has_child(data,'no_operation')`。`operand` 存在时先取 `child_get(data,'operand')`，再取其内层 `'operand'` 子节点，内层不存在则使用该节点本身，构建 `LiteralOperand`；`operand` 不存在时回退 `NullLiteralOperand(location,'')`。`AutoType` 且操作数为 `NullLiteralOperand` 时报「无法占卜」。输出 `DeclCommand(location,name,type,operand,operation)`。
- **AssignFactory**：读取 `left/right`，`operation=!has_child(data,'no_operation')`，输出 `AssignCommand(location,left,right,operation)`。
- **OperandCommandFactory**：`generate(data,'operand',build)` 包装为 `OperandCommand(location,operand)`。
- **Ret/Push/Lock/Int/Delete/InFactory**：按 `operand`/`size` 读取 `LiteralOperand` 构建。
- **IntSet/Jmp/Jz/AwaitFactory**：经 `token_get` 读 `catch/label/true+false/body`。

### operand_factory_register(factory:Factory)

**行为**：注册 `number/string/boolean/null/identifier/address/deref/plus/minus/not/bit_not/post_inc/post_dec/pre_inc/pre_dec/pop/out/int_get/alloc/cast/index/member/call/binary`。

- **字面量**：`number/string/boolean/null` 分别产出 `NumberLiteralOperand/StringLiteralOperand/BooleanLiteralOperand/NullLiteralOperand`；`string` 经 `JSON.parse` 去引号。`identifier` 取 `name` 产出 `IdentifierOperand`。
- **operation 标记**：一元命令操作数（`address/deref/plus/minus/not/bit_not/post_inc/post_dec/pre_inc/pre_dec`）、`index`、`call`、`binary` 均按 `!has_child(data,'no_operation')` 传入 `operation`；`pop/out/int_get` 传 `false`；`alloc/cast/member` 构造器不接受 `operation`（节点 `operation` 固定 `false`）；`LiteralOperand` 子类无 `operation` 字段。
- **AllocFactory**：读取 `size` 构建 `AllocOperand(location,size)`。**CastFactory**：读取 `operand` 与 `type` 构建 `TypeCastOperand`。
- **IndexFactory**：读取 `operand/index` 构建 `IndexOperand`。**MemberFactory**：`generate<Operand>(data,'operand',build)` + `token_get(data,'name')` → `MemberOperand(location,operand,name)`。**CallFactory**：读取 `operand` + `DoGenericData` + `DoParamData` 构建 `CallOperand(location,operand,generic,param,operation)`。**BinaryFactory**：读取 `left/right/op` 构建 `BinaryOperand(location,left,right,op,operation)`。

### ZoneFactory / DefineFactory / FileFactory（factory/sasm/zone.ts）

- **ZoneFactory**：读取 `name` + `body` repeat 逐项 `build` 为 `Command[]`，输出 `Zone(location,name,command)`。
- **DefineFactory**：`name` while 链逐项取 `item.data!.value` 组成名字数组（while 项为 token 匹配结果）→ `DoGenericIden`/`DoParamIden` + `zones` repeat 逐项 build，输出 `Define(location,name,generic,param,zone)`。
- **FileFactory（入口）**：读取 `defines` repeat 逐项 build 为 `Define[]`，输出 `SAsmFile(location,'',define)`。`zone_factory_register` 注册 `'zone'/'define'` 并 `EntrySet(FileFactory)`。

### DoParamData(data,build):LiteralOperand[]（factory/sasm/shared.ts）

**行为**：取 `child_get(data,'param')` 内的 `'param_list'` while，逐项直接 `build(item)`（项即操作数节点）并只收集非空结果；无 `param` 时返回 `[]`。

---

## factory/type.ts —— 类型工厂

### type_factory_register(factory:Factory)

**行为**：注册 7 项：`'number_type'/'boolean_type'/'void_type'/'fix_type'/'lambda_type'/'custom_type'/'auto_type'`；返回 `factory` 支持链式注册。

- **FixTypeFactory**：读取 `'type'` 基础类型并 `build`，结果为 `null` 时返回 `null`；随后读取 `'fix_list'` repeat，按出现顺序把 `reference`→`RefType`、`pointer`→`PointerType`、`array`→`ArrayType` 由内向外包裹，输出 `FixType` 子类（字段 `element`）。例：`number*[]` 构建为 `ArrayType(PointerType(NumberType))`。
- **LambdaTypeFactory**：`DoGenericIden`+`DoParamIden`+`'ret_type'`；`ret_type` 为 `null` 时返回 `null`；输出 `LambdaType(location,generic,param,ret)`。
- **CustomTypeFactory**：`custom_name` while 逐项拼接裸 token 值为名称；存在 `generic` 时把 `GenericData` 实参直接 `build` 逐项，键取 `CustomType` 的 `name`（非 `CustomType` 结果用空串键）；输出 `CustomType(location,name,generic)`。
- **AutoTypeFactory**：仅位置，输出 `AutoType`。
- **NumberTypeFactory / BooleanTypeFactory / VoidTypeFactory**：仅位置，输出对应类型节点。
