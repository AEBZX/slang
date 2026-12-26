# 编译器前端 · Slang AST 工厂层

- 模块路径：`compiler/src/core/frontend/parse/factory/slang`
- 职责：把 `grammar/slang` 产出的 `MatchResult` 树转换为 `ast/decl` + `ast/slang/*` 的 AST 节点；`BlockFactory`/`ExprFactory`/`StmtFactory`/`TypeFactory` 各自向 `SlangFactory` 注册一批「语法名 → 工厂函数」，`FileFactory` 作为入口。
- 通用约定：工厂签名 `SlangASTFactory=(data,logger,build)`；开头统一 `if(data==null)return null`；`build(result)` 按 `result.name` 分发（未注册名返回 `null`）；位置统一由 `location(data)` 从 `index` 递归合并。

---

## factory/slang/block.ts —— 块层工厂（BlockFactory）

### BlockFactory（导出注册入口）

```ts
export function BlockFactory(factory:SlangFactory)
```

**输入**：待注册的 `SlangFactory`。**输出**：链式注册后的 `SlangFactory`。**行为**：注册 `'link'/'modifier'/'module'/'enum'/'variable'/'operation'/'cast'/'interface'/'class'/'function'/'using'`，并以 `EntrySet(FileFactory)` 设定入口。

### FileFactory（入口）

**输入**：`file` 的 `MatchResult`（`key['link']`、`key['children']`）。**输出**：`new File(location(data),'',link,children.filter(i=>i instanceof Module))`。**行为**：构建全部 link；构建全部顶层块并**过滤掉非 Module 节点**，对被过滤者逐个 `logger.auto(error '文件顶层只能有模块')`；文件名固定为空串。

### LinkFactory / ModifierFactory

- **LinkFactory**：`index[1]`=别名 token；`index[3]` 的 WhileGrammar `index` 逐项取 `key['name_chain']?.index[0]` 拼导入链。输出 `Link(location,alias,as)`。
- **ModifierFactory**：遍历 `index` 收集修饰符名；重复修饰符 `logger.auto(warn '修饰符重复了哥们')`；`public+private`、`static+instance` 并存 `logger.auto(error '修饰符矛盾了...')`。输出 `Modifier(location, public_, static_)`——`private`/`instance` 仅参与校验，不落字段。

### ModuleFactory / InterfaceFactory / ClassFactory / FunctionFactory / UsingFactory / EnumFactory / VariableFactory / OperationFactory / CastFactory

| 工厂 | 读取 | 输出 | 校验 |
|---|---|---|---|
| ModuleFactory | `index[0]`=modifier、`index[1]`=名、`key['children']` | `Module(location,name,modifier,children)` | — |
| InterfaceFactory | 同上 + `key['generic']`（可缺，`has_generic` 判断） | `Interface(...)` | children 含 Module/Class/Interface/Using/Enum 时逐个报错 |
| ClassFactory | 同上 + `key['extends_']`、`key['implement_']` | `Class(...,extends_,implement_)` | children 含 Module/Interface/Using/Enum 报错 |
| FunctionFactory | `index[5]`=返回、`index[9]`=体、`key['param']` | `Function(...,generic,param,ret,body)` | — |
| UsingFactory | `index[5]`=被别名类型 | `Using(...,using,generic)` | — |
| EnumFactory | `key['children']` 项的 `index[0]` | `Enum(...,children:string[])` | — |
| VariableFactory | `index[3]`=类型、`key['value']` | `Variable(...,type,value)` | `AutoType` 且无值时报「无法占卜」错误 |
| OperationFactory | `index[4]` 项的 `index[0]`=op、`index[8]`=返回、`index[9]`=体、`key['param']` | `Operation(...,op,param,ret,body)` | — |
| CastFactory | `index[4]`=目标类型、`index[8]`=体、`key['param']` | `Cast(...,param,cast,body)` | — |

