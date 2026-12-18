import SwiftUI

/// First-run guide: explains the two ways to use IOTA Watch and routes to the right place.
struct OnboardingView: View {
    let onLogin: () -> Void
    let onLookup: () -> Void
    let onBrowse: () -> Void
    let onDismiss: () -> Void

    var body: some View {
        ZStack {
            AmbientBackdrop()
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    HStack {
                        BrandLogoView(size: 38)
                        Text("IOTA Watch")
                            .font(.headline.weight(.semibold))
                            .foregroundStyle(Theme.ink)
                        Spacer()
                        Button("跳过", action: onDismiss)
                            .font(.subheadline.weight(.medium))
                            .foregroundStyle(Theme.subdued)
                            .frame(minHeight: 44)
                            .accessibilityIdentifier("onboarding-skip")
                    }

                    VStack(alignment: .leading, spacing: 10) {
                        Text("先处理异常，\n再看收益")
                            .font(.largeTitle.weight(.bold))
                            .foregroundStyle(Theme.ink)
                            .fixedSize(horizontal: false, vertical: true)
                            .accessibilityAddTraits(.isHeader)
                            .accessibilityIdentifier("onboarding-title")
                        Text("发现异常，确认恢复，快速查收益。")
                            .font(.body)
                            .foregroundStyle(Theme.subdued)
                            .fixedSize(horizontal: false, vertical: true)
                    }

                    VStack(alignment: .leading, spacing: 12) {
                        valueRow(icon: "exclamationmark.triangle.fill", tint: Theme.warning, title: "设备异常与远程恢复")
                        Divider().overlay(Theme.line)
                        valueRow(icon: "icloud.fill", tint: Theme.accent, title: "同步网站设备与关注")
                        Divider().overlay(Theme.line)
                        valueRow(icon: "magnifyingglass", tint: Theme.compute, title: "公开查询无需登录")
                    }
                    .heroCard()

                    VStack(spacing: 12) {
                        Button {
                            onLogin()
                        } label: {
                            Label("登录并同步设备与关注", systemImage: "person.crop.circle.fill")
                        }
                        .buttonStyle(MinimalPrimaryButtonStyle())
                        .accessibilityIdentifier("onboarding-login")

                        Button {
                            onLookup()
                        } label: {
                            Label("先查一个公开地址", systemImage: "magnifyingglass")
                        }
                        .buttonStyle(MinimalSecondaryButtonStyle())
                        .accessibilityIdentifier("onboarding-lookup")

                        Button("先浏览 26 个支持项目", action: onBrowse)
                            .font(.subheadline.weight(.medium))
                            .foregroundStyle(Theme.subdued)
                            .frame(minHeight: 44)
                    }

                    Text("免费每项目 3 台，单台启停免费。")
                        .font(.footnote)
                        .foregroundStyle(Theme.subdued)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.horizontal, 22)
                .padding(.vertical, 10)
            }
            .scrollIndicators(.hidden)
        }
        .preferredColorScheme(.dark)
    }

    private func valueRow(icon: String, tint: Color, title: String) -> some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(tint)
                .frame(width: 34, height: 34)
                .background(tint.opacity(0.12), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            Text(title)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Theme.ink)
        }
    }
}
