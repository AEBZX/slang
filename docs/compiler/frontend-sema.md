# 编译器前端 · 语义分析（sema）

- 模块路径：`compiler/src/core/frontend/sema`
- 职责：定义语义分析模型接口（符号表、作用域、Sema 工具契约），并提供全局符号表构建、slib 声明标记、作用域栈、日志器与类型解析/比较工具实现。
- 文中签名均照抄源码；`SourceLocation`、`Diagnostic`、`Logger`、`LEVELS`、`SourceLocationToString` 来自 `core/infrastructure/logger.ts`，`map`、`merge` 来自 `core/infrastructure/map.ts`。

---

## sema/model.ts —— 语义分析模型接口

### SymbolTable（类型别名）

```ts
export type SymbolTable=Map<string,ASTNode>
```

**输入**：无（类型定义）。**输出**：名字到 AST 节点的映射类型。**行为**：约定单个作用域的符号存储结构。

### Scope（接口）

```ts
export interface Scope{
    path:string[]
    state:Map<string,boolean>
    lookup(name:string,no_func?:boolean):ASTNode|null
    insert(name:string,node:ASTNode):void
    implement_set(child:string,father:string):void
    implement(child:string,father:string):boolean
    enter(func?:boolean):void
    leave():void
}
```

**输入**：无（接口定义）。**输出**：作用域操作契约。**行为**：约定按名查找与插入、接口继承登记与查询、进入/离开作用域的接口；`path` 为限定名构建使用的路径栈，`state` 为作用域状态映射；`lookup` 的 `no_func` 控制是否穿透函数作用域边界，`enter` 的 `func` 标记新作用域是否为函数作用域。

### Sema（接口）

```ts
export interface Sema{
    scope:Scope
    logger:Logger
    real_type(type:Type,tool:Sema,generic?:Map<string,Type>):Type
    type_is(a:Type,b:Type,tool:Sema):boolean
    type_sub(child:Type,father:Type,tool:Sema):boolean
    global_build(ast:ASTNode,tool:Sema):ASTNode
    slib_mark(ast:SlangFile[]):SlangFile[]
    decl_check(ast:ASTNode,tool:Sema):void
    expr_check(ast:ASTNode,tool:Sema):ASTNode
    goto_check(ast:ASTNode,tool:Sema):void
}
```

**输入**：无（接口定义）。**输出**：语义分析工具契约。**行为**：`scope` 持有符号作用域，`logger` 输出诊断；`real_type` 将类型解析为真实类型，`type_is` 判断两类型是否等价，`type_sub` 判断 `child` 是否为 `father` 的子类型，三个方法由 `UtilTypeSemaFactory` 挂载；`global_build` 构建全局符号表并返回处理后的 AST 节点，由 `GlobalBuildSemaFactory` 挂载；`slib_mark` 标记 slib 声明，由 `SlibMarkSemaFactory` 挂载；`decl_check`、`expr_check`、`goto_check` 为声明检查、表达式检查与跳转检查的接口方法。

### SemaFactory（类型别名）

```ts
export type SemaFactory=(node:ASTNode,tool:Sema)=>ASTNode
```

**输入**：AST 节点与语义分析工具。**输出**：处理后的 AST 节点。**行为**：约定语义分析工厂函数的统一签名。

---

## sema/build.ts —— 全局符号表构建

```ts
function global_build(ast:ASTNode,tool:Sema):ASTNode
export function GlobalBuildSemaFactory(factory:Sema):Sema
```

### global_build(ast, tool)

**输入**：待处理的 AST 节点 `ast` 与语义分析工具 `tool`。**输出**：处理后的 AST 节点。**行为**：依次将节点交给 `FunctionFactory`、`ClassInterfaceFactory`、`VariableFactory`、`EnumFactory` 处理并返回最终节点。各工厂的规则如下：