generic/param 的读取约定（Interface/Class/Function/Using/Operation/Cast 同）：`key.has('generic')` 判断可选段，逐项 `item.index[0]`=名、`build(item.index[2])`=约束/类型，收进 `Map<string,Type>`（同名后写覆盖先写）。

### 已知行为注意点

- **ClassFactory 键名与文法不符**：文法捕获名是 `'extends'`/`'implements'`（`$.c('extends',...)`），工厂读 `'extends_'`/`'implement_'` → `extends_`/`implement_` 恒为 `null`（已提交测试 `class工厂从extends捕获构建父类型` 失败）。另外 `Class` 构造器的 `implement_` 参数未存为字段，implements 信息无处落地。
- **VariableFactory 初值恒 null**：`key['value']` 是可选结果本身（`name='value'`，无对应注册工厂 → `build` 返回 `null`），真正的初值表达式在 `key['expr']`（可选结果的 `index[1]`）。`VarDeclFactory` 同病。
- **FileFactory 依赖的导出名**：构造 `File`；已提交测试 import 的是 `SlangFile`（仅存在于工作区未提交的 decl.ts 重命名）——提交与测试不同步（测试 `file工厂过滤顶层非module节点` 失败）。此外 `link` repeat 为空时其空 `index` 子匹配会让 `location(data)` 抛 TypeError（见 model 文档 location 注意点）。
- Interface/Class 的 children 校验只报错不过滤，非法子节点仍混入 `children` 数组（仅 File 层做了过滤）。
- `SlangFactory` 构造器中 `this.logger=new ParseLogger()` 执行了两次（`utils/factory.ts`），无害但冗余。

---

## factory/slang/expr.ts —— 表达式工厂（ExprFactory）

### ExprFactory（导出注册入口）

注册名与输出（`ExprFactory(factory)` 链式注册 22 项）：`'ternary'→TernaryExpr`、`'binary'→BinaryExpr`、`'minus'/'plus'→MinusPrefixExpr/PlusPrefixExpr`、`'bit_not'→BitNotPrefixExpr`、`'not'→NotPrefixExpr`、`'cast_prefix'→CastPrefixExpr`、`'dec_prefix'/'inc_prefix'→DecPostfixExpr/IncPostfixExpr`、`'arg_postfix'→ArgPostfixExpr`、`'member_postfix'→MemberPostfixExpr`、`'index_postfix'→IndexPostfixExpr`、`'dec_postfix'/'inc_postfix'→DecPostfixExpr/IncPostfixExpr`、`'lambda'→LambdaExpr`、`'array'→ArrayExpr`、`'parenthesized'→内层expr`、`'identifier'→IdentifierExpr`、`'null'→NullLiteralExpr`、`'boolean'→BoolLiteralExpr`、`'string'→StringLiteralExpr`、`'number'→NumberLiteralExpr`。

### 代表性工厂行为

- **字面量/标识符**：取 `index[0]` token 的 `value`（`'null'` 忽略值）。输出节点携带合并后的 `location`。
- **ParenthesizedExprFactory**：`build(key['expr']!)` 并把返回节点的 `location` 覆写为括号整体位置（原节点位置丢失）。
- **ArrayLiteralFactory**：`key['array_data']?.index` 逐项 build；无该键返回 `null`。输出 `ArrayExpr(location, elements)`。
- **LambdaExprFactory**：`key['generic']→key['generic_list']` 与 `key['param']` 取列表；`index[5]`=返回、`index[6]`=体。输出 `LambdaExpr(location, generic, params, ret, body)`。
- **后缀**：`index[0]`=子表达式；Index 另取 `index[2]`、Member 取 `index[2]` token；Arg 取 `key['generic']`/`key['param']`。`inc_prefix/dec_prefix` 复用 Inc/DecPostfixExpr 节点（前缀自增/自减与后缀同构）。
- **Binary/Ternary**：按 `index[0]/[1]/[2]` 与 `[0]/[2]/[4]` 取操作数与操作符（文法 `'?'` 在 `':'` 前）。

### 已知行为注意点

