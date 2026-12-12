# Slang 标准库

本文件描述 `std/` 下标准库的公开接口与实现约定。

## 目录

| 文件 | 内容 |
| --- | --- |
| `std/index.sl` | 标准库入口（模块占位） |
| `std/struct/array.sl` | 动态数组 `array<T>` |
| `std/types/number.sl` | 有符号整数 `bigint`、有符号小数 `bignum` |
| `std/types/boolean.sl` | boolean 的 `&&`、`||`、`!=` |
| `std/types/string.sl` | 字符串 `string` |

每个文件只包含一个顶层块（`std:module{...}` 或 `app:module{...}`）。

## array<T>

```slang
array<T>: class {
    public data: T[]
    public index: number
}
```

### 构造

| 构造 | 说明 |
| --- | --- |
| `new array<T>()` | 空数组 |
| `new array<T>(data: T[])` | 由内建数组构造 |
| `new array<T>(data: array<T>)` | 拷贝构造 |

### 运算与成员

| 成员 | 说明 |
| --- | --- |
| `a = b` | 赋值（逐元素复制到 `a`，值语义） |
| `a[i]` | 下标，返回元素值 |
| `a.size()` | 元素个数 |
| `a.push(v)` | 尾部追加 |
| `a.pop()` | 删除并返回尾部元素；空数组返回 null |
| `a.filter(f)` | 过滤；`f` 可接收 `(item)` 或 `(item, index)` |
| `a.clear()` | 清空 |

`index` 是当前元素个数，等价于 `size()`。

`at` 是命名 operation `[]` 的实现名，通过 `a[i]` 调用。

```slang
var a: array<number> = new array<number>([1, 2, 3]);
a.push(4);
var b: array<number> = a.filter((x: number) => boolean { return x > 2; });
```

注意：`a[i]` 当前返回元素值，不是可写引用；写回请使用 `push` 或重新赋值整个数组。

## bigint

有符号任意精度整数。

```slang
bigint: class {
    public flag: boolean     // true 为正，false 为负
    public _data: number[]   // little-endian limb
    public _len: number      // limb 个数
}
```

### 表示

- limb 基为 `32768 = 2^15`
- `_data[0]` 是最低 limb
- 零规范化为 `_len == 0`，此时 `flag == true`
- 不保存前导零 limb

### 构造

| 构造 | 说明 |
| --- | --- |
| `new bigint()` | 0 |
| `new bigint(v: number)` | 由 number 构造，保留符号 |
| `new bigint(v: number[])` | 由 limb 数组构造（不做十进制解释） |
| `new bigint(o: bigint)` | 拷贝构造 |

### 运算

| 运算 | 说明 |
| --- | --- |
| `a + b` | 加法 |
| `a - b` | 减法 |
| `a * b` | 乘法 |
| `a / b` | 向零截断的整数除法 |
| `a % b` | 余数，符号随被除数 |
| `a < b`、`a > b`、`a == b` | 比较 |
| `a.abs()` | 绝对值 |
| `a.toNumber()` | 转为 number（溢出行为由 number 决定） |

```slang
var a: bigint = new bigint(1000);
var b: bigint = new bigint(234);
var c: bigint = a * b;      // 234000
var d: bigint = a / b;      // 4
var e: bigint = a % b;      // 64
```

## bignum

有符号定点小数，内部用 bigint 的 limb 表示。

```slang
bignum: class {
    public flag: boolean     // true 为正，false 为负
    public _data: number[]   // 整数部分，little-endian
    public _len: number      // 整数 limb 个数
    public _frac: number[]   // 小数部分，固定 3 个 limb
}
```

### 表示

- `_data` 与 `_frac` 同为 `32768` 进制
- `_frac[0]` 是 `B^-1` 位，`_frac[1]` 是 `B^-2` 位，`_frac[2]` 是 `B^-3` 位，其中 `B = 32768`
- 小数部分固定 3 个 limb，约等于 10 位十进制精度
- 零规范化为整数、小数全零，`flag == true`

### 构造

| 构造 | 说明 |
| --- | --- |
| `new bignum()` | 0 |
| `new bignum(v: number)` | 整数 |
| `new bignum(v: bigint)` | 由 bigint 构造 |
| `new bignum(o: bignum)` | 拷贝构造 |
| `new bignum(int: number[], frac: number[])` | 分别给整数与小数 limb |

### 运算

| 运算 | 说明 |
| --- | --- |
| `a + b`、`a - b` | 加减 |
| `a * b` | 乘法，结果小数截断到 3 个 limb |
| `a / b` | 除法，小数截断到 3 个 limb |
| `a < b`、`a > b`、`a == b` | 比较 |
| `a.abs()` | 绝对值 |
| `a.toNumber()` | 只保留整数部分并转为 number |

```slang
var one: bignum = new bignum(1);
var two: bignum = new bignum(2);
var half: bignum = one / two;          // _frac[0] == 16384，即 0.5
var quarter: bignum = one / new bignum(4);
var three_quarters: bignum = half + quarter;
```

乘除结果的小数部分均按 limb 截断到 3 个 limb；例如 `1 / 2` 的 `_frac[0] == 16384`，`1 / 3` 的 `_frac[0] == 10922`。

## boolean

```slang
public operation && (a: boolean, b: boolean): boolean
public operation || (a: boolean, b: boolean): boolean
public operation != (a: boolean, b: boolean): boolean
```

`&&` 与 `||` 在语言层是 UB，需要短路语义时请使用嵌套 `if`。

## string

```slang
string: class {
    public length: number
    constructor(data: number[])
    a = b          // number[]、number
    a + b          // 拼接 number[] 或单个码点
    a += b         // 追加
}
```

字符串以码点数组存储，`length` 为码点个数。

## 运行与测试

编译走工具链：cli 收集项目里的 `.sl` 源码，动态 import `venv/compiler.js` 的默认导出
`compile(sources, plugin, config)` 并把返回的字节码写成 `.sbin`：

```shell
slang compiler        # 或 slang go = compiler + run
```

编译器本身是纯库（没有命令行入口），程序化调用：

```js
import compile from './compiler/dist/cli.js'
const sbin = compile(sources, [], {optimize: 0})
```

测试：

```shell
cd compiler
npx vitest run
```
