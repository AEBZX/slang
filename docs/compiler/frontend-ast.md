# 编译器前端 · AST 模块

- 模块路径：`compiler/src/core/frontend/ast`
- 职责：定义前端解析产物的抽象语法树——通用节点基类与公共接口（`decl.ts`），以及 Slang 语言的块、表达式、语句、类型节点（`slang/`）；节点只承载数据，不包含行为逻辑。
- 文中签名均照抄自源码；`SourceLocation` 来自 `core/infrastructure/logger.ts`，结构为 `{ file: string, line: number[], text: string }`。

---

## ast/decl.ts —— 通用 AST 基础声明

### ASTNode（接口）

```ts
export interface ASTNode{
    readonly location:SourceLocation
}
```

**输入**：无（类型定义）。**输出**：一个要求实现者持有 `readonly location` 的接口。**行为**：全部 AST 节点的公共根，仅约定源码位置字段。

### SlangASTNode（接口）

```ts
export interface SlangASTNode extends ASTNode{
    type:Type|null
}
```

**输入**：无。**输出**：在 `ASTNode` 基础上追加可变 `type` 字段的接口。**行为**：Slang 专属节点的公共约定；`type` 故意不为 readonly，供后续语义阶段回填节点类型，缺省 `null`。

### Expr（类）

```ts
export class Expr implements SlangASTNode{
    constructor(public location:SourceLocation,public operation:boolean) {
    }
    type: Type|null=null
}
```

**输入**：`location` —— 节点源码位置；`operation` —— 该表达式是否为操作（由文法可选的 `no_operation` 标记决定，工厂层默认传 `true`，命中 `operator` 关键字标记时传 `false`）。**输出**：`Expr` 实例。**行为**：表达式节点基类；构造时设置 `location` 与 `operation`；`type` 默认 `null`。

### Type（类）

```ts
export class Type implements SlangASTNode{
    constructor(public location:SourceLocation) {
    }
    type: Type|null=null
}
```

**输入**：`location`。**输出**：`Type` 实例。**行为**：类型节点基类；自带一个自引用 `type` 字段（默认 `null`），供类型系统回填。

### Stmt（类）

```ts
export class Stmt implements SlangASTNode{
    constructor(public location:SourceLocation) {}
    type: Type|null=null
}
```

**输入**：`location`。**输出**：`Stmt` 实例。**行为**：语句节点基类，`type` 默认 `null`。

### Link（类）

```ts
export class Link implements SlangASTNode{
    location: SourceLocation
    type: Type | null
    constructor(location: SourceLocation,public alias:string,public as:string[]) {
        this.location = location
        this.type = null
    }
}
```

**输入**：`location`；`alias` —— link 声明的别名；`as` —— 被导入的名字列表。**输出**：`Link` 实例。**行为**：描述 `link <别名> as <名字...>` 声明；构造时将 `type` 置 `null`。

### Modifier（类）

```ts
export class Modifier implements SlangASTNode{
    constructor(location:SourceLocation,public public_:boolean|null,public static_:boolean|null) {
        this.location=location
    }
    type: Type | null=null
    location: SourceLocation
}
```

**输入**：`location`；`public_`、`static_` —— 两个修饰符位，类型为 `boolean|null` 三态。**输出**：`Modifier` 实例。**行为**：记录声明修饰符；`public`/`private` 归入 `public_`（无声明为 null），`static`/`instance` 归入 `static_`（无声明为 null）；互斥/重复修饰符在工厂层仅告警，不进入节点。

### Block（类）

```ts
export class Block implements SlangASTNode{
    location: SourceLocation
    type: Type | null
    constructor(location: SourceLocation,public name:string,public modifier:Modifier) {
        this.location = location
        this.type = null
    }
}
```

**输入**：`location`；`name` —— 声明名；`modifier` —— 修饰符节点。**输出**：`Block` 实例。**行为**：块级（声明）节点基类，`ast/slang/block.ts` 中的所有声明类均继承它。

### SlangFile（类）

```ts
export class SlangFile implements SlangASTNode{
    type: Type | null
    location: SourceLocation
    constructor(location: SourceLocation,public filename:string,public link:Link[],public children:Module[]) {
        this.location = location
        this.type = null
    }
}
```

