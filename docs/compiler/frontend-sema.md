# 编译器前端 · 语义分析（sema）

- 模块路径：`compiler/src/core/frontend/sema`
- 职责：定义语义分析模型接口（作用域、Sema 工具契约），并提供全局符号表构建、slib 声明标记、跳转标签构建与检查、脱糖标识符生成、作用域栈、日志器与类型解析/比较工具实现。
- 文中签名均照抄源码；`SourceLocation`、`Diagnostic`、`Logger`、`LEVELS`、`SourceLocationToString` 来自 `core/infrastructure/logger.ts`，`map`、`merge` 来自 `core/infrastructure/map.ts`。

---

## sema/model.ts —— 语义分析模型接口

### Scope（接口）

```ts
export interface Scope<K,V>{
    lookup(name:K):V|null
    force_lookup(name:K):V|null
    insert(name:K,data:V):void
    global_insert(name:K,data:V):void
    enter(split?:boolean):void
    leave():void
}
```

**输入**：无（接口定义）；`K` 为键类型，`V` 为值类型。**输出**：作用域操作契约。**行为**：约定按名查找、强制按名查找、当前作用域插入、全局表插入、进入与离开作用域的接口；`lookup` 在当前可见作用域中按键查找并返回对应值或 `null`，`force_lookup` 在全局表与全部局部作用域中按键查找并返回对应值或 `null`，`insert` 把值写入当前作用域，`global_insert` 把值写入全局表，`enter` 创建并进入新的作用域（`split` 为真时形成阻挡外层局部作用域的边界），`leave` 退出当前作用域。

### Sema（接口）

```ts
export interface Sema{
    path:string[]
    logger:Logger
    symbol:Scope<string,ASTNode>
    label:Scope<string,boolean>
    overload:Scope<string,number>
    implement:Scope<string,string[]>
    state:Map<string,boolean>
    static_operation:string[]
    static_cast:string[]
    static_cast_index:number
    real_type(type:Type,tool:Sema,generic?:Map<string,Type>):Type
    type_is(a:Type,b:Type,tool:Sema):boolean
    type_sub(child:Type,father:Type,tool:Sema):boolean
    //构建全局符号表,全局operation,cast,function标准化
    global_build(ast:ASTNode,tool:Sema):ASTNode
    //标记slib的声明信息的lib_ref=true
    slib_mark(ast:SlangFile[]):SlangFile[]
    //构建局部符号表和检查,operation,cast,function标准化
    decl_check(ast:ASTNode,tool:Sema):void
    //表达式类型检查
    expr_check(ast:ASTNode,tool:Sema):ASTNode
    goto_check(ast:Stmt|(Zone[]),tool:Sema):void
}
```

**输入**：无（接口定义）。**输出**：语义分析工具契约。**行为**：

- `path` 为限定名构建使用的路径栈；`logger` 输出诊断。
- `symbol` 存放符号表中名称到 AST 节点的映射；`label` 存放标签名称到布尔标记的映射；`overload` 存放函数限定名到当前重载序号的映射；`implement` 存放类名到其父类/接口名列表的映射；`state` 存放布尔状态标记（如 `in_class`）；`static_operation`、`static_cast` 保存脱糖后的运算与转换标识，`static_cast_index` 为转换脱糖序号计数器。
- `real_type` 将类型解析为真实类型，`type_is` 判断两类型是否等价，`type_sub` 判断 `child` 是否为 `father` 的子类型；三者由 `UtilTypeSemaFactory` 挂载。
- `global_build` 构建全局符号表并返回处理后的 AST 节点，由 `GlobalBuildSemaFactory` 挂载。
- `slib_mark` 标记 slib 声明，由 `SlibMarkSemaFactory` 挂载。
- `decl_check`、`expr_check`、`goto_check` 为声明检查、表达式检查与跳转检查的接口方法；`goto_check` 接收 `Stmt` 或 `Zone[]`，由 `GotoCheckSemaFactory` 挂载。

### SemaFactory（类型别名）

```ts
export type SemaFactory=(node:ASTNode,tool:Sema)=>ASTNode
```

**输入**：AST 节点与语义分析工具。**输出**：处理后的 AST 节点。**行为**：约定语义分析工厂函数的统一签名。

---