- `global_name(name, tool)`：返回 `tool.scope.path` 各段与 `name` 以 `.` 连接得到的限定名。
- `FunctionFactory`：`Function` 节点以 `global_name(node.name, tool)` 为键调用 `tool.scope.insert` 登记，返回该节点；其他节点原样返回。
- `ClassInterfaceFactory`：`Class`、`Interface` 节点先以 `global_name(node.name, tool)` 为键登记；记录 `tool.scope.state` 中 `in_class` 的原值（缺省 `false`），将 `in_class` 置为 `true`，把 `node.name` 压入 `tool.scope.path`；随后对每个 `children` 元素调用 `tool.global_build(item, tool)` 并用返回值写回 `node.children`；最后在 `finally` 中弹出路径并恢复 `in_class` 原值，返回该节点；其他节点原样返回。
- `VariableFactory`：`Variable` 节点仅当 `modifier.public_` 与 `modifier.static_` 均为真时以 `global_name(node.name, tool)` 为键登记，返回该节点；其他节点原样返回。
- `EnumFactory`：`Enum` 节点仅当 `modifier.public_` 为真时以 `global_name(node.name, tool)` 为键登记，返回该节点；其他节点原样返回。

### GlobalBuildSemaFactory(factory)

**输入**：`Sema` 对象。**输出**：同一 `factory` 对象。**行为**：把 `global_build` 挂载到 `factory.global_build` 并返回 `factory`。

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

## sema/utils/identifier.ts —— 标识符工具