**输入**：`location`；`filename` —— 文件名；`link` —— 文件级 link 列表；`children` —— 顶层 `Module` 列表。**输出**：`SlangFile` 实例。**行为**：编译单元根节点；工厂构造 `SlangFile` 时 `filename` 传空字符串，由驱动层回填；`children` 只保留 `Module` 节点（其它顶层块报 error 后过滤）。

### SAsmASTNode（接口）

```ts
export interface SAsmASTNode extends ASTNode{
    type:Type|null
    readonly location:SourceLocation
}
```

**输入**：无（接口定义）。**输出**：在 `ASTNode` 基础上追加可变 `type` 字段并保留 `readonly location` 的接口。**行为**：SASM 节点的公共约定。

---

## ast/type.ts —— 类型节点

本文件所有类型节点继承 `decl.Type`（因此自带 `location` 与默认 `null` 的 `type` 字段），仅承载类型数据。`SourceLocation` 同 `decl.ts`。`Variable`/`Function`/`Operation`/`Cast` 来自 `ast/slang/block.ts`。

### NumberType / BooleanType / VoidType / AutoType / AnyType（类）

```ts
export class NumberType extends Type{}
export class BooleanType extends Type{}
export class VoidType extends Type{}
export class AutoType extends Type{}
export class AnyType extends Type{}
```

**输入**：继承 `Type` 构造，仅传 `location`。**输出**：对应类型节点实例。**行为**：基础/特殊类型的空标记类，无新增字段。

### FixType（类）

```ts
export class FixType extends Type{
    constructor(location:SourceLocation,public element:Type) {
        super(location)
    }
}
```

**输入**：`location`；`element` —— 被修饰的元素类型。**输出**：`FixType` 实例。**行为**：后缀修饰类型的公共基类，保存 `element`；`ArrayType`、`PointerType`、`RefType` 继承它。

### ArrayType / PointerType（类）

```ts
export class ArrayType extends FixType{}
export class PointerType extends FixType{}
```

**输入**：继承 `FixType` 构造（`location, element`）。**输出**：数组/指针类型实例。**行为**：空标记子类，分别表示数组与指针修饰。

### RefType（类）

```ts
export class RefType extends FixType{
    constructor(location:SourceLocation,element:Type,public real:boolean=false) {
        super(location,element)
    }
}
```

**输入**：`location`；`element` —— 被引用元素类型；`real` —— 引用标记，默认 `false`。**输出**：`RefType` 实例。**行为**：引用类型节点，保存 `element` 与 `real` 标记。

### LambdaType（类）

```ts
export class LambdaType extends Type{
    constructor(location:SourceLocation,public generic:Map<string,Type>,public params:Map<string,Type>,public ret:Type) {
        super(location)
    }
}
```

**输入**：`location`；`generic` 泛型参数名到约束类型的映射；`params` 参数名到类型的映射；`ret` 返回类型。**输出**：`LambdaType` 实例。**行为**：lambda 类型节点，保存泛型表、参数表与返回类型。

### CustomType（类）

```ts
export class CustomType extends Type{
    constructor(location:SourceLocation,public name:string,public generic:Map<string,Type>) {
        super(location)
    }
}
```

**输入**：`location`；`name` —— 自定义类型名；`generic` —— 泛型实参映射。**输出**：`CustomType` 实例。**行为**：自定义/具名类型的基类，保存名称与泛型映射。

### ClassType（类）

```ts
export class ClassType extends CustomType{
    constructor(location:SourceLocation,name:string,generic:Map<string,Type>,public fields:(Variable|Function|Operation|Cast)[],public this_:boolean=false) {
        super(location,name,generic)
    }
}
```

**输入**：`location`、`name`、`generic`；`fields` —— 类成员节点列表；`this_` —— 类类型标记，默认 `false`。**输出**：`ClassType` 实例。**行为**：类类型节点，在 `CustomType` 基础上保存成员列表与 `this_` 标记。

### UsingType（类）

```ts
export class UsingType extends CustomType{
    constructor(location:SourceLocation,name:string,generic:Map<string,Type>,public target:Type) {
        super(location,name,generic)
    }
}
```

**输入**：`location`、`name`、`generic`；`target` —— 别名指向的目标类型。**输出**：`UsingType` 实例。**行为**：类型别名类型节点，保存目标类型。

### EnumType（类）

```ts
export class EnumType extends CustomType{}
```

**输入**：继承 `CustomType` 构造（`location, name, generic`）。**输出**：`EnumType` 实例。**行为**：枚举类型节点，无新增字段。

---

