# 编译器前端 · Slang AST 工厂层

- 模块路径：`compiler/src/core/frontend/parse/factory`
- 职责：把语法层产出的 `MatchResult` 树转换为 `ast/decl`+`ast/slang/*`（Slang）与 `ast/decl`+`sasm` 的 AST 节点。工厂按「语法名 → 工厂函数」向 `SFactory` 注册，Slang 与 SASM 分别由 `FileFactory` 入口。
- 通用约定：工厂签名 `SlangASTFactory=(data,logger,build)`；子节点读取统一经 `util.ts` 的 `child_get/token_get/generate/has_child/each_child`；位置统一由 `location(data)` 合并；`build(result)` 按 `result.name` 分发（未注册名返回 `null`）。
- 本文档对应已提交 HEAD（f67bcbb）+ 本轮 `cr_workspace/fix.patch` 之后的状态。

---

## factory/util.ts —— 提取工具

### child_get<T>(data,name):T|null

**输入**：匹配结果与键名。**输出**：`child` 映射命中项，其次 `token` 映射命中项（裸 `Token`），否则 `null`。`data` 为 null 直接返回 null。

### token_get(data,name):string|undefined

**输入**：匹配结果与键名。**输出**：命名 token 的值。**行为**：`child_get` 命中裸 `Token` 时直接取 `value`，命中复合节点时取 `data.value`。

### call<T>(data,build) / generate<T>(data,name,build)

**行为**：`call` 对非空结果执行 `build`；`generate = call(child_get(data,name),build)`——按键取子结果并递归构建。**注意**：`generate` 的 `data` 必须是“还含该键的父节点”；对已解析出的子节点再套 `generate` 会双重查找。可选段 `$.c(name, inner...)` 的节点名为 `name`、内层结果在子映射键中，读取时须先 `child_get(data,name)` 剥出可选节点，再按内层别名取结果（如 `VarDeclFactory` 的 `init`、`ClassFactory` 的 `type`、`DeclFactory` 的 `operand`）。

### has_child(data,name):boolean

**行为**：`child_get` 命中且非空（`child/token` 均空且 `data` 为 null 视为空，可选段失配的空节点因此判 false）。工厂以此判断 `no_operation` 是否命中、可选段是否存在。

### each_child(data,foreach(index,child))

**行为**：按整数索引键 `'0'/'1'/...` 顺序遍历 repeat/while 结果的 `child` 映射；`data` 为 null 时安全跳过。裸 token 的 while 结果（如 sasm define 名链）子项在 `token` 映射中，工厂直接通过 `each_child` 取 `item.data!.value`。

---

## factory/shared.ts 与 factory/slang/shared.ts —— 通用提取函数

### DoGenericIden(data,build):Map<string,Type>

**输入**：含 `GenericIden` 的块层结果。**输出**：泛型声明映射 `{名 → 约束类型}`。**行为**：`child_get(data,'generic')` 取可选节点 → 取其 `'generic'` while（`GenericIden` 的 while 名是 `generic`，不是 `generic_list`）→ 逐项取名（`token_get(item,'name')`）与约束（`has_child(item,'extends')` 时 `generate(child_get(item,'extends'),'type',build)`，缺省回退 `AnyType`）。无 generic 时返回空 Map。

### DoParamIden(data,build):Map<string,Type>

**行为**：`child_get(data,'param')` → `'param_list'` while → 逐项 `名:类型` 收进 Map。

### DoGenericData(data,build):Type[]

**行为**：`has_child(data,'generic')` 判存在 → 取 `'generic'` 可选节点内的 `'generic_list'` while → 逐项直接 `build(item)`（while 项即类型节点本身）。

### DoParamData(data,build):Expr[]（factory/slang/shared.ts）

**行为**：调用实参提取——剥 `'param'` 层后取 `'param_list'` → 逐项直接 `build(item)`（项即表达式节点，别名 `param_item`）。

---

## factory/slang/block.ts —— 块层工厂

### block_factory_register(factory:Factory)

