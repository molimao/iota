# IOTA Watch for iPhone

打开 `IOTAWatch.xcodeproj`，选择 `IOTAWatch` 和一个 iPhone 模拟器，点 Run。支持 iOS 17 及以上。

- 监控总览沿用官网的深色样式和两列小卡片，默认只展示有数据的项目。最新读数在前，标为「上次」的读数在后，同一组内置顶优先。没有数据的项目折叠在「其他项目」，也可以从「项目」页进入。今日收益和最新算力优先展示，来源只提供近 24 小时、已付金额或时段平均时保留原口径。同一项目有多个地址时，从有数据的地址中选一个展示，不混算。IOTA 详情可看香港时间当天的记账记录，BNT 详情在矿池返回采样时可看算力趋势。
- 总览打开时会刷新已关注的数据，停留在总览时约每分钟更新一次。刷新失败保留旧值并标为「上次」，数据来源和读取时间在详情里。XDS 的出块和奖励来自链上扫描，点刷新或打开详情时更新，不能当实时矿池算力或累计收益。
- 项目目录覆盖网站当前支持的 26 个项目。IOTA 和其他 23 个公开项目有 App 内查询，io.net、Vast.ai 走网站已有的账户监控流程。
- IOTA 可查看训练轮次和容量，也可用公开 Miner ID 查累计收入、已付、待支付、冻结和最近收益记录。收藏只保存在当前 iPhone，无需注册。

登录后会自动读取当前网站账号已绑定的公开地址，以及已配置的 BNT、XDS 闲时挖矿公开收款地址，不会把同一钱包的矿工收益重复计算。网站清单只在登录会话内显示，退出后移除，不改网站收藏。iPhone 上单独添加的本机收藏仍保留。io.net 和 Vast.ai 需要通过网站连接账户，App 不导入它们的凭据。

## 界面与交互

- 首次打开显示使用引导，说明「登录同步设备与关注」和「公开查询无需登录」两条路径，可直接进入登录、查询或项目目录。已登录恢复的账号不会再次看到引导。
- 底部四个页签各有一件事：总览回答「现在有没有要处理的、收益如何」；设备围绕「发现异常 → 处理 → 验证恢复」；项目用于浏览、查询和关注地址；账号放登录、订阅、通知和删除账号。
- 总览把异常或设备正常状态放在最上方；项目按纵向列表展示主指标，不再把全网动态和项目目录堆在同一个首屏。手机全站保存统一叫「关注」，置顶只表示排序。
- 设备卡片直接显示单台启动、停止、重启（离线或忙碌时禁用），并显示最近一次操作的恢复状态与异常原因。设备详情按状态结论、远程操作、恢复验证、技术明细排序；技术明细默认折叠。
- 项目详情把查询表单或已关注结果放在最前，全网动态默认折叠。Pearl 用分段选择「全部矿池 / 单矿池」，只保留一个查询按钮。
- 新增、编辑名称改用系统 sheet；错误提供可点的重试按钮，加载使用骨架卡片，空状态说明下一步。页面使用原生大标题并支持 Dynamic Type。
- 设备页缓存最近一次设备状态（退出登录即清除）：冷启动或刷新失败时显示上次读取并标注时间，刷新成功前禁用启停操作。IOTA 设备页与 Miner 训练记录在刷新失败时保留上次数据并标注，训练记录读取失败不再显示为「无记录」。
- 进入后台后会向系统申请后台刷新（约 15 分钟后，实际时机由系统决定），更新设备缓存与本机关注读数，缩短下次打开看到旧状态的时间。可在真机通过 Xcode 调试后台任务验证。
- 界面统一为简体中文：应用声明 `zh-Hans` 本地化，日期和紧凑数字固定使用中文格式，系统语言为英文时也不会混排英文日期。
- 训练轮次的节点列表按轮次做 20 秒短时缓存并合并并发请求；手动刷新会跳过缓存。总览、IOTA 页和 Miner 详情同时读取同一轮次时只发一次请求。