## sema/build.ts —— 全局符号表构建

```ts
function global_name(name:string,tool:Sema):string
function FunctionFactory(node:ASTNode, tool:Sema):ASTNode
function ClassInterfaceFactory(node:ASTNode, tool:Sema):ASTNode
function VariableFactory(node:ASTNode, tool:Sema):ASTNode
function EnumFactory(node:ASTNode, tool:Sema):ASTNode
function CastFactory(node:ASTNode, tool:Sema):ASTNode
function OperationFactory(node:ASTNode, tool:Sema):ASTNode
function UsingFactory(node:ASTNode, tool:Sema):ASTNode
function ModuleFactory(node:ASTNode, tool:Sema):ASTNode
function FileFactory(node:SlangFile, tool:Sema):ASTNode
function build(node:ASTNode,tool:Sema):ASTNode
export function GlobalBuildSemaFactory(factory:Sema):Sema
```

### global_name(name, tool)

**输入**：声明名 `name` 与语义分析工具 `tool`。**输出**：限定名字符串。**行为**：把 `tool.path` 的各段与 `name` 依次以 `.` 连接返回；`tool.path` 为空时直接返回 `name`。

### FunctionFactory(node, tool)

**输入**：AST 节点与语义分析工具。**输出**：处理后的节点。**行为**：节点不是 `Function` 时原样返回。是 `Function` 时，以 `global_name(node.name, tool)` 为限定名：查询 `tool.overload.lookup(name)`，无记录时向 `overload` 插入 `0` 且本次序号为 `0`，有记录时取该记录值为本次序号、向 `overload` 写回序号加 `1` 并把序号加 `1`，使同名函数的第 n 次登记依次得到序号 `0`、`1`、`2`……；若 `tool.symbol.lookup(name)` 非空，以 `error` 级别调用 `tool.logger.auto` 记录 `${name}已经存在了`；随后以 `function_name(name, index)` 为键把节点插入 `tool.symbol` 并返回该节点。

### ClassInterfaceFactory(node, tool)

**输入**：AST 节点与语义分析工具。**输出**：处理后的节点。**行为**：节点既非 `Class` 也非 `Interface` 时原样返回。否则以 `global_name(node.name, tool)` 为名，若 `tool.symbol.lookup(name)` 非空则记录 `error` 级别诊断 `${name}已经存在了`，随后把节点插入 `tool.symbol`；记录 `tool.state` 中 `in_class` 的原值（不存在时按 `false` 处理），将其置为 `true`，把 `node.name` 压入 `tool.path`；对 `node.children` 每个元素调用 `tool.global_build(item, tool)` 并写回 `node.children`；最后在 `finally` 中弹出路径并把 `in_class` 恢复为原值，返回该节点。

### VariableFactory(node, tool)

**输入**：AST 节点与语义分析工具。**输出**：处理后的节点。**行为**：节点不是 `Variable` 或 `modifier.public_` 与 `modifier.static_` 不同时为真时原样返回。否则以 `global_name(node.name, tool)` 为名，若已存在同名符号则记录 `error` 级别诊断 `${name}已经存在了`，再把节点插入 `tool.symbol` 并返回该节点。

### EnumFactory(node, tool)

**输入**：AST 节点与语义分析工具。**输出**：处理后的节点。**行为**：节点不是 `Enum` 或 `modifier.public_` 不为真时原样返回。否则以 `global_name(node.name, tool)` 为名，若已存在同名符号则记录 `error` 级别诊断 `${name}已经存在了`，再把节点插入 `tool.symbol` 并返回该节点。

### CastFactory(node, tool)

**输入**：AST 节点与语义分析工具。**输出**：脱糖后的 `Function` 节点。**行为**：节点不是 `Cast` 时原样返回。否则取当前 `tool.static_cast_index` 作为序号并自增，用 `cast_name(序号)` 作为函数名，新建 `Function(node.location, cast_name(序号), node.modifier, new Map(), node.param, node.cast, node.body)`，复制 `node.lib_ref` 到新节点，并把新节点交给 `tool.global_build(data, tool)` 处理后的结果返回。

### OperationFactory(node, tool)