**行为**：注册 `'link'/'modifier'/'module'/'enum'/'variable'/'operation'/'cast'/'interface'/'class'/'function'/'using'` 并 `EntrySet(FileFactory)`。本提交清理了未使用的导入（`Token`、`DoGenericData`、`SFactory` 等）。

### FileFactory（入口）

**输入**：`file` 结果（`link`、`children` 两个 repeat）。**输出**：`SlangFile(location,'',link,children)`。**行为**：构建全部 link；构建全部顶层块，白名单校验（仅 `Module/Interface/Class/Function` 合法，违规 `logger.auto(error '文件中包含了编译器不让你包含的成员x')`），构造 `SlangFile` 时过滤只留 `Module`。

### LinkFactory

**行为**：`alias=token_get(data,'name')`；`as` while 逐项 `token_get(item,'name')` 拼导入链。输出 `Link(location,alias,as)`。

### ModifierFactory

**行为**：`each_child` 逐项取裸 token 值收集修饰符名；重复检测 `length != Set.size` 时 warn；互斥检测 `public+private`、`static+instance` 并存时 error。输出 `Modifier(location, public_, static_)`：`public_`=`public?true:private?false:null`，`static_`=`instance?false:static?true:null`。

### ModuleFactory / InterfaceFactory / ClassFactory

- **ModuleFactory**：`modifier`/`name`/`children` repeat 逐项 build。输出 `Module`。
- **InterfaceFactory**：同上 + `DoGenericIden`；children 白名单校验（仅 `Variable/Function/Operation/Cast`，违规报错不过滤）。输出 `Interface`。
- **ClassFactory**：同上 + `extends/implements` 可选节点，缺省回退 `AnyType`。输出 `Class`（`implement_` 为公共字段）。

### FunctionFactory / UsingFactory / EnumFactory / VariableFactory / OperationFactory / CastFactory

| 工厂 | 读取 | 输出 | 校验 |
|---|---|---|---|
| FunctionFactory | `name/modifier` + `DoGenericIden`/`DoParamIden` + `'type'`(返回) + `'stmt'`(体) | `Function` | — |
| UsingFactory | `name/modifier` + `'type'` + `DoGenericIden` | `Using` | — |
| EnumFactory | `'children'` while 逐项 `token_get(item,'name')` | `Enum` | 成员重复时 error |
| VariableFactory | `name/modifier` + `'type'` + `value` 可选（剥 `value` 后按内层 `expr` 取） | `Variable` | `AutoType` 且无初值时报「无法占卜」 |
| OperationFactory | `name/modifier` + `DoParamIden` + `'type'` + `token_get('op')` + `'stmt'` | `Operation` | — |
| CastFactory | `name/modifier` + `DoParamIden` + `'type'`(目标) + `'stmt'` | `Cast` | — |

无初值时统一回退 `NullLiteralExpr(location(data))`。

---

## factory/slang/expr.ts —— 表达式工厂

### expr_factory_register(factory:Factory)

**行为**：注册 12 项：`'ternary'/'binary'/'lambda'/'array'/'parenthesized'/'identifier'/'number'/'string'/'boolean'/'null'/'postfix'/'prefix'`。`7416cfc` 将原先十余个独立的 `new/minus/plus/bit_not/not/cast_prefix/arg/member/index/inc_prefix/dec_prefix/inc_postfix/dec_postfix` 工厂合并为 `PostfixFactory` 与 `PrefixFactory` 两个按 `fix_list` 迭代的工厂。

### 代表性工厂行为