## 运行测试

`xcodebuild test -project IOTAWatch.xcodeproj -scheme IOTAWatch -destination 'platform=iOS Simulator,name=iPhone 17 Pro'`

测试覆盖设备缓存恢复与失效、刷新排队、IOTA 收益/状态失败保留、轮次节点缓存合并与过期、项目关注持久化，以及中文日期格式。

调试预览参数：`-IOTAOnboardingPreview` 直接打开首次引导；`-IOTADevicesSamplePreview` 在 Debug 版载入隔离样例设备，用于检查登录后的设备卡片、异常提示和恢复状态，不会请求或修改账号数据。

- **设备运维（新增）**：登录后可在「设备」页实时查看已绑定设备的 Agent 心跳、运行阶段（严格区分进程运行、排队中、实际训练、训练受阻与离线）、异常原因与遥测数据。单台 Mac 的 IOTA 启动、停止和重启免费；多台批量运维与远程更新 Agent 属于 Pro 权益，服务端通过 PostgreSQL RPC 强制校验订阅与幂等性，并逐台跟踪恢复验证状态。当存在异常设备时，总览顶部会自动展示告警横幅，点开系统中断推送也会直接跳转到需处理的设备列表。真机安装需要开发团队签名。新接口需另行上线后才能在正式环境使用。

本地联调时，在仓库根目录运行 `npm run dev -- --host localhost --port 4188`，再向 Debug 版传入 `-IOTAMobileAPIBaseURL http://localhost:4188`。打开 BNT，输入公开收益地址，查询后加入快捷看板，退出并重开 App，确认收藏与最近数值仍在。

## 登录和 Pro

- 账号页支持网站已有的 Google 登录。Apple 登录仅在对应环境启用后显示。Google 回跳使用 PKCE。现有用户用原来的网站账号登录，避免因 Apple 隐藏邮箱而创建另一个账号。登录会话存 iOS 钥匙串。
- 同一账号已有网站 Pro 时不会弹出另一次购买。App 内购买使用 Apple 月付或年付，报价由 Apple 返回。Apple 订阅通过购买时的账号标识绑定 IOTA Watch。服务器直接向 Apple 查询订阅状态，核对账号后才更新 Pro。恢复购买只恢复同一账号的订阅。
- Xcode 的 `IOTAWatch` 调试方案引用 `IOTAWatchPro.storekit`，其中价格仅用于本地测试。本地 Xcode 签出的订单不会开通网站 Pro。端到端需要 App Store Sandbox 和隔离的 Supabase 测试项目。

端到端联调还需以下配置，本文不包含生产变更。

1. 在 Supabase 的回跳白名单加入 `iotawatch://auth/callback`，确保该项目使用网站同一 Google 身份。香港自托管候选使用 `scripts/iota-migration/mobile-auth.compose.yaml` 作为叠加配置，保留原网站回跳并加上手机回跳。部署测试环境时，`IOTA_MOBILE_AUTH_PUBLIC_ORIGIN` 应指向该环境手机可访问的 HTTPS Auth 域名。Apple 登录默认关闭，签名和账号服务配置完成后，才将该环境的 `IOTA_APPLE_LOGIN_ENABLED` 设为 `true`。
2. 在隔离数据库依次应用 `20261206130000_apple_pro.sql` 和 `20261206140000_mobile_addresses.sql`。设置 `IOTA_APP_STORE_ENVIRONMENT=Sandbox` 与 `IOTA_APP_STORE_SANDBOX_DATABASE=true`，以及服务器的 `IOTA_APP_STORE_ISSUER_ID`、`IOTA_APP_STORE_KEY_ID`、`IOTA_APP_STORE_PRIVATE_KEY`、`IOTA_APP_STORE_NOTIFICATION_KEY`。最后一项使用 64 位随机十六进制值，不进源码或客户端。生产只使用 `Production`，不打开 Sandbox 数据库开关。
3. App Store Connect 同一订阅组创建 `site.iotahome.watch.pro.monthly` 和 `site.iotahome.watch.pro.yearly`。将 V2 通知指向对应环境的 `/api/mobile/v1/apple/notify/<通知密钥>`。该路径的通知只提供交易编号，服务器重新向 Apple 核对续费、过期和退款。
4. 真正提交前，分别用沙箱验证登录、月付购买、恢复、退款、网站已有 Pro 和跨账号不授予权益，并核对账号删除入口与 App Store 隐私申报。不要用测试订单或编译结果代替这些验收。

