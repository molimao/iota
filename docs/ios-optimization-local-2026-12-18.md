# iOS 稳定性、性能与本地化优化（本地验收）

日期：2026-12-18（香港时间）  
范围：仅本地代码、模拟器构建、单元测试与 Debug 样例预览；未提交、未推送、未发布到 App Store，未调用任何生产部署或配置变更。

## 本轮改动

### 1. 刷新失败保留上次状态
- 设备页（`DeviceFleetStore`）：缓存最近一次已加载的设备响应，冷启动先展示缓存并标注「上次读取」，随后自动刷新；刷新失败保留上次设备与操作记录并显示读取时间。状态未更新期间禁用单台与批量启停操作，刷新成功后再开放。退出登录、切换账号时清除缓存；已有会话但账号资料尚未加载时不会误清缓存。
- 设备页刷新请求不再被静默丢弃：加载期间再次触发的刷新会排队执行一次。
- IOTA 设备页（`IotaFleetModel`）：奖励或训练状态读取失败时保留上次数值与状态，分别标注「上次 / 更新失败」；仅部分接口成功时保留另一部分的上次结果。下拉刷新同时更新已配对设备状态。
- Miner 页：官方采样刷新失败保留上次采样；训练记录读取失败与「暂无记录」分开显示，支持重试，刷新失败时保留上次记录。
- 总览训练网络刷新请求也会排队，不丢失手动刷新。

### 2. 后台刷新
- 新增 `BackgroundRefresh`（`BGAppRefreshTask`，标识 `site.iotahome.watch.refresh`），在 `Info.plist` 声明 `BGTaskSchedulerPermittedIdentifiers` 与 `UIBackgroundModes = fetch`。
- App 进入后台时申请约 15 分钟后的后台刷新；执行时读取钥匙串会话，刷新设备缓存与本机关注读数，不触发 StoreKit 同步和网站地址拉取；完成后继续排下一次。失败或过期不会清空已有缓存。
- Debug 启动参数 `-IOTABackgroundRefreshPreview` 可直接执行一次刷新逻辑。

### 3. 减少重复请求
- `MonitorAPI.miners(on:)` 增加 actor 缓存 `RunMinersCache`：同一轮次的并发读取会合并为一个请求，成功结果缓存 20 秒，失败不缓存。
- `locate` 透传强制刷新参数；总览手动/下拉刷新、IOTA 页下拉刷新、Miner 页下拉刷新和训练轮次页重新读取会跳过缓存。
- 网站关注读数刷新避免并发重复请求：链上扫描（XDS）请求在刷新期间到达时会排队补扫，账号切换时丢弃旧结果。
- 项目详情下拉刷新同时更新币价报价与全网动态；训练轮次页支持下拉刷新节点列表与训练进度。

### 4. 中文显示一致性
- 工程开发语言与 `Info.plist` 声明为 `zh-Hans`（`CFBundleLocalizations` 仅中文），系统本地化组件与日期默认使用简体中文。
- 新增 `AppFormat`：所有界面时间、日期和紧凑数字统一使用 `zh_Hans_CN` 格式，并给根视图设置中文 locale；英文系统下不再出现英文月份或 AM/PM。已验证模拟器系统语言为英文时显示「2026年12月16日 14:10」。
- 未新增英文界面；应用继续以简体中文为唯一界面语言。

### 5. 触控与无障碍
- 复制地址、筛选芯片、查看全部、配对说明、趋势按钮、全选可用等小按钮补齐 44pt 最小触控区域。
- 复制按钮补充 VoiceOver 标签；IOTA 设备卡片合并朗读状态、收益与训练吞吐。

### 6. 自动化测试
- 新增 `IOTAWatchTests` 测试 target（接入共享 `IOTAWatch` scheme），Debug 开启 `ENABLE_TESTABILITY`。
- 共 17 个用例，覆盖：设备缓存冷启动恢复与失效、刷新失败保留与操作禁用、刷新排队、账号切换清缓存、未加载资料时保留缓存；IOTA 收益/状态失败与部分失败保留、刷新排队；轮次节点缓存合并/命中/过期/强制刷新/失败不缓存；项目关注与置顶持久化；中文日期与紧凑数字格式、应用中文声明。
- 为可测试性注入：`DeviceFleetStore(defaults:)` 与 `refresh(accountID:isSignedIn:fetch:)`、`IotaFleetDataSource`、`ProjectBoard(defaults:)`、`RunMinersCache` 可调 TTL。

## 验证
- Xcode 26.6 / iPhone 17 Pro 模拟器：Debug 与 Release 均 `BUILD SUCCEEDED`。
- `xcodebuild test`：17 个测试全部通过（0 失败）。
- Debug 样例 `-IOTADevicesSamplePreview` 启动并截图检查：设备列表、更新时间、异常横幅与启停按钮正常；系统英文环境下日期显示为中文。
- `-IOTABackgroundRefreshPreview` 路径可执行（未登录时正确跳过）。

## 未在本次验证
- 后台刷新在真机上的实际调度频率、后台时长与耗电：模拟器返回 `BGTaskSchedulerErrorDomain` 错误 1（不可用），需真机 + Xcode 调试验证。
- 离线缓存冷启动与失败保留的端到端断网场景未用真实账号逐项走查（已由单元测试覆盖逻辑）。
- 真实设备启停/恢复验证与 Apple 推送仍依赖后端与测试账号。
- 英文界面本地化未实现；如需面向英文用户，需要翻译 600+ 条文案、切换网站链接到 `/en/`，并同步 App Store 元数据。