- **CastPrefixFactory 索引错位**：读 `type=index[0]`、`expr=index[1]`，而文法形状是 `['(', Type, ')', Prefix]`——应为 `type=index[1]`、`expr=index[3]`。实测 `cast_type=null`、`expr` 被塞成类型节点（测试 `cast_prefix工厂按类型包裹子表达式` 失败）。
- **LambdaExprFactory 项键读取错误**：对 `generic_list`/`param` 的索引项再取 `item.key.get('generic_data')`/`get('param_iden')`，但 WhileGrammar 的索引项**本身就是** `generic_data`/`param_iden` 匹配——实际运行 `name.value` 抛 TypeError（测试 `lambda工厂构建参数映射与返回类型` 失败）。参数类型取 `key['type']?.index[0]` 亦多剥一层（`.index[0]` 是 token）。
- `ArgPostfixExpr` 输出的 `generic:Type[]`、`args:Expr[]` 与构造参数名一致；节点另有恒空的 `call_target`/`add_this` 字段。

---

## factory/slang/stmt.ts —— 语句工厂（StmtFactory）

### StmtFactory（导出注册入口）

注册 20 项：`'var_decl'→VarDeclStmt`、`'assign'→AssignStmt`、`'expr_stmt'→ExprStmt`、`'await_stmt'→AwaitStmt`、`'return_stmt'→ReturnStmt`、`'throw_stmt'→ThrowStmt`、`'break_stmt'→BreakStmt`、`'continue_stmt'→ContinueStmt`、`'label_stmt'→LabelStmt`、`'goto_stmt'→GotoStmt`、`'delete_stmt'→DeleteStmt`、`'if_stmt'→IfStmt`、`'switch_case_stmt'→SwitchCaseStmt`、`'switch_stmt'→SwitchStmt`、`'do_while_stmt'→脱糖 ListStmt`、`'while_stmt'→WhileStmt`、`'for_stmt'→ForStmt`、`'foreach_stmt'→脱糖 ForStmt`、`'try_stmt'→TryStmt`、`'list_stmt'→ListStmt`。

### 代表性工厂行为

- **VarDeclFactory**：`index[1]`=名、`index[3]`=类型；`AutoType` 无初值报「无法占卜」错误；无初值回退 `NullLiteralExpr`。
- **AssignStmtFactory**：`index[0]/[2]`=左右值、`key['op']?.index[0]`=操作符。
- **ReturnStmtFactory**：有 `key['expr']` 取 `key['expr']?.index[1]`，无则回退 null 字面量。
- **IfStmtFactory**：`index[1]`=条件、`key['then']`=then、`key['else']` 缺省回退空 `ListStmt`。
- **SwitchStmtFactory**：`index[1]`=条件、`key['case']` 逐项 build、`key['default']` 缺省回退空 ListStmt。
- **DoWhileStmtFactory**：脱糖为 `ListStmt([体, WhileStmt(条件, 体)])`（体执行两份引用）。
- **ForStmtFactory**：`index[2]/[4]/[6]/[8]`=init/cond/step/体；init 非 `VarDeclStmt` 时报错并以占位变量 `';错误容错'`（AnyType+null）替换。
- **ForeachStmtFactory**：脱糖为等价 `for`——`';Foreach变量'`（AutoType）承接 `序列.__iter()`，循环条件 `!';Foreach变量'.hasNext()`，步进 `.next()`，体内先 `var 元素 = ';Foreach变量'.now()` 再执行原体；迭代方法调用均构造成员+实参后缀表达式。
- **TryStmtFactory**：无 catch 且无 finally 时直接返回 try 体；否则 `key['catch']` 的 `index[2]`=名、`index[4]`=类型、`index[6]`=体，`key['finally']` 的 `index[1]`=体；缺省段以 `AnyType`/空 ListStmt 填充。
- **ListStmtFactory**：取语句列表逐项 build。

### 已知行为注意点