**输入**：AST 节点与语义分析工具。**输出**：脱糖后的 `Function` 节点。**行为**：节点不是 `Operation` 时原样返回。否则用 `operation_name(node.op)` 作为函数名，新建 `Function(node.location, operation_name(node.op), node.modifier, new Map(), node.param, node.ret, node.body)`，复制 `node.lib_ref` 到新节点，并把新节点交给 `tool.global_build(data, tool)` 处理后的结果返回。

### UsingFactory(node, tool)

**输入**：AST 节点与语义分析工具。**输出**：处理后的节点。**行为**：节点不是 `Using` 时原样返回。否则以 `global_name(node.name, tool)` 为名，若 `tool.symbol.lookup(name)` 非空则记录 `error` 级别诊断 `${name}已经存在了`，再把节点插入 `tool.symbol` 并返回该节点。

### ModuleFactory(node, tool)

**输入**：AST 节点与语义分析工具。**输出**：处理后的节点。**行为**：节点不是 `Module` 时原样返回。否则在压入路径前以 `global_name(node.name, tool)` 计算模块限定名 `name`；把 `node.name` 压入 `tool.path`，对 `node.children` 每个元素调用 `tool.global_build(item, tool)` 并写回 `node.children`，随后在 `finally` 中弹出路径。之后查询 `tool.symbol.lookup(name)`：若不存在则把当前节点以 `name` 为键插入 `tool.symbol` 并返回当前节点；若已存在但不是 `Module`，记录 `error` 级别诊断 `${name}已经存在了` 并返回当前节点；若已存在且为 `Module`，以 `new Module(node.location, node.name, node.modifier, [...module.children, ...node.children])` 作为合并结果写回 `tool.symbol` 并返回当前节点。

### FileFactory(node, tool)

**输入**：`SlangFile` 节点与语义分析工具。**输出**：处理后的节点。**行为**：对 `node.children` 每个元素调用 `tool.global_build(item, tool)` 并把结果作为 `Module` 写回 `node.children`，返回该节点。

### build(node, tool)

**输入**：AST 节点与语义分析工具。**输出**：处理后的 AST 节点。**行为**：按以下顺序分派并返回对应工厂结果：`SlangFile` → `FileFactory`、`Module` → `ModuleFactory`、`Using` → `UsingFactory`、`Operation` → `OperationFactory`、`Cast` → `CastFactory`、`Enum` → `EnumFactory`、`Variable` → `VariableFactory`、`Class` 或 `Interface` → `ClassInterfaceFactory`、`Function` → `FunctionFactory`；其余节点原样返回。

### GlobalBuildSemaFactory(factory)

**输入**：`Sema` 对象。**输出**：同一 `factory` 对象。**行为**：把 `global_build` 挂载为 `build` 函数并返回 `factory`。

---

## sema/goto/build/slang.ts —— slang 标签构建

```ts
export function SlangBuild(node:Stmt,tool:Sema)
```

### SlangBuild(node, tool)

**输入**：slang 语句 `node` 与语义分析工具 `tool`。**输出**：无。**行为**：递归遍历语句 `node`：

- `LabelStmt`：若 `tool.label.lookup(node.label)` 非空，以 `error` 级别调用 `tool.logger.auto` 记录 `${node.label}已经存在了`；随后以 `node.label` 为键、`true` 为值插入 `tool.label`。
- 递归访问 `IfStmt` 的 `then` 与 `otherwise`，`WhileStmt` 的 `body`，`ForStmt` 的 `step` 与 `body`，`SwitchStmt` 每个 `case_` 的 `stmt` 与 `default_`，`TryStmt` 的 `try_body`、`catch_body`、`finally_body`，`LockStmt` 的 `body`，`ListStmt` 的每个 `stmts`，以及 `AwaitStmt` 的 `stmt`。
- 其他语句不产生操作。

---

## sema/goto/build/sasm.ts —— sasm 标签构建

```ts
export function SAsmBuild(node:Zone[],tool:Sema)
```

### SAsmBuild(node, tool)

**输入**：sasm `Zone` 数组 `node` 与语义分析工具 `tool`。**输出**：无。**行为**：对数组中每个 `Zone`，以 `item.name` 为键、`true` 为值插入 `tool.label`。

---

## sema/goto/check/slang.ts —— slang 跳转检查

```ts
export function SlangCheck(node:Stmt,tool:Sema)
```