商店隐私申报可对照 `IOTAWatch/PrivacyInfo.xcprivacy`。Google 登录服务处理账户名称和邮箱，账号 ID 用于登录和同步，通知令牌在开启推送时登记，购买记录用于确认订阅权益。这些数据用于 App 功能并与账号关联，不用于追踪。App 不读取 Apple 付款卡号。提交时仍须在 App Store Connect 核对并填写隐私标签，打包清单不会代填。

## 独立联调环境

使用 Node 24 和 Docker，从仓库根目录运行 `node scripts/iota-migration/mobile-qa.mjs`。脚本使用独立 Docker 网络、临时数据库和测试账号，结束后只清理本次创建的资源。它验证真实登录服务签发的会话、账号间收藏隔离，以及服务端的订阅写入、恢复和退款。Google 本人授权和 Apple 回执在自动检查中是模拟的，不算沙箱验收。

脚本默认使用 `postgres:16-alpine`、`supabase/gotrue:v2.196.0` 和 `postgrest/postgrest:v14.18`。若只在离线 Mac 验证应用接口至数据库，可用 `IOTA_QA_SQL_BRIDGE=1 node scripts/iota-migration/mobile-qa.mjs`，这个模式不会验 PostgREST，也不能对外用于联调。已有正式发布的 PostgREST 本机程序也可经 `IOTA_QA_POSTGREST_BIN` 指定。

真实 Google 和 Apple 沙箱联调需要已分配的**独立 HTTPS 测试地址**和测试应用配置。不要复用官网地址、数据库或 Google 生产客户端。

1. 在独立 Google OAuth 客户端登记 `<测试地址>/auth/v1/callback`，加入测试账号。在本机受保护的环境中设置 `IOTA_QA_HTTPS_ORIGIN`、`IOTA_QA_GOOGLE_CLIENT_ID`、`IOTA_QA_GOOGLE_SECRET`。联调原生 Apple 登录时，同时设置测试用的 `IOTA_QA_APPLE_LOGIN_SECRET`。不要把密钥写进源码、截图或聊天。
2. 运行 `node scripts/iota-migration/mobile-qa.mjs --serve`。它只在本机默认 4188 端口开启手机测试网关。独立 HTTPS 代理只转发到该端口，不转发数据库或内部接口。进程退出后测试数据库会清理，完整一轮购买至退款期间保持运行。
3. 用 Xcode 启动 Debug 版，传入 `-IOTAMobileAPIBaseURL <测试地址>`。用 Google 测试账号登录后，在脚本输出的临时数据库内，给该账号加一个公开地址样例。再打开账号页下拉，检查同步数量、退出后消失、另一个测试账号读不到。不要导入真实用户或生产收藏。
4. Apple 测试配置存入 `IOTA_QA_APP_STORE_ISSUER_ID`、`IOTA_QA_APP_STORE_KEY_ID`、`IOTA_QA_APP_STORE_PRIVATE_KEY`、`IOTA_QA_APP_STORE_NOTIFICATION_KEY`。服务端仅请求 Apple Sandbox。用开发签名的真机版，禁用 Xcode 本地 StoreKit 商品配置，再用 Apple 沙箱测试账号购买。只设置 Apple 的 **Sandbox Server URL**，验证同账号能恢复、另一账号不能恢复、退款后 Apple Pro 撤销、网站 Pro 保留。