## ast/slang/block.ts —— Slang 块级（声明）节点

本文件所有类继承 `decl.Block`，均先经 `super(location,name,modifier)` 初始化公共字段；`generic`、`param` 字段一律为 `Map<string,Type>`（名字 → 类型）。

### Module（类）

```ts
export class Module extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public children:Block[]) {
        super(location,name,modifier)
    }
}
```

**输入**：`location`、`name`、`modifier` 与 `children: Block[]`（子声明列表）。**输出**：`Module` 实例。**行为**：模块声明节点；工厂层会校验文件顶层只允许 Module。

### Interface（类）

```ts
export class Interface extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public generic:Map<string,Type>,public children:(Variable|Function|Operation|Cast)[]) {
        super(location,name,modifier)
    }
}
```

**输入**：公共字段之外，`generic` 为泛型参数表，`children` 为接口成员（只允许变量/函数/运算符/转换）。**输出**：`Interface` 实例。**行为**：接口声明节点；成员中出现模块/类/接口/枚举/别名时报错（校验在 InterfaceFactory）。

### Class（类）

```ts
export class Class extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public generic:Map<string,Type>,public children:(Variable|Function|Operation|Cast)[],public extends_:Type,public implement_:Type) {
        super(location,name,modifier)
    }
}
```

**输入**：公共字段之外，`generic` 泛型表、`children` 成员、`extends_` 父类型、`implement_` 实现类型。**输出**：`Class` 实例。**行为**：类声明节点；`extends_` 与 `implement_` 为由构造参数赋值的公共字段。

### Function（类）

```ts
export class Function extends Block{
    index:number=0
    constructor(location: SourceLocation,name:string,modifier:Modifier,public generic:Map<string,Type>,public param:Map<string,Type>,public ret:Type,public body:Stmt) {
        super(location,name,modifier)
    }
}
```

**输入**：`generic` 泛型表、`param` 参数名→类型表、`ret` 返回类型、`body` 函数体语句。**输出**：`Function` 实例。**行为**：函数声明节点；`index` 为可写数值字段，缺省值为 `0`。

### Enum（类）

```ts
export class Enum extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public children:string[]) {
        super(location,name,modifier)
    }
}
```

**输入**：`children` —— 枚举成员名字符串数组。**输出**：`Enum` 实例。**行为**：枚举声明节点；工厂层只存成员名，不存成员值。

### Variable（类）

```ts
export class Variable extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public type:Type,public value:Expr) {
        super(location,name,modifier)
    }
}
```

**输入**：`type` —— 声明的类型；`value` —— 初始化表达式（缺省初始化时工厂填 `NullLiteralExpr`）。**输出**：`Variable` 实例。**行为**：成员变量声明节点；参数属性 `type` 存放声明的类型，覆盖基类 `SlangASTNode.type` 字段。

### Operation（类）

```ts
export class Operation extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public op:string,public param:Map<string,Type>,public ret:Type,public body:Stmt) {
        super(location,name,modifier)
    }
}
```

**输入**：`op` —— 运算符原文（符号或标识符）；`param`/`ret`/`body` 同 Function。**输出**：`Operation` 实例。**行为**：运算符重载声明节点。

### Cast（类）

```ts
export class Cast extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public param:Map<string,Type>,public cast:Type,public body:Stmt) {
        super(location,name,modifier)
    }
}
```

**输入**：`param` 参数表、`cast` 目标类型、`body` 转换体语句。**输出**：`Cast` 实例。**行为**：类型转换声明节点。

### Using（类）

```ts
export class Using extends Block{
    constructor(location: SourceLocation,name:string,modifier:Modifier,public using:Type,public generic:Map<string,Type>) {
        super(location,name,modifier)
    }
}
```

**输入**：`using` —— 被别名的类型；`generic` —— 别名的泛型参数表。**输出**：`Using` 实例。**行为**：类型别名（using）声明节点。

---

## ast/slang/expr.ts —— 表达式节点

除标记类外均直接或间接继承 `decl.Expr`，并保留其 `operation`/`type` 字段。`location` 均在构造时设置。字面量、标识符、数组、lambda、成员访问、强制转型、三目等不参与 `operator` 标记的节点固定传 `operation=false`；自增/自减、下标、调用、前缀运算、二元运算的节点由工厂依据 `no_operation` 节点传入布尔值。

### PrimaryExpr（类）

```ts
export class PrimaryExpr extends Expr{}
```