该文件仅包含描述模块职责的注释，未导出任何函数、类型或常量。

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
export class SScope implements Scope{
    table: SymbolTable[]
    state:Map<string,boolean>
    implement_:Map<string,string[]>
    index_max:number[]=[-1]
    path:string[]
    constructor()
    implement_set(child: string, father: string): void
    implement(child: string, father: string): boolean
    lookup(name: string,no_func:boolean=false): ASTNode | null
    insert(name: string, node: ASTNode): void
    enter(func:boolean=false): void
    leave(): void
}
```

**输入**：无（类定义）。**输出**：`Scope` 的栈式实现。**行为**：

- 构造时 `table` 为仅含一个空符号表的数组（根作用域），`state`、`implement_` 为空映射，`path` 为空数组，`index_max` 初值为 `[-1]`（表示当前不在函数作用域边界内）。
- `implement_set(child, father)`：确保 `child` 有继承列表；若列表已包含 `father` 则直接返回，否则追加 `father`；若 `father` 已有登记的父接口列表，则对每个 `grandfather` 递归调用 `implement_set(child, grandfather)`。重复调用不会重复追加。
- `implement(child, father)`：返回 `child` 的继承列表是否包含 `father`；`child` 未登记时返回 `false`。
- `lookup(name, no_func=false)`：取 `index_max` 最后一项为边界 `boundary`，从 `table` 末尾向开头遍历；遇到 `index <= boundary` 且 `no_func` 为 `false` 时停止；命中则返回该节点，否则返回 `null`。查找不修改 `table`。
- `insert(name, node)`：把节点写入当前栈顶作用域。
- `enter(func=false)`：`func` 为 `true` 时把当前栈顶索引压入 `index_max` 作为函数边界，随后压入一个新的空符号表。
- `leave()`：栈中只剩根作用域时不做操作；否则弹出栈顶作用域，弹出后若新栈顶索引等于 `index_max` 最后一项则同时弹出该边界记录。

---

## sema/utils/type.ts —— 类型解析与比较

```ts
function type_is(a:Type,b:Type,tool:Sema):boolean
function type_sub(a:Type,b:Type,tool:Sema):boolean
function real_type(type:Type,tool:Sema,generic?:Map<string,Type>):Type
export function UtilTypeSemaFactory(factory:Sema):Sema
```

### type_is(a, b, tool)

**输入**：待比较的两个类型 `a`、`b` 与语义分析工具 `tool`。**输出**：两类型是否等价。**行为**：先对两侧执行 `tool.real_type` 得到真实类型，然后按以下顺序判定：

- 任一侧为 `AnyType` 返回 `true`。
- 两侧同为 `NumberType`、`VoidType` 或 `BooleanType` 返回 `true`。
- 一侧为 `RefType` 时取其 `element` 继续递归比较（引用穿透）。
- 两侧同为 `FixType` 时，仅当同为 `ArrayType` 或同为 `PointerType` 才继续递归比较 `element`，否则返回 `false`。
- 两侧同为 `LambdaType` 时，要求 `generic`、`params` 数量与键集合一致且对应值通过 `type_is`，`ret` 也通过 `type_is`。
- 两侧同为 `ClassType` 时：类名相同时要求 `generic` 数量与键一致且对应值通过 `type_is`；类名不同时当 `tool.type_sub(a,b)` 或 `tool.type_sub(b,a)` 任一为真返回 `true`，否则返回 `false`。
- 两侧同为 `EnumType` 时比较 `name` 是否相等。
- 其余组合返回 `false`。

### type_sub(a, b, tool)

**输入**：`a` 为待判定的子类型，`b` 为父类型，`tool` 为语义分析工具。**输出**：`a` 是否为 `b` 的子类型。**行为**：参数已是 `ClassType` 时直接使用自身，否则先执行 `tool.real_type` 解析为真实类型，然后：

- 两侧同为 `LambdaType` 时，要求 `generic` 与 `params` 的数量、键一致且对应类型满足 `type_sub`，`ret` 满足 `type_sub`。
- 两侧同为 `ClassType` 时，类名相同返回 `true`，否则返回 `tool.scope.implement(child.name, father.name)`。
- 其余情况退化为 `type_is(child, father, tool)`。

### real_type(type, tool, generic?)

**输入**：待解析类型 `type`，语义分析工具 `tool`，可选的泛型参数替换映射 `generic`（键为泛型参数名，值为真实类型，默认空映射）。**输出**：解析后的 `Type`。**行为**：

- 非 `CustomType` 类型：
  - `ArrayType`、`PointerType` 递归解析 `element` 并保留 `location` 构造同类新实例。
  - `RefType` 递归解析 `element` 并保留 `real` 标记与 `location` 构造新实例。
  - `LambdaType` 先以当前环境解析 `generic` 中的约束，得到本层泛型映射，再与传入环境合并后解析 `params` 与 `ret`，返回新的 `LambdaType`。
  - 其他非自定义类型（`NumberType`、`BooleanType`、`VoidType`、`AutoType`、`AnyType` 等）原样返回。
- `CustomType` 类型：
  - 解析 `type.generic` 中各实参为真实类型得到 `generic_`。
  - 若传入环境 `generic` 含有 `type.name`，直接返回对应类型（泛型参数替换）。
  - 通过 `tool.scope.lookup(type.name)` 查找声明；未找到时以 `error` 级别调用 `tool.logger.auto` 记录 `无法名称为<name>的泛型/类/接口/枚举/类型别名,编译器无法占卜真实类型`（位置取 `type.location`），并返回 `AnyType(type.location)`。
  - 声明为 `Type` 实例时原样返回该节点。
  - 声明为 `Enum` 时，若 `type.generic` 非空则记录 `error` 级别诊断 `枚举<name>不能写泛型`，返回以 `generic_` 为泛型表的 `EnumType`。
  - 声明为 `Using` 或 `Class` 时，按泛型形参声明顺序用 `generic_` 的值绑定实参：有对应实参时取实参，缺少时以当前环境（传入环境、`generic_` 与已绑定形参）解析形参约束；后续形参的约束解析环境包含前面已绑定的形参。
  - `Using`：绑定别名泛型后，以合并后的环境（传入环境、`generic_`、绑定结果）解析 `block.using` 并返回结果类型。
  - `Class`：绑定类泛型后构建环境（传入环境、`generic_`、绑定结果）并重建成员列表：`Cast`、`Operation` 的 `param`、`cast`/`ret` 使用该环境解析；`Function` 先在该环境中解析自身 `generic` 约束，再与 `generic` 合并为函数环境后解析 `param` 与 `ret`；`Variable` 解析其 `type`；其他成员保持原节点。返回 `ClassType(type.location, type.name, generic_, fields)`。
  - 其他声明类型原样返回。

### UtilTypeSemaFactory(factory)

**输入**：实现了 `Sema` 基础字段的对象。**输出**：同一 `factory` 对象。**行为**：把 `type_is`、`type_sub`、`real_type` 挂载到 `factory` 上并返回，使 `factory` 获得 `Sema` 对应能力。
