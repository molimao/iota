# IOTA Watch iOS 1.0.0（Build 27）上传记录

时间：2026-12-16（香港时间）  
操作：Release 归档 → App Store Connect 导出 → 上传。

## 结果

- 归档：`/tmp/IOTAWatch-1.0.0.xcarchive`（ARCHIVE SUCCEEDED）
- App Store 导出：`/tmp/IOTAWatch-1.0.0-export/IOTAWatch.ipa`
- Bundle ID：`site.iotahome.watch`
- 版本：`1.0.0`（Build `27`）
- 签名：Apple Distribution: fitz wang (ZT3DNWU8TL)，Team `ZT3DNWU8TL`
- 上传：`Uploaded package is processing` / `Upload succeeded`
- 提示：当前使用 iOS 26.5 SDK；Apple 提示 2027 年 4 月起需要 iOS 27 SDK，本次不影响当前上传。

## 尚未完成

- App Store Connect 网页或 App Store Connect API 中没有本机可用凭据，未执行：
  - 填写 1.0.0 版本信息（文案在 `docs/app-store-1.0.0.md`）；
  - 上传产品截图与 App 隐私标签；
  - 选择 Build 27 并点击“提交审核”；
  - 审核通过后的手动/自动发布。
- 需要在 App Store Connect 中完成上述步骤，或提供 App Store Connect API Key 后继续。