### SlangCheck(node, tool)

**输入**：slang 语句 `node` 与语义分析工具 `tool`。**输出**：无。**行为**：递归遍历语句 `node`：

- `GotoStmt`：若 `tool.label.lookup(node.label)` 为 `null`，以 `error` 级别调用 `tool.logger.auto` 记录 `${node.label}不存在`。
- 递归访问 `IfStmt` 的 `then` 与 `otherwise`，`WhileStmt` 的 `body`，`ForStmt` 的 `step` 与 `body`，`SwitchStmt` 每个 `case_` 的 `stmt` 与 `default_`，`TryStmt` 的 `try_body`、`catch_body`、`finally_body`，`LockStmt` 的 `body`，`ListStmt` 的每个 `stmts`，以及 `AwaitStmt` 的 `stmt`。
- 其他语句不产生操作。

---

## sema/goto/check/sasm.ts —— sasm 跳转检查

```ts
export function SAsmCheck(node:Zone[],tool:Sema)
```

### SAsmCheck(node, tool)

**输入**：sasm `Zone` 数组 `node` 与语义分析工具 `tool`。**输出**：无。**行为**：遍历每个 `Zone` 的 `command`：

- `JmpCommand`：若 `tool.label.lookup(command.label)` 为 `null`，以 `error` 级别调用 `tool.logger.auto` 记录 `${command.label}不存在`。
- `JzCommand`：分别检查 `command.true_goto` 与 `command.false_goto`，对应标签在 `tool.label` 中查找为 `null` 时以 `error` 级别调用 `tool.logger.auto` 分别记录 `${command.true_goto}不存在` 与 `${command.false_goto}不存在`。
- 其他命令不产生操作。

---

## sema/goto/index.ts —— 跳转检查挂载

```ts
export function GotoCheckSemaFactory(factory:Sema)
```

### GotoCheckSemaFactory(factory)

**输入**：`Sema` 对象。**输出**：同一 `factory` 对象。**行为**：在 `factory` 上挂载 `goto_check` 方法：当 `node` 为数组时先对 `Zone[]` 调用 `SAsmBuild`，再调用 `SAsmCheck`；否则对 `Stmt` 调用 `SlangBuild`，再调用 `SlangCheck`。返回 `factory`。

---

## sema/slib/mark.ts —— slib 声明标记

```ts
function mark(ast:Block|SlangFile):Block|SlangFile
function slib_mark(ast:SlangFile[]):SlangFile[]
export function SlibMarkSemaFactory(factory:Sema):Sema
```

### mark(ast)

**输入**：`Block` 或 `SlangFile` 节点。**输出**：同一节点。**行为**：

- `SlangFile`：把每个 `children` 元素经 `mark` 递归处理并写回 `children`，返回该 `SlangFile`；`SlangFile` 自身不设置 `lib_ref`。
- 其他 `Block`：将 `ast.lib_ref` 置为 `true`；若节点为 `Class`、`Interface` 或 `Module`，再把每个 `children` 元素经 `mark` 递归处理并写回 `children`；返回该节点。其他块节点只设置 `lib_ref`。

### slib_mark(ast)

**输入**：`SlangFile` 数组。**输出**：新的 `SlangFile` 数组，元素为经 `mark` 处理的同一批文件实例。**行为**：对输入数组每个元素调用 `mark` 并收集结果返回。

### SlibMarkSemaFactory(factory)

**输入**：`Sema` 对象。**输出**：同一 `factory` 对象。**行为**：把 `slib_mark` 挂载到 `factory.slib_mark` 并返回 `factory`。

---

## sema/utils/identifier.ts —— 脱糖标识符

```ts
export function function_name(name:string,index:number):string
export function operation_name(op:string):string
export function cast_name(index:number):string
```

### function_name(name, index)

**输入**：函数限定名 `name` 与重载序号 `index`。**输出**：字符串 `${name}^overload@${index}`。**行为**：拼接函数脱糖后的标准标识符。

### operation_name(op)

**输入**：运算符字符串 `op`。**输出**：字符串 `^operation@${op}`。**行为**：拼接运算符脱糖后的标准标识符。

### cast_name(index)