- **字面量**：`number` 经 `infrastructure/number` 的 `convert` 归一——十进制小整数为二进制串，带小数点或前缀（`0x/0o/0b`）为 `[整数分段, 小数分段]` 结构，超 31 位整数按 31 位分段包成 `ArrayExpr`（详见 `infrastructure-number.md`）；`string` 经 `JSON.parse` 去引号后按 `infrastructure/string` 脱糖为字符码 `ArrayExpr`；`boolean` 产出 `BooleanLiteralExpr`；`null` 忽略值产出 `NullLiteralExpr`。
- **IdentifierFactory**：`token_get(data,'name')`。
- **ParenthesizedFactory**：`generate(data,'expr',build)` 后把节点位置覆写为括号整体位置。
- **ArrayFactory**：`'array_data'` while 逐项直接 `build(item)`（项即表达式节点，保留元素自身位置）。
- **LambdaFactory**：`DoGenericIden`+`DoParamIden`+`'type'`(返回)+`'stmt'`(体)；输出 `LambdaExpr(location, generic, param, ret, body)`。
- **operation 标记**：`PostfixFactory` 读取文法 `postfix` 顶层的 `no_operation` 节点决定 `operation=!has_child(data,'no_operation')` 并传给每个后缀修正节点；`PrefixFactory` 同理读取 `prefix` 顶层 `no_operation`，构造前缀包装节点时传入 `operation`，`MemberPostfixExpr`/`CastPrefixExpr`/`TernaryExpr` 固定 `false`。**本轮修复**：移除 `f67bcbb` 在 `PostfixFactory`/`PrefixFactory` 末尾无条件执行的 `expr.operation=operation`——该语句会把字面量/标识符、成员访问与强转节点的固定 `false` 覆写为 `true`；改为仅当 `prefix` 无前缀修正符且带 `no_operation` 标记时，将内部 `postfix` 表达式 `operation` 置为 `false`（如 `operator x++` 的 `no_operation` 由 `prefix` 顶层消费，内部 `postfix` 工厂看不到该标记，需要由 `PrefixFactory` 传播）。新增用例 `postfix与prefix不覆写基础表达式固定的operation标记` 固定该行为。
- **PostfixFactory**：按 `'primary'` 取基础表达式，读取 `'fix_list'` repeat 后从左到右逐个包裹：`inc/dec` → `IncPostfixExpr/DecPostfixExpr`；`index` → `IndexPostfixExpr`（经 `item` 内 `'index'` 取子表达式）；`member` → `MemberPostfixExpr`（取 `'name'` token）；`arg` → `ArgPostfixExpr`（组合 `DoGenericData`+`DoParamData`）。
- **PrefixFactory（本轮修复）**：按 `'primary'` 取 `PostfixExprGrammar` 别名结果（工厂分发其 `name='postfix'`），读取 `'fix_list'` repeat（`7416cfc` 原稿误读 `'primary'`/`'prefix_list'`，且文法侧 `prefix` 需要 `primary` 别名），收集项后**逆序**包裹，保证 `!-x` 嵌套为 `NotPrefixExpr(MinusPrefixExpr(x))`；`not/plus/minus/bit_not/new` 分别产出对应前缀节点，`cast` 经 `'type'` 取类型产出 `CastPrefixExpr`；`inc/dec` 沿用既有行为复用 `IncPostfixExpr/DecPostfixExpr`（见文末注意点 4）。
- **BinaryFactory/TernaryFactory**：按 `left/right/op` 与 `cond/left/right` 读取（文法经 `$.a` 别名捕获）。

---

## factory/slang/stmt.ts —— 语句工厂

### stmt_factory_register(factory:Factory)

**行为**：注册 22 项：`'var_decl'/'assign'/'expr_stmt'/'await'/'throw'/'break'/'continue'/'label'/'goto'/'delete'/'do_while'/'switch'/'stmt_line'/'switch_case'/'if'/'while'/'for'/'foreach'/'try'/'lock'/'list'`。

### 代表性工厂行为