**输入**：无（继承 `Expr` 构造）。**输出**：`PrimaryExpr` 实例。**行为**：一元/后缀运算最内层操作数的基类标记，无新增字段。

### LiteralExpr（类）

```ts
export class LiteralExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public value:string='') {
        super(location,false)
    }
}
```

**输入**：`value` —— 字面量 token 原文（默认 `''`）。**输出**：`LiteralExpr` 实例。**行为**：字面量基类；`value` 存 token 原文，不做类型转换（字符串字面量带引号、布尔为 `'true'/'false'` 字符串）；`operation` 固定 `false`。

### NumberLiteralExpr / BooleanLiteralExpr / NullLiteralExpr（类）

```ts
export class NumberLiteralExpr extends LiteralExpr{}
export class BooleanLiteralExpr extends LiteralExpr{}
export class NullLiteralExpr extends LiteralExpr{}
```

**输入**：继承 `LiteralExpr` 构造。**输出**：对应标记类实例。**行为**：字面量的空标记类；`NullLiteralExpr` 同时被工厂层用作“缺省值”占位（无初始化的变量、无返回值的 return 等）。字符串字面量不产出独立节点，而是经工厂脱糖为字符码 `ArrayExpr`（详见 `frontend-parse-factory.md`）。

### IdentifierExpr（类）

```ts
export class IdentifierExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public name:string) {
        super(location,false)
    }
}
```

**输入**：`name` —— 标识符原文。**输出**：`IdentifierExpr` 实例。**行为**：标识符引用节点；`operation` 固定 `false`。

### ArrayExpr（类）

```ts
export class ArrayExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public elements:Expr[]) {
        super(location,false)
    }
}
```

**输入**：`elements` —— 数组元素表达式列表。**输出**：`ArrayExpr` 实例。**行为**：数组字面量节点；`operation` 固定 `false`。

### LambdaExpr（类）

```ts
export class LambdaExpr extends PrimaryExpr{
    constructor(location:SourceLocation,public generic:Map<string,Type>,public params:Map<string,Type>,public ret:Type,public body:Stmt) {
        super(location,false)
    }
}
```

**输入**：`generic`/`params` 泛型与参数表、`ret` 返回类型、`body` 函数体。**输出**：`LambdaExpr` 实例。**行为**：lambda 表达式节点，结构镜像 `Function` 声明；`operation` 固定 `false`。

### PostfixExpr（类）

```ts
export class PostfixExpr extends Expr{
    constructor(location:SourceLocation,public expr:Expr,operation:boolean) {
        super(location,operation)
    }
}
```

**输入**：`expr` —— 被作用的后缀操作数；`operation` —— 操作标记。**输出**：`PostfixExpr` 实例。**行为**：后缀运算基类。

#### IncPostfixExpr / DecPostfixExpr（类）

```ts
export class IncPostfixExpr extends PostfixExpr{}
export class DecPostfixExpr extends PostfixExpr{}
```

**输入/输出/行为**：`expr++`、`expr--` 的空标记类，`operation` 由工厂传入；前缀 `++x`/`--x` 经 `PrefixFactory` 同样产出这两个节点（见工厂文档）。

#### MemberPostfixExpr（类）

```ts
export class MemberPostfixExpr extends PostfixExpr{
    constructor(location:SourceLocation,expr:Expr,public member:string) {
        super(location,expr,false)
    }
}
```

**输入**：`expr` 基础表达式、`member` 成员名。**输出**：`MemberPostfixExpr` 实例。**行为**：`expr.member` 成员访问节点；`operation` 固定 `false`。

#### IndexPostfixExpr（类）

```ts
export class IndexPostfixExpr extends PostfixExpr{
    constructor(location:SourceLocation,expr:Expr,public index:Expr,operation:boolean) {
        super(location,expr,operation)
    }
}
```

**输入**：`expr` 基础表达式、`index` 下标表达式、`operation` 操作标记。**输出**：`IndexPostfixExpr` 实例。**行为**：`expr[index]` 下标访问节点。

#### ArgPostfixExpr（类）

```ts
export class ArgPostfixExpr extends PostfixExpr {
    constructor(location: SourceLocation, expr: Expr,public generic:Type[], public args: Expr[],operation:boolean) {
        super(location, expr,operation)
    }
}
```