### 本机 Google 回跳和退款验证

在 Mac 的 iPhone 模拟器中，测试地址固定为 `http://127.0.0.1:4188`。Google 测试客户端选 **Web application**，回跳填 `http://127.0.0.1:4188/auth/v1/callback`。本机测试用 `node scripts/iota-migration/mobile-qa.mjs --simulator`，其余配置与上面的独立联调环境相同。这个地址只供本机模拟器使用，真机仍需独立可达的 HTTPS 地址。

没接真实 Google 凭据时，用 `IOTA_QA_SQL_BRIDGE=1 node scripts/iota-migration/mobile-qa.mjs --simulator-fixture` 跑本机系统浏览器回跳。该模式在独立登录服务上签发一次性授权码，但 Google 身份由本机样例代替。它只在本机监听，不对外联调。

开启测试地址且 Apple 沙箱已配置时，Debug 账号页有「申请沙箱退款」。它只处理当前 IOTA Watch 账号自己的 **Sandbox** 订单，不处理正式订单。发出申请不等于退款已生效，验收时要等 Apple 确认，再核对服务端 Pro 撤销。

## iPhone 中断提醒

登录 Pro 账号后，可直接在 iPhone App 的「账号 → 中断提醒」开启系统通知。关掉这台 iPhone 的通知不影响网站邮件。通知沿用网站已有的中断判断、有效订阅和退订设置。点开推送后，已登录用户进入设备页查看异常设备，未登录用户进入总览，锁屏通知不展示账号和地址。

本地数据库需加入 `20261206160000_ios_push_devices.sql`。真机测试需要 Apple 开发端为 `site.iotahome.watch` 开启 Push Notifications，并给跑异常提醒任务的 Node 服务配置 `IOTA_APNS_ENVIRONMENT=sandbox`、`IOTA_APNS_TEAM_ID`、`IOTA_APNS_KEY_ID` 和 `IOTA_APNS_PRIVATE_KEY`。生产使用 `production` 与正式签名。没有配置时，原有邮件照常。单次推送失败写入服务日志，不阻断邮件。

模拟器可从 `-IOTAPushPreview` 打开测试授权，再用 `xcrun simctl push` 注入带 `kind: iota_interruption` 的测试通知。它验证系统显示与点开路径，不等于 Apple 沙箱已送达。

### 公开数据看板验收

启动隔离环境的 `--simulator-fixture` 时设 `IOTA_QA_BOARD_DATA=1` 和 `IOTA_QA_BOARD_IOTA=<公开训练榜单 Miner ID>`，会给隔离账号准备两条样例收藏。IOTA 收益由 App 直接读取官方公开 API，矿池读数走本机测试网关。这个流程不复制官网账号或收藏。矿池明确隐藏数据时，App 显示「矿池数据未公开」，不把占位零值或上次读数显示为当前收益。

### 账号删除验收

从「账号 → 删除账号」进入。返回不会变更账号。请求要用当前账号重新验证，服务端不接受客户端提供的账号 ID。匹配后会关闭该账号的 IOTA Watch 网站付款入口及续费。若绑定了 Apple 登录，也会撤销 Apple 授权，再删除网站和 App 共用的登录账号及其关联数据。Apple 商店订阅由用户在 Apple 的订阅设置中取消，删除账号不会自动取消或退款。

发布候选需包含 `20261206170000_legacy_device_account_deletion.sql`，使旧设备档案随账号删除。Apple 登录环境的服务端需要同一个 `IOTA_APPLE_LOGIN_SECRET` 来换取并撤销登录授权。该密钥不进入 App。删除流程的真实 Google 验证、Apple 授权撤回及网站续费处理仍须用隔离测试账号和支付沙箱验收。

本机可用 `IOTA_QA_DELETE_FIXTURE=1 node scripts/iota-migration/mobile-qa.mjs --simulator-fixture` 重放界面流程。它只建立并删除专用的本地测试身份，不会访问生产账号。
