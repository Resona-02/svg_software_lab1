# 一个不改聊天、记忆和渲染器的热点扩展

基础提交为 `258be97`。随后单独新增“阳台贝壳小憩”：房间中存在阳台贝壳时，提供一个经过校验的附近落点；角色通过现有导航走到该位置，完成后复用既有本地 rest 事件。移走贝壳，热点随快照消失；四个候选落点均不可走时不提供不可用入口。

生产差异只有 `BalconyRestHotspot.ts` 和 `RoomHotspotExtensions.ts` 的注册项，附加一个测试文件及本文。没有修改 Room3D/Navigation/RoomActions、ThreeRuntime/FallbackRoom、WhaleEngine、Personality/Memory、模型适配器或聊天界面。

这是一项内部 Provider 扩展，需随插件构建；不冒充独立可安装的 Cordis bundle。Provider 只提出热点，不拥有聊天、模型或文件权限。核心会复制房间交给 Provider，并拒绝重复 ID、墙内位置、不支持的交互类型和过多热点；坏扩展可诊断并降级为内置对象。

核验差异：

```sh
git show --stat --oneline HEAD
git diff 258be97 -- extensions/dsh-whale-haven/src
node --test extensions/dsh-whale-haven/test/balcony-hotspot.test.mjs
```

3项新增测试验证实际沿路完成、移除贝壳后撤销热点，以及错误房间/障碍位置的行为；16项扩展与服务组合检查通过。没有调用模型。