**输入**：`expr` 被调表达式、`generic` 显式泛型实参列表、`args` 调用实参列表、`operation` 操作标记。**输出**：`ArgPostfixExpr` 实例。**行为**：`expr<泛型>(实参)` 调用节点，字段为 `expr`、`generic`、`args` 与 `operation`。

### PrefixExpr（类）

```ts
export class PrefixExpr extends Expr{
    constructor(location:SourceLocation,public expr:Expr,operation:boolean) {
        super(location,operation)
    }
}
```

**输入**：`expr` —— 被作用的前缀操作数；`operation` —— 操作标记。**输出**：`PrefixExpr` 实例。**行为**：前缀运算基类。

#### 前缀标记类

```ts
export class IncPrefixExpr extends PrefixExpr{}
export class DecPrefixExpr extends PrefixExpr{}
export class CastPrefixExpr extends PrefixExpr{
    constructor(location:SourceLocation,expr:Expr,public cast_type:Type) {
        super(location,expr,false)
    }
}
export class NotPrefixExpr extends PrefixExpr{}
export class MinusPrefixExpr extends PrefixExpr{}
export class BitNotPrefixExpr extends PrefixExpr{}
export class PlusPrefixExpr extends PrefixExpr{}
export class AddrOfPrefixExpr extends PrefixExpr{}
export class DerefPrefixExpr extends PrefixExpr{}
export class NewPrefixExpr extends PrefixExpr{}
```

**输入/输出/行为**：`++x`、`--x`、`!x`、`-x`、`~x`、`+x`、取地址、解引用、new 的节点。除 `CastPrefixExpr`（`cast_type` 存目标类型，文法形态为 `type to expr`，`operation` 固定 `false`）外均为空标记类，`operation` 由工厂传入；`PrefixFactory` 对前缀 `inc/dec` 产出 `IncPostfixExpr`/`DecPostfixExpr` 节点。`NewPrefixExpr` 有对应文法与工厂；`AddrOfPrefixExpr`/`DerefPrefixExpr` 为无对应文法与工厂的节点定义。

### BinaryExpr（类）

```ts
export class BinaryExpr extends Expr{
    constructor(location:SourceLocation,public left:Expr,public right:Expr,public op:string,operation:boolean) {
        super(location,operation)
    }
}
```

**输入**：`left`/`right` 两侧操作数、`op` 运算符原文、`operation` 操作标记。**输出**：`BinaryExpr` 实例。**行为**：二元运算节点；全部算术/位/逻辑/关系/相等运算共用此类，运算种类由 `op` 区分。

### TernaryExpr（类）

```ts
export class TernaryExpr extends Expr{
    constructor(location:SourceLocation,public cond:Expr,public left:Expr,public right:Expr) {
        super(location,false)
    }
}
```

**输入**：`cond` 条件、`left`/`right` 两个分支。**输出**：`TernaryExpr` 实例。**行为**：`cond ? left : right` 三目运算节点；`operation` 固定 `false`。

---

## ast/slang/stmt.ts —— 语句节点

本文件所有类继承 `decl.Stmt`。除特别说明外字段均在构造参数中声明。

### VarDeclStmt（类）

```ts
export class VarDeclStmt extends Stmt{
    constructor(location:SourceLocation,public name:string,public type:Type,public value:Expr,public operation:boolean) {
        super(location)
    }
}
```

**输入**：`name` 变量名、`type` 声明类型、`value` 初始化表达式（缺省时工厂填 `NullLiteralExpr`）、`operation` 操作标记。**输出**：`VarDeclStmt` 实例。**行为**：局部变量声明语句；也是 for 循环 init 位与 foreach 脱糖产物的载体；参数属性 `type` 存放声明的类型，`operation` 由工厂按 `no_operation` 节点计算。

### AssignStmt（类）

```ts
export class AssignStmt extends Stmt{
    constructor(location:SourceLocation,public left:Expr,public right:Expr,public op:string,public operation:boolean) {
        super(location)
    }
}
```

**输入**：`left`/`right` 两侧表达式、`op` 赋值运算符原文（`=`、`+=`、`<<=` 等）、`operation` 操作标记。**输出**：`AssignStmt` 实例。**行为**：赋值语句节点。

### ExprStmt（类）

```ts
export class ExprStmt extends Stmt{
    constructor(location:SourceLocation,public expr:Expr) {
        super(location)
    }
}
```

**输入**：`expr` 表达式。**输出**：`ExprStmt` 实例。**行为**：表达式语句节点；亦用作 for 循环 step 位的载体。