**输入**：转换序号 `index`。**输出**：字符串 `^cast@${index}`。**行为**：拼接转换脱糖后的标准标识符。

---

## sema/utils/logger.ts —— SemaLogger

```ts
export class SemaLogger implements Logger{
    error(message: string)
    warn(message: string)
    info(message: string)
    log(message: string)
    flush()
    auto(message: Diagnostic)
}
```

**输入**：各方法接收消息字符串，`auto` 接收带级别的 `Diagnostic`。**输出**：`error`/`warn`/`info`/`log` 向控制台输出对应级别前缀与消息；`flush` 无返回值；`auto` 无返回值。**行为**：

- `error` 将内部错误标记置位，并以 `LEVELS.ERROR` 前缀输出消息。
- `warn`、`info`、`log` 分别以 `LEVELS.WARN`、`LEVELS.INFO`、`LEVELS.LOG` 前缀输出消息，不置错误标记。
- `flush` 在已记录过 `error` 时调用 `process.exit(114514)`。
- `auto` 按 `message.level` 分派到对应方法，输出文本为 `message.message + '在' + SourceLocationToString(message.location)`；`level` 为 `error` 时经 `error` 置错误标记。

---

## sema/utils/scope.ts —— SScope

```ts
export class SScope<K,V> implements Scope<K,V>{
    global:Map<K,V>
    local:Map<K,V>[]
    split_index:number[]
    constructor()
    force_lookup(name:K):V|null
    lookup(name:K):V|null
    insert(name:K,data:V):void
    global_insert(name:K,data:V):void
    enter(split?:boolean):void
    leave():void
}
```

**输入**：无（类定义）；泛型参数 `K` 为键类型、`V` 为值类型。**输出**：`Scope<K,V>` 的栈式实现。**行为**：

- 构造时 `global` 为空映射，`local` 为仅含一个空映射的数组（根作用域），`split_index` 为 `[0]`（当前作用域允许查找的最小 `local` 下标）。
- `force_lookup(name)`：先查 `global`，命中则返回对应值；否则从 `local` 末尾向下标递减到 `0`（含）逐层查找，命中则返回该层对应值，全部未命中返回 `null`；查找不改变 `local` 顺序。
- `lookup(name)`：先查 `global`，命中则返回对应值；否则从 `local` 末尾向下标递减到 `split_index` 末项（含）逐层查找，命中则返回该层对应值，全部未命中返回 `null`；查找不改变 `local` 顺序。
- `insert(name, data)`：把值写入 `local` 末尾（当前作用域）。
- `global_insert(name, data)`：把值写入 `global`。
- `enter(split?)`：计算新作用域的最小可见下标——`split` 为真时取当前 `local.length`（只允许访问新作用域本身），否则取 `split_index` 末项（继承当前边界）；随后把该下标压入 `split_index` 并压入一个新的空映射到 `local`。
- `leave()`：`local` 长度不大于 `1` 时不做操作；否则同时弹出 `local` 与 `split_index` 的末尾项。

---

## sema/utils/type.ts —— 类型解析与比较

```ts
function type_is(a:Type,b:Type,tool:Sema):boolean
function type_sub(a:Type,b:Type,tool:Sema):boolean
function real_type(type:Type,tool:Sema,generic:Map<string,Type>=new Map()):Type
export function UtilTypeSemaFactory(factory:Sema):Sema
```

### type_is(a, b, tool)

**输入**：待比较的两个类型 `a`、`b` 与语义分析工具 `tool`。**输出**：两类型是否等价。**行为**：先对两侧执行 `tool.real_type` 得到真实类型，然后按以下顺序判定：

- 任一侧为 `AnyType` 返回 `true`。
- 两侧同为 `NumberType`、`VoidType` 或 `BooleanType` 返回 `true`。
- 一侧为 `RefType` 时取其 `element` 继续递归比较（引用穿透）。
- 两侧同为 `FixType` 时，仅当同为 `ArrayType` 或同为 `PointerType` 才继续递归比较 `element`，否则返回 `false`。
- 两侧同为 `LambdaType` 时，要求 `generic`、`params` 数量与键集合一致且对应值通过 `type_is`，`ret` 也通过 `type_is`。
- 两侧同为 `ClassType` 时：类名相同时要求 `generic` 数量与键集合一致且对应值通过 `type_is`，满足返回 `true`；类名不同时当 `tool.type_sub(a,b)` 或 `tool.type_sub(b,a)` 任一为真返回 `true`，否则返回 `false`。
- 两侧同为 `EnumType` 时比较 `name` 是否相等。
- 其余组合返回 `false`。

