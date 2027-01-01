# 基础设施 · map.ts Map 工具

- 模块路径：`compiler/src/core/infrastructure/map.ts`
- 职责：提供不修改输入映射的 `Map` 合并与值变换工具。

## merge<K,V>(a:Map<K,V>,b:Map<K,V>):Map<K,V>

**输入**：两个键值类型相同的 `Map`，`a` 为被合并的基础映射，`b` 为覆盖映射。

**输出**：新的 `Map`；包含 `a` 的全部键值，再写入 `b` 的全部键值，同名键由 `b` 的值覆盖；键顺序为 `a` 的插入顺序后接 `b` 中的新键。

**行为**：新建空映射，先遍历 `a` 写入，再遍历 `b` 写入；不修改 `a` 与 `b`。

## map<K,V>(data:Map<K,V>,func:(key:K,value:V)=>V):Map<K,V>

**输入**：`data` 为原映射；`func` 接收键与值并返回值类型与输入值类型相同的变换结果。

**输出**：新的 `Map`，键集合与键顺序与 `data` 一致，每个键的值为 `func(key, value)`。

**行为**：新建空映射并遍历 `data` 按原键写入变换后的值；不修改 `data`。