### AwaitStmt（类）

```ts
export class AwaitStmt extends Stmt{
    constructor(location:SourceLocation,public stmt:Stmt) {
        super(location)
    }
}
```

**输入**：`stmt` 被 await 的语句。**输出**：`AwaitStmt` 实例。**行为**：`await <语句>` 包装节点。

### ReturnStmt（类）

```ts
export class ReturnStmt extends Stmt{
    constructor(location:SourceLocation,public value:Expr) {
        super(location)
    }
}
```

**输入**：`value` 返回值表达式。**输出**：`ReturnStmt` 实例。**行为**：return 语句；无返回值时工厂填 `NullLiteralExpr`。

### ThrowStmt（类）

```ts
export class ThrowStmt extends Stmt{
    constructor(location:SourceLocation,public value:Expr) {
        super(location)
    }
}
```

**输入**：`value` 抛出的表达式。**输出**：`ThrowStmt` 实例。**行为**：throw 语句节点。

### BreakStmt / ContinueStmt（类）

```ts
export class BreakStmt extends Stmt{
    constructor(location:SourceLocation) {
        super(location)
    }
}
export class ContinueStmt extends Stmt{
    constructor(location:SourceLocation) {
        super(location)
    }
}
```

**输入/输出/行为**：只携带位置的 `break`/`continue` 节点，无附加数据。

### LabelStmt（类）

```ts
export class LabelStmt extends Stmt{
    constructor(location:SourceLocation,public label:string) {
        super(location)
    }
}
```

**输入**：`label` 标签名。**输出**：`LabelStmt` 实例。**行为**：`<标签>:` 标签定义节点。

### GotoStmt（类）

```ts
export class GotoStmt extends Stmt{
    constructor(location:SourceLocation,public label:string) {
        super(location)
    }
}
```

**输入**：`label` 目标标签名。**输出**：`GotoStmt` 实例。**行为**：`goto <标签>` 跳转节点。

### DeleteStmt（类）

```ts
export class DeleteStmt extends Stmt{
    constructor(location:SourceLocation,public expr:Expr) {
        super(location)
    }
}
```

**输入**：`expr` 被删除的表达式。**输出**：`DeleteStmt` 实例。**行为**：`delete <表达式>` 节点。

### IfStmt（类）

```ts
export class IfStmt extends Stmt{
    constructor(location:SourceLocation,public cond:Expr,public then:Stmt,public otherwise:Stmt) {
        super(location)
    }
}
```

**输入**：`cond` 条件、`then` then 分支、`otherwise` else 分支（无 else 时工厂填空 `ListStmt`）。**输出**：`IfStmt` 实例。**行为**：条件分支节点。

### SwitchCaseStmt（类）

```ts
export class SwitchCaseStmt extends Stmt{
    constructor(location:SourceLocation,public cond:Expr,public stmt:Stmt) {
        super(location)
    }
}
```

**输入**：`cond` case 匹配值、`stmt` 分支语句。**输出**：`SwitchCaseStmt` 实例。**行为**：`case <表达式> => <语句>` 单个分支节点，只作为 `SwitchStmt.case_` 的元素出现。

### SwitchStmt（类）

```ts
export class SwitchStmt extends Stmt{
    constructor(location:SourceLocation,public cond:Expr,public case_:SwitchCaseStmt[],public default_:Stmt) {
        super(location)
    }
}
```

**输入**：`cond` 匹配对象、`case_` 分支列表、`default_` 默认分支（无 default 时工厂填空 `ListStmt`）。**输出**：`SwitchStmt` 实例。**行为**：switch 语句节点。

### WhileStmt（类）

```ts
export class WhileStmt extends Stmt {
    constructor(location: SourceLocation, public cond: Expr, public body: Stmt) {
        super(location)
    }
}
```

**输入**：`cond` 循环条件、`body` 循环体。**输出**：`WhileStmt` 实例。**行为**：while 循环节点；do-while 脱糖亦复用该节点。

### ForStmt（类）

```ts
export class ForStmt extends Stmt{
    constructor(location:SourceLocation,public init:VarDeclStmt,public cond:Expr,public step:Stmt,public body:Stmt) {
        super(location)
    }
}
```

**输入**：`init` 初始化（`VarDeclStmt`）、`cond` 条件、`step` 步进语句、`body` 循环体。**输出**：`ForStmt` 实例。**行为**：for 循环节点；foreach 语句经工厂脱糖后也产出该节点。

