# 基础设施 · number.ts 数字转换

- 模块路径：`compiler/src/core/infrastructure/number.ts`
- 职责：把词法层 NUMBER token 原文归一为编译器内部数值表示（二进制串 / 31 位分段结构）。

## convert(number:string):string | string[][]（默认导出）

**输入**：NUMBER token 原文。支持十进制（`123`、`123.456`、`5.`）与带前缀整数 `0x`/`0o`/`0b`（词法层前缀字面量不含小数点，见 `lex/tokenizer` 的 number 测试）。

**输出**：

- 无小数点且二进制不足 31 位：二进制字符串（`'255'→'11111111'`，前导零归一）。
- 有小数点（含 `5.` 补零；前缀字面量统一补 `.0` 后走此路径）：`[整数分组, 小数分组]` 两元素数组，每组为二进制分段字符串数组。
- 整数二进制 ≥31 位：`[分组数组]` 单元素嵌套数组（分组自高位起、每组 31 位）。

**行为**：`to_decimal` 做进制归一（前缀字面量按 16/8/2 经 `to` 转十进制并补 `.0`）→ `decimalStringToBinary` 对十进制串逐位除 2 得二进制串 → `integerToStd` 按 31 位分段；大数加减乘使用字符串算术（`add/mul`），不经过 `Number`，无精度损失。

### 内部辅助（未导出）

- `add(a,b)`/`mul(a,b)`：十进制字符串加减乘。
- `to(str,num)`：`str` 视为 `num` 进制整数字符串（`DIGIT_CHARS` 覆盖 `0-9a-f`），按位乘权累加为十进制串。
- `to_decimal(str)`：前缀识别与归一；`x.` 结尾补 `0`。
- `decimalStringToBinary(input)`：十进制串反复除 2 取余。
- `integerToStd(input)`：二进制串不足 31 位原样返回，否则按 31 位自高位切段。
- `to_array(data)`：字符串包成单元素数组，数组原样返回。

## 本轮修复

1. 前缀剥离偏移 `slice(8)`→`slice(2)`：原实现对 `0x1A` 等前缀字面量截出空串，任何十六/八/二进制字面量恒得 0（词法层支持这些字面量，见 `lex/tokenizer/test/number.test.ts`）。
2. `to()` 重写为按位乘权累加：原实现把幂串与数字串拼接后相加（`pow('16',0)+'1A'`→`'11A'`），数学上无意义，且十六进制 `a-f` 未映射数值。
3. 以上行为由 `src/core/infrastructure/test/number.test.ts` 固定。

## 已知设计注意点（需作者决策，见审查报告）

1. 前缀字面量结果恒带 `.0` 后缀进小数分组路径，与十进制整数（纯二进制串）形状不一致。
2. 31 位分段且自高位起排的内存布局，与消费方（VM/后端）的约定未在仓库内文档化。
3. `number_start.includes(str_data)` 仅处理裸前缀输入，词法层不会产生该 token，属防御分支。