### type_sub(a, b, tool)

**输入**：`a` 为待判定的子类型，`b` 为父类型，`tool` 为语义分析工具。**输出**：`a` 是否为 `b` 的子类型。**行为**：`a` 已是 `ClassType` 时直接使用自身，否则执行 `tool.real_type` 解析为真实类型；`b` 同理，然后：

- 两侧同为 `LambdaType` 时，要求 `generic` 与 `params` 的数量、键集合一致且对应类型满足 `type_sub`，`ret` 满足 `type_sub`；任一不满足返回 `false`。
- 两侧同为 `ClassType` 时，类名相同返回 `true`，否则返回 `tool.implement.lookup(child.name)?.includes(father.name) ?? false`。
- 其余情况退化为 `type_is(child, father, tool)`。

### real_type(type, tool, generic)

**输入**：待解析类型 `type`，语义分析工具 `tool`，可选的泛型参数替换映射 `generic`（键为泛型参数名，值为真实类型，默认空映射）。**输出**：解析后的 `Type`。**行为**：

- 非 `CustomType` 类型：
  - `ArrayType`、`PointerType` 递归解析 `element` 并保留 `location` 构造同类新实例。
  - `RefType` 递归解析 `element` 并保留 `real` 标记与 `location` 构造新实例。
  - `LambdaType` 先以当前环境解析 `generic` 中的约束得到 `lambda_generic`，再把 `generic` 与 `lambda_generic` 合并为环境，以该环境解析 `params` 与 `ret`，返回新的 `LambdaType`。
  - 其他非自定义类型（`NumberType`、`BooleanType`、`VoidType`、`AutoType`、`AnyType` 等）原样返回。
- `CustomType` 类型：
  - 解析 `type.generic` 中各实参为真实类型得到 `generic_`。
  - 若传入环境 `generic` 含有 `type.name`，直接返回 `generic.get(type.name)`。
  - 通过 `tool.symbol.lookup(type.name)` 查找声明；未找到时以 `error` 级别调用 `tool.logger.auto` 记录 `无法名称为<name>的泛型/类/接口/枚举/类型别名,编译器无法占卜真实类型`（位置取 `type.location`），并返回 `AnyType(type.location)`。
  - 声明为 `Type` 实例时原样返回该节点。
  - 声明为 `Enum` 时，若 `type.generic` 非空则记录 `error` 级别诊断 `枚举<name>不能写泛型`，返回以 `generic_` 为泛型表的 `EnumType`。
  - 声明为 `Using` 或 `Class` 时，通过 `bind_generic(params)` 按泛型形参声明顺序用 `generic_` 的值绑定实参：有序实参有对应项时取该项，缺少时以当前环境（传入环境 `generic` 与 `generic_`，并随绑定推进写入已绑定的形参）解析形参约束；形参约束与已绑定结果构成该声明的泛型映射。
  - `Using`：绑定别名泛型得到 `alias_generic` 后，以 `merge(generic, merge(generic_, alias_generic))` 为环境解析 `block.using` 并返回结果类型。
  - `Class`：绑定类泛型得到 `class_generic` 后构建环境 `env = merge(generic, merge(generic_, class_generic))` 并重建成员列表：`Cast`、`Operation` 的 `param`、`cast`/`ret` 使用 `env` 解析；`Function` 先以 `env` 解析自身 `generic` 约束得到 `function_generic`，再与 `env` 合并为 `function_env` 后解析 `param` 与 `ret`；`Variable` 以 `env` 解析其 `type`；其他成员保持原节点。返回 `ClassType(type.location, type.name, generic_, fields)`。
  - 其他声明类型原样返回。

### UtilTypeSemaFactory(factory)

**输入**：实现了 `Sema` 基础字段的对象。**输出**：同一 `factory` 对象。**行为**：把 `type_is`、`type_sub`、`real_type` 挂载到 `factory` 上并返回，使 `factory` 获得 `Sema` 对应能力。