### TryStmt（类）

```ts
export class TryStmt extends Stmt{
    constructor(location:SourceLocation,public try_body:Stmt,public catch_name:string,public catch_type:Type,public catch_body:Stmt,public finally_body:Stmt) {
        super(location)
    }
}
```

**输入**：`try_body` try 体、`catch_name`/`catch_type`/`catch_body` 捕获的异常名/类型/处理体、`finally_body` finally 体。**输出**：`TryStmt` 实例。**行为**：try/catch/finally 节点；文法要求 catch 与 finally 两段都存在，工厂按键直接读取。

### LockStmt（类）

```ts
export class LockStmt extends Stmt{
    constructor(location:SourceLocation,public expr:Expr,public body:Stmt) {
        super(location)
    }
}
```

**输入**：`expr` 锁对象表达式、`body` 持锁执行体。**输出**：`LockStmt` 实例。**行为**：`lock (expr) body` 语句节点，字段为锁对象表达式与执行体。

### ListStmt（类）

```ts
export class ListStmt extends Stmt{
    constructor(location:SourceLocation,public stmts:Stmt[]) {
        super(location)
    }
}
```

**输入**：`stmts` 语句列表。**输出**：`ListStmt` 实例。**行为**：语句序列节点，用作块体、if/switch 缺省分支、do-while 脱糖结果等的容器。

---

## ast/sasm/command.ts 与 ast/sasm/operand.ts —— SASM 命令与操作数节点

### Command / Operand（基类）

`Command`/`Operand` 均实现 `SAsmASTNode`，携带 `location` 与 `type`。命令子类按助记符一一对应（Decl/Ret/Int/IntSet/IntGet/Await/Alloc/Delete/Push/Lock/Unlock 等），操作数子类见 operand.ts（字面量、一元/二元、类型转换、索引、调用等）。

### SAsmFile / Define / Zone（类）

- `SAsmFile`：构造参数 `location, filename, zones:Define[]`；`filename` 由驱动层回填，`zones` 存放文件的 `Define` 列表。
- `Define`：构造参数 `location, implement:string[], generic:Map<string,Type>, params:Map<string,Type>, command:Zone[]`；`implement` 为点分名字链，`command` 字段存放该定义的 `Zone` 列表。
- `Zone`：构造参数 `location, name:string, command:Command[]`；`command` 存放该 zone 内的命令列表。

### PushCommand / LockCommand / UnlockCommand（类）

```ts
export class PushCommand extends Command{
    constructor(location:SourceLocation,public operand:Operand) { super(location) }
}
export class LockCommand extends Command{
    constructor(location:SourceLocation,public operand:Operand) { super(location) }
}
export class UnlockCommand extends Command{}
```

**输入**：`operand` 操作数（Unlock 无操作数）。**输出**：对应命令节点。**行为**：栈推送、加锁与解锁命令；与文法层 `push/lock/unlock` 产生式对应。

### DeclCommand / AssignCommand

```ts
export class DeclCommand extends Command{
    constructor(location:SourceLocation,public name:string,public type:Type,public operand:LiteralOperand,public operation:boolean) {...}
}
export class AssignCommand extends Command{
    constructor(location:SourceLocation,public left:Operand,public right:Operand,public operation:boolean) {...}
}
```

**行为**：两者均带布尔 `operation` 操作标记；`DeclCommand` 字段为 `name/type/operand/operation`，`AssignCommand` 字段为 `left/right/operation`。

### PopOperand（类）

```ts
export class PopOperand extends CommandOperand{}
```

**行为**：`pop` 操作数空标记类；对应文法 `pop` 产生式。

### 操作数 operation 字段

`CommandOperand` 含 `public operation:boolean` 构造参数，子类传递方式如下：

- **由文法标记传入**：`UnaryOperand` 及其子类（`AddrOf/DerefOf/Minus/Not/Plus/BitNot/PostInc/PostDec/PreInc/PreDec`）、`IndexOperand`、`CallOperand`、`BinaryOperand` 的构造参数包含 `operation`；`BinaryOperand` 继承 `CommandOperand`。
- **固定 `false`**：`AllocOperand`、`TypeCastOperand`、`MemberOperand` 构造时向父类传 `false`（文法未提供 `no_operation` 入口）。
- `LiteralOperand` 子类不携带 `operation` 字段。