- **ReturnStmtFactory**：可选结果 `key['expr']` 的 `index` 只有 1 个元素（值表达式），读 `index[1]` 恒 undefined → 返回值恒 `null`（测试 `return语句工厂提取返回值` 失败）。应为 `index[0]`。
- **IfStmtFactory**：读 `index[1]`（`'('` 字面量 token）作条件、`key['then']` 作 then——文法没有 `'then'` 键（子结果名为 `'expr'`/`'stmt'`）；应为 `index[2]`/`index[4]`（测试 `if语句工厂按语法捕获构建then分支` 失败，且空 else 触发 location 崩溃）。
- **ListStmtFactory**：读 `data.index[1]`——文法 `$.s('list_stmt',)` 无子规则，恒 undefined → TypeError（测试 `list_stmt工厂构建语句列表` 失败）；测试期望从 `key['stmts']` 取列表。
- **SwitchStmtFactory**：`expr=build(index[1])` 取到 `'('` token → 条件恒 null（应为 `index[2]`）。
- **WhileStmtFactory**：`cond=build(index[1])`、`stmt=build(index[3])` 取到 `'('`/`')'` token → 恒 null（应为 `index[2]`/`index[4]`）。
- **DoWhileStmtFactory**：`cond=build(index[1])`（实为体）、`stmt=build(index[3])`（实为 `'('`）——条件被建成语句节点、体为 null（应为 `index[4]`/`index[1]`）。
- **ForeachStmtFactory**：按 `index[1]/[3]/[5]/[7]` 读名/类型/序列/体，文法形状是 `['foreach','(',ID,':',Expr,')',Stmt]`——名取到 `'('`、类型取到 `':'`、序列取到 `')'`、体取到 undefined（脱糖产物中内层变量名与序列表达式错误）。
- **VarDeclFactory**：初值读取同 VariableFactory（`key['value']` 恒 build 为 null）。

---

## factory/slang/type.ts —— 类型工厂（TypeFactory）

### TypeFactory（导出注册入口）

注册 9 项：`'number_type'→NumberType`、`'boolean_type'→BooleanType`、`'void_type'→VoidType`、`'pointer_type'→PointerType`、`'ref_type'→RefType`、`'array_type'→ArrayType`、`'lambda_type'→LambdaType`、`'auto_type'→AutoType`、`'custom_type'→CustomType`。

### 行为

- 基础类型（number/boolean/void/auto）：仅返回对应节点与位置。
- 包裹类型（pointer/ref/array）：`build(index[0])` 作内层，输出 `FixType` 子类（字段名 `element`）。
- **LambdaTypeFactory**：`key['generic']→key['generic_list']` 逐项（`index[0]`=名、约束 build，缺省回退 `AnyType`）；`key['param']→key['param_list']` 逐项（`index[0]`=名、`key['type']`=参数类型）；`index[3]`=返回。输出 `LambdaType(location, generic, param, ret)`。
- **CustomTypeFactory**：`key['custom_name']` 的项逐一拼接 `index[0].value` 成点分名；`key['generic']→key['generic_list']` 逐项（`index[0]` token 值为键名、`build(item.key['type'])` 为类型，缺省回退 `AnyType`）。输出 `CustomType(location, name, generic)`。

### 已知行为注意点

- **CustomTypeFactory 无容错**：`key['generic']` 缺失时 `generic_list!.index` 直接 TypeError（测试 `custom_type无泛型时应构建空泛型映射` 失败）；且文法把 generic 段设为必选，无泛型自定义类型本就无法命中该产生式（见 grammar 文档）。
- **LambdaTypeFactory 泛型约束路径**：约束的 TypeGrammar 结果登记在 `generic_data` 的 `extends` 可选结果的 `key['type']` 下，两级访问；当前实现读 `item.key.get('type')`（一级）→ 恒回退 `AnyType`（测试 `lambda_type泛型约束取自extends捕获` 失败）。参数类型读 `param_data.key['type']` 是正确的。
- 顶层无 `'any_type'`/`'class_type'`/`'using_type'` 等注册：`AnyType/ClassType/UsingType` 只能由其他工厂内部构造，不能从文法直接产出。