- **VarDeclFactory**：`name/type`；`operation=!has_child(data,'no_operation')`（本提交新增）；`value` 可选（剥 `value` 后按 `init` 取）；`AutoType` 且值为 null 字面量时报「无法占卜」。
- **AssignFactory**：`left/right/op`，并计算 `operation`（本提交新增）。
- **ExprStmtFactory**：`expr`。**Await/Throw/Delete**：单子节点。**Break/Continue**：仅位置。
- **IfFactory**：`cond/then`，`else` 可选（剥 `else` 后按 `else` 取），缺省空 `ListStmt`。
- **SwitchFactory**：`expr` + `case` repeat 逐项 build + `default` 可选，缺省空 `ListStmt`。
- **DoWhileFactory**：脱糖为 `ListStmt([体, WhileStmt(条件,体)])`。
- **ForFactory**：`init/cond/step/stmt` 按键直取；`init` 非 `VarDeclStmt` 时报错并透传。
- **ForeachFactory**：脱糖为等价 for——临时变量 `;it`（AutoType）承接 `iter/hasNext/next/value`，体内先声明迭代元素再执行原体；合成的 `ArgPostfixExpr`、`VarDeclStmt` 均显式传 `operation=true`（本提交适配）。
- **TryFactory**：读取 `try/name/type/catch/finally`（catch/finally 为强制段）。
- **LockFactory**：`expr/stmt`。
- **ListFactory/StmtLineFactory**：把捕获的单条语句包进 `ListStmt`。

---

## factory/sasm —— SASM 工厂

### command_factory_register(factory:Factory)

**行为**：注册 14 项命令工厂：`decl/assign/operand_command/ret/push/lock/unlock/int/int_set/jmp/jz/await/delete/in`（本提交拆行整理导入并加入 operation）。

- **DeclFactory**：`type/name`；`operation=!has_child(data,'no_operation')`（本提交新增）。`operand` 可选，缺省回退 `NullLiteralOperand(location,'')`；**本轮修复**：真实匹配树中可选 `operand` 是 OptionalGrammar 包装节点（`name='operand'`，内层在 `child` 中），此前直接 `generate(data,'operand')` 会构建包装节点而返回 `null`；现先 `child_get` 剥层，兼容工厂测试里的直挂别名节点。`AutoType` 且无操作数时报「无法占卜」。
- **AssignFactory**：按键 `left/right` 读取，传入 `AssignCommand(location,left,right,operation)`（AST 字段本轮改为 `left`/`right`，与文法及工厂语义对齐），计算 `operation`。
- **OperandCommandFactory**：`operand` 子节点包装为 `OperandCommand`；本轮将文法改为 `$.s('operand_command', $.u('operand','operand'))` 包装后该工厂在真实管线可达。
- **Ret/Push/Lock/Int/Delete/InFactory**：按 `operand`/`size` 读取 `LiteralOperand` 构建。
- **IntSet/Jmp/Jz/AwaitFactory**：经 `token_get` 读 `catch/label/true+false/body`。

### operand_factory_register(factory:Factory)

**行为**：注册 `number/string/boolean/null/identifier/address/deref/plus/minus/not/bit_not/post_inc/post_dec/pre_inc/pre_dec/pop/out/int_get/alloc/cast/index/member/call/binary`。

- **本轮修复**：`null` 误注册为 `NumberLiteralFactory` 改回 `NullLiteralFactory`；补上漏写的 `AllocFactory`；`deref_of` 注册键对齐文法名 `deref`；`member` 本轮补齐文法产生式 `member <operand> <name>` 后成为可达工厂。
- **operation 标记（本提交新增）**：一元命令操作数、`index`、`call`、`binary` 均按 `!has_child(data,'no_operation')` 传 `operation`；`pop/out/int_get`、`cast`、`alloc`、`member` 固定/无标记。
- **StringLiteralFactory**：`JSON.parse` 去引号并转字符码语义（操作数类型收窄为 `LiteralOperand` 子类）。
- **MemberFactory**：`generate<Operand>(data,'operand',build)` + `token_get(data,'name')` → `MemberOperand(location,operand,name)`（本轮补齐文法后可从真实 token 流构建）。

### ZoneFactory / DefineFactory / FileFactory（factory/sasm/zone.ts）

- **ZoneFactory**：`name` + `body` repeat 逐项 `build` 为 `Command[]`，输出 `Zone`。
- **DefineFactory**：`name` while 链逐项取 `item.data!.value`（**本轮修复**：文法 `$.w('name', $.t('chain', ...), '.')` 的项是 token 节点，原实现按 `token_get(item,'name')` 恒得 `undefined`；现直接读 `data.value`，并经 `each_child` 收集）→ `DoGenericIden`/`DoParamIden` + `zones` repeat，输出 `Define`。
- **FileFactory（入口）**：读取 `defines` repeat 逐项 build 为 `Define[]`，输出 `SAsmFile(location,'',defines)`（**本轮修复**：原实现读取键 `'define'` 与文法 repeat 名 `defines` 不一致，导致 `sasm_ast` 恒为空；本提交新增该入口但键名写错）。`zone_factory_register` 注册 `'zone'/'define'` 并 `EntrySet(FileFactory)`。

### DoParamData(data,build):LiteralOperand[]（factory/sasm/shared.ts）

**行为**：`child_get(child_get(data,'param'),'param_list')` 剥 `param` 层 → 逐项直接 `build(item)`（项即操作数节点，别名 `param_item`；此前对每项再查 `'param_item'` 键恒得 null，实参列表恒空）；无 `param` 时返回 `[]`。

---

## factory/type.ts —— 类型工厂

### type_factory_register(factory:Factory)

**行为**：注册 7 项：`'number_type'/'boolean_type'/'void_type'/'fix_type'/'lambda_type'/'custom_type'/'auto_type'`；返回 `factory` 支持链式注册。

- **FixTypeFactory**：读取 `'type'` 基础类型并 `build`，为 `null` 时返回 `null`；随后读取 `'fix_list'` repeat，按出现顺序把 `reference`→`RefType`、`pointer`→`PointerType`、`array`→`ArrayType` 由内向外包裹，输出 `FixType` 子类（字段 `element`）。例：`number*[]` 构建为 `ArrayType(PointerType(NumberType))`。
- **LambdaTypeFactory**：`DoGenericIden`+`DoParamIden`+`'ret_type'`；输出 `LambdaType(location,generic,param,ret)`。
- **CustomTypeFactory**：`custom_name` while 逐项拼接裸 token 值为名称；`GenericData` 实参直接 `build` 逐项（键取类型自身的 `CustomType.name`，非自定义类型退化为空串键）。
- **AutoTypeFactory**：仅位置。
- **本轮修复**：类型文法产出 `fix_type` 节点，但 `FixTypeFactory` 此前未注册且 `array` 后缀写了不可匹配的 `'[]'` 单 token，导致类型构建恒为 `null`、SASM `decl` 类型为空；现注册 `fix_type` 并补 `null` 基础类型保护，不再注册旧 `pointer_type/ref_type/array_type` 工厂。

---

## 已知行为注意点

1. 文法侧表达式与类型后缀已改为 `fix_list` 迭代形式，成员访问、后缀自增、类型 `*`/`&`/`[]` 等后缀形式可经真实管线解析（由 `grammar/slang/test/expr.test.ts`、`grammar/slang/test/type.test.ts`、`factory/slang/test/type.test.ts` 与 `driver/test/frontend.parse.test.ts` 覆盖）；`stmt`/`block` 等其它左递归形式仍受活动保护限制，工厂层对这些产生式的端到端可达性受限。表达式二元链回溯开销仍存在，详见 `frontend-parse-model.md` 与 `frontend-parse-grammar.md`。
2. Interface/Class 的 children 校验只报错不过滤，非法子节点仍混入 `children` 数组（仅 File 层过滤）。
3. `OperandCommandFactory` 现由文法包装节点 `operand_command` 驱动；`AssignCommand` 字段已改为 `left`/`right`；`member` 文法/工厂已对齐（`member <operand> <name>`）。
4. `PrefixFactory` 对前缀 `inc/dec` 修正符仍复用 `IncPostfixExpr/DecPostfixExpr` 而非 `IncPrefixExpr/DecPrefixExpr`，为 `fb269bc` 既有行为（测试与文档已固定），归作者决策。
