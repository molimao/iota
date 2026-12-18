import SwiftUI
import UIKit

/// The app ships a Simplified Chinese interface. Format dates and compact numbers with the
/// matching locale so devices set to another system language still show consistent Chinese output.
enum AppFormat {
    static let locale = Locale(identifier: "zh_Hans_CN")

    static func time(_ date: Date) -> String {
        date.formatted(Date.FormatStyle(date: .omitted, time: .shortened, locale: locale))
    }

    static func date(_ date: Date) -> String {
        date.formatted(Date.FormatStyle(date: .abbreviated, time: .omitted, locale: locale))
    }

    static func dateTime(_ date: Date) -> String {
        date.formatted(Date.FormatStyle(date: .abbreviated, time: .shortened, locale: locale))
    }

    static func monthDayTime(_ date: Date) -> String {
        date.formatted(Date.FormatStyle(locale: locale).month(.twoDigits).day(.twoDigits).hour().minute())
    }

    static func compact(_ value: Double, fraction: ClosedRange<Int> = 0...2) -> String {
        value.formatted(.number.notation(.compactName).precision(.fractionLength(fraction)).locale(locale))
    }
}

/// Palette mirrors the website's watch theme: neutral dark surfaces, white primary controls,
/// green only for active training/compute, blue for waiting.
enum Theme {
    static let background = Color(red: 0.071, green: 0.071, blue: 0.071)      // ~#121212 (--watch-bg)
    static let panel = Color(red: 0.090, green: 0.090, blue: 0.090)          // ~#171717 (fleet card)
    static let elevated = Color(red: 0.137, green: 0.137, blue: 0.137)       // ~#232323 (surface alt)
    static let ink = Color(red: 0.961, green: 0.961, blue: 0.961)            // ~#f5f5f5 (--watch-text)
    static let accent = Color(red: 0.949, green: 0.949, blue: 0.949)         // ~#f2f2f2 (--watch-accent)
    static let highlight = Color(red: 0.122, green: 0.122, blue: 0.122)      // selected surface
    static let warningSurface = Color(red: 0.137, green: 0.112, blue: 0.082)
    static let mint = Color(red: 0.522, green: 0.804, blue: 0.659)           // #85cda8 active training/compute
    static let success = Color(red: 0.522, green: 0.804, blue: 0.659)
    static let compute = Color(red: 0.573, green: 0.706, blue: 0.867)        // #92b4dd waiting
    static let warning = Color(red: 0.914, green: 0.698, blue: 0.420)
    static let danger = Color(red: 0.914, green: 0.443, blue: 0.451)
    static let subdued = Color(red: 0.651, green: 0.651, blue: 0.651)        // ~#a6a6a6
    static let line = Color(white: 0.20)                                     // ~#333 border
    static let lineStrong = Color(white: 0.27)
}

enum CardSurface {
    case standard
    case elevated
    case accent
    case warning

    var fill: Color {
        switch self {
        case .standard: Theme.panel
        case .elevated: Theme.elevated
        case .accent: Theme.highlight
        case .warning: Theme.warningSurface
        }
    }

    var stroke: Color {
        switch self {
        case .standard: Theme.line
        case .elevated: Theme.lineStrong
        case .accent: Theme.accent.opacity(0.22)
        case .warning: Theme.warning.opacity(0.30)
        }
    }
}

struct AmbientBackdrop: View {
    var tint: Color = Theme.accent

    var body: some View {
        ZStack(alignment: .top) {
            Theme.background
            RadialGradient(
                colors: [tint.opacity(0.055), tint.opacity(0.015), .clear],
                center: .topTrailing,
                startRadius: 10,
                endRadius: 420
            )
            .frame(height: 300)
            .allowsHitTesting(false)
        }
        .ignoresSafeArea()
    }
}

/// Primary action — one per screen/section. Accent filled so it reads as the recommended next step.
struct MinimalPrimaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Theme.background)
            .frame(maxWidth: .infinity, minHeight: 46)
            .padding(.horizontal, 16)
            .background(Theme.accent, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            .opacity(configuration.isPressed ? 0.86 : (isEnabled ? 1 : 0.45))
            .scaleEffect(configuration.isPressed ? 0.988 : 1)
            .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
    }
}

struct MinimalSecondaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Theme.ink)
            .frame(maxWidth: .infinity, minHeight: 46)
            .padding(.horizontal, 16)
            .background(Theme.elevated, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .strokeBorder(Theme.lineStrong, lineWidth: 0.75)
            }
            .opacity(configuration.isPressed ? 0.8 : (isEnabled ? 1 : 0.45))
            .scaleEffect(configuration.isPressed ? 0.988 : 1)
            .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
    }
}

/// Destructive action such as stopping IOTA. Distinct from ordinary secondary controls.
struct MinimalDestructiveButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Theme.danger)
            .frame(maxWidth: .infinity, minHeight: 46)
            .padding(.horizontal, 16)
            .background(Theme.danger.opacity(0.10), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .strokeBorder(Theme.danger.opacity(0.38), lineWidth: 0.75)
            }
            .opacity(configuration.isPressed ? 0.78 : (isEnabled ? 1 : 0.45))
            .scaleEffect(configuration.isPressed ? 0.988 : 1)
            .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
    }
}

/// Inline actions (device controls, secondary lookups) — same language as secondary, slightly shorter.
struct MinimalCompactButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled
    var prominent = false
    var destructive = false

    func makeBody(configuration: Configuration) -> some View {
        let radius: CGFloat = 10
        let foreground = destructive ? Theme.danger : (prominent ? Theme.background : Theme.ink)
        let fill = destructive ? Theme.danger.opacity(0.12) : (prominent ? Theme.accent : Theme.elevated)
        let border = destructive ? Theme.danger.opacity(0.42) : Theme.lineStrong
        return configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(foreground)
            .frame(maxWidth: .infinity, minHeight: 44)
            .padding(.horizontal, 10)
            .background(fill, in: RoundedRectangle(cornerRadius: radius, style: .continuous))
            .overlay {
                if !prominent || destructive {
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .strokeBorder(border, lineWidth: 0.75)
                }
            }
            .opacity(configuration.isPressed ? 0.86 : (isEnabled ? 1 : 0.45))
            .scaleEffect(configuration.isPressed ? 0.988 : 1)
            .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
    }
}

struct StatusPill: View {
    let text: String
    let tint: Color
    var showDot: Bool = true

    var body: some View {
        HStack(spacing: 5) {
            if showDot {
                Circle()
                    .fill(tint)
                    .frame(width: 5.5, height: 5.5)
            }
            Text(text)
                .font(.caption.weight(.semibold))
                .foregroundStyle(tint)
        }
        .padding(.horizontal, 7)
        .padding(.vertical, 3)
        .background(tint.opacity(0.14), in: RoundedRectangle(cornerRadius: 6, style: .continuous))
    }
}

struct SectionHeading: View {
    let title: String
    var detail: String? = nil

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Theme.ink)
                .accessibilityAddTraits(.isHeader)
            Spacer()
            if let detail {
                Text(detail)
                    .font(.caption.weight(.medium))
                    .foregroundStyle(Theme.subdued)
                    .monospacedDigit()
            }
        }
        .padding(.horizontal, 2)
    }
}

struct DashboardGrid<Content: View>: View {
    @Environment(\.dynamicTypeSize) private var typeSize
    @ViewBuilder var content: () -> Content

    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10, alignment: .top),
                                 count: typeSize.isAccessibilitySize ? 1 : 2), spacing: 10, content: content)
    }
}

struct DashboardStat: View {
    let title: String
    let value: String
    var detail: String? = nil
    var accent = false

    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title).font(.caption.weight(.medium)).foregroundStyle(Theme.subdued)
            Text(value).font(.title3.weight(.semibold)).monospacedDigit()
                .foregroundStyle(accent ? Theme.accent : Theme.ink)
                .lineLimit(1).minimumScaleFactor(0.55)
                .contentTransition(.numericText())
            if let detail { Text(detail).font(.caption2).foregroundStyle(Theme.subdued) }
        }
        .frame(minHeight: 46, alignment: .topLeading)
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Theme.elevated, in: RoundedRectangle(cornerRadius: 10))
        .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Theme.line, lineWidth: 0.5) }
        .accessibilityElement(children: .combine)
    }
}

struct DashboardDisclosure<Content: View>: View {
    let title: String
    var detail: String? = nil
    @ViewBuilder var content: () -> Content
    @State private var expanded: Bool

    init(_ title: String, detail: String? = nil, initiallyOpen: Bool = false,
         @ViewBuilder content: @escaping () -> Content) {
        self.title = title
        self.detail = detail
        self.content = content
        _expanded = State(initialValue: initiallyOpen)
    }

    var body: some View {
        DisclosureGroup(isExpanded: $expanded) {
            VStack(alignment: .leading, spacing: 10, content: content)
                .padding(.top, 10)
        } label: {
            HStack(spacing: 8) {
                Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink)
                if let detail { Text(detail).font(.caption).foregroundStyle(Theme.subdued) }
            }
            .frame(minHeight: 44, alignment: .leading)
            .contentShape(Rectangle())
        }
        .tint(Theme.accent)
    }
}

struct AddressInputField: View {
    let placeholder: String
    @Binding var text: String
    var accessibilityID: String
    var focus: FocusState<Bool>.Binding? = nil
    @State private var pasteTick = 0

    var body: some View {
        HStack(spacing: 4) {
            textField
                .lineLimit(1...4)
                .font(.callout.monospaced())
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .padding(13)
                .background(Theme.background, in: RoundedRectangle(cornerRadius: 10))
                .overlay {
                    RoundedRectangle(cornerRadius: 10)
                        .strokeBorder(focus?.wrappedValue == true ? Theme.accent.opacity(0.65) : Theme.lineStrong, lineWidth: 1)
                }
                .accessibilityIdentifier(accessibilityID)

            Button {
                if let pasted = UIPasteboard.general.string {
                    text = pasted.trimmingCharacters(in: .whitespacesAndNewlines)
                    pasteTick += 1
                }
            } label: {
                Label("粘贴", systemImage: "doc.on.clipboard")
                    .labelStyle(.iconOnly)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .foregroundStyle(Theme.ink)
            .sensoryFeedback(.selection, trigger: pasteTick)

            if !text.isEmpty {
                Button {
                    text = ""
                } label: {
                    Label("清空", systemImage: "xmark.circle")
                        .labelStyle(.iconOnly)
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .foregroundStyle(Theme.subdued)
            }
        }
    }

    @ViewBuilder
    private var textField: some View {
        if let focus {
            TextField(placeholder, text: $text, axis: .vertical).focused(focus)
        } else {
            TextField(placeholder, text: $text, axis: .vertical)
        }
    }
}

struct CopyableAddressRow: View {
    let label: String
    let value: String
    @State private var copied = false
    @State private var copyTick = 0

    var body: some View {
        HStack(alignment: .center, spacing: 10) {
            VStack(alignment: .leading, spacing: 3) {
                Text(label).font(.caption).foregroundStyle(Theme.subdued)
                Text(value)
                    .font(.caption.monospaced())
                    .foregroundStyle(Theme.ink)
                    .lineLimit(1)
                    .truncationMode(.middle)
                    .textSelection(.enabled)
            }
            Spacer(minLength: 8)
            Button {
                UIPasteboard.general.string = value
                copyTick += 1
                withAnimation(.easeInOut(duration: 0.18)) { copied = true }
                Task {
                    try? await Task.sleep(for: .seconds(1.8))
                    withAnimation(.easeInOut(duration: 0.2)) { copied = false }
                }
            } label: {
                Label(copied ? "已复制" : "复制", systemImage: copied ? "checkmark" : "doc.on.doc")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(copied ? Theme.accent : Theme.ink)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(copied ? Theme.accent.opacity(0.14) : Theme.elevated, in: Capsule())
                    .frame(minWidth: 44, minHeight: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(copied ? "已复制 \(label)" : "复制 \(label)")
            .sensoryFeedback(.success, trigger: copyTick)
        }
    }
}

struct SettingsLinkRow<Leading: View>: View {
    let title: String
    var subtitle: String? = nil
    var trailingIcon: String = "arrow.up.right"
    @ViewBuilder let leading: () -> Leading

    var body: some View {
        HStack(spacing: 12) {
            leading()
                .frame(width: 28, height: 28)
                .background(Theme.elevated, in: RoundedRectangle(cornerRadius: 8))
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.subheadline.weight(.medium)).foregroundStyle(Theme.ink)
                if let subtitle {
                    Text(subtitle).font(.caption).foregroundStyle(Theme.subdued)
                }
            }
            Spacer()
            Image(systemName: trailingIcon)
                .font(.caption.weight(.semibold))
                .foregroundStyle(Theme.subdued)
        }
        .padding(.vertical, 6)
        .contentShape(Rectangle())
    }
}

struct BrandLogoView: View {
    var size: CGFloat = 34

    var body: some View {
        let radius = size * 0.28
        Group {
            if let image = UIImage(named: "BrandLogo") {
                Image(uiImage: image)
                    .resizable()
                    .interpolation(.high)
                    .aspectRatio(contentMode: .fill)
            } else {
                Image(systemName: "waveform.path")
                    .font(.system(size: size * 0.48, weight: .semibold))
                    .foregroundStyle(Theme.accent)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Theme.highlight)
            }
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: radius, style: .continuous)
                .strokeBorder(Theme.accent.opacity(0.28), lineWidth: 1)
        }
        .accessibilityHidden(true)
    }
}

struct ProjectLogoView: View {
    let projectID: String
    let symbol: String
    var size: CGFloat = 34

    init(project: MonitorProject, size: CGFloat = 34) {
        self.projectID = project.id
        self.symbol = project.symbol
        self.size = size
    }

    init(projectID: String, symbol: String, size: CGFloat = 34) {
        self.projectID = projectID
        self.symbol = symbol
        self.size = size
    }

    private var needsLightBacking: Bool {
        ["iota", "ionet", "quantus", "erg", "etc", "golem", "tsc", "flyai"].contains(projectID)
    }

    var body: some View {
        let radius = size * 0.28
        Group {
            if let image = UIImage(named: "logo-\(projectID)") {
                ZStack {
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .fill(needsLightBacking ? Color(white: 0.94) : Theme.elevated)
                    Image(uiImage: image)
                        .resizable()
                        .interpolation(.high)
                        .aspectRatio(contentMode: .fit)
                        .padding(size * (needsLightBacking ? 0.17 : 0.12))
                }
            } else {
                Text(String(symbol.prefix(4)))
                    .font(.system(size: max(9, size * 0.28), weight: .semibold, design: .rounded))
                    .foregroundStyle(Theme.ink)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Theme.elevated)
            }
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: radius, style: .continuous)
                .strokeBorder(Theme.line, lineWidth: 0.5)
        }
        .accessibilityHidden(true)
    }
}

struct SettingsGroup<Content: View>: View {
    @ViewBuilder let content: () -> Content

    init(@ViewBuilder content: @escaping () -> Content) {
        self.content = content
    }

    var body: some View {
        VStack(spacing: 0) {
            content()
        }
        .background(Theme.panel, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .strokeBorder(Theme.line, lineWidth: 0.5)
                .allowsHitTesting(false)
        }
    }
}

struct SettingsDivider: View {
    var body: some View {
        Divider()
            .overlay(Theme.line)
            .padding(.leading, 56)
    }
}

/// Conventional iOS settings row: icon, title, optional short detail, trailing indicator.
struct SettingsRowLabel: View {
    let icon: String
    var tint: Color = Theme.accent
    let title: String
    var detail: String? = nil
    var destructive = false
    var showsChevron = false
    var opensExternal = false
    var trailingText: String? = nil

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(destructive ? Theme.danger : tint)
                .frame(width: 28, height: 28)
                .background((destructive ? Theme.danger : tint).opacity(0.12), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.subheadline.weight(.medium))
                    .foregroundStyle(destructive ? Theme.danger : Theme.ink)
                if let detail, !detail.isEmpty {
                    Text(detail)
                        .font(.caption)
                        .foregroundStyle(Theme.subdued)
                        .lineLimit(2)
                }
            }
            Spacer(minLength: 8)
            if let trailingText {
                Text(trailingText)
                    .font(.caption)
                    .foregroundStyle(Theme.subdued)
                    .monospacedDigit()
            }
            if showsChevron {
                Image(systemName: opensExternal ? "arrow.up.right" : "chevron.right")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Theme.subdued)
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 11)
        .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
        .contentShape(Rectangle())
    }
}

struct LoadingCard: View {
    let text: String

    var body: some View {
        HStack(spacing: 10) {
            ProgressView().controlSize(.small).tint(Theme.accent)
            Text(text)
                .font(.subheadline)
                .foregroundStyle(Theme.subdued)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .card()
        .accessibilityElement(children: .combine)
    }
}

struct SkeletonCard: View {
    var lines = 2
    @State private var dim = false

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(0..<lines, id: \.self) { index in
                RoundedRectangle(cornerRadius: 6, style: .continuous)
                    .fill(Theme.elevated)
                    .frame(height: index == 0 ? 18 : 13)
                    .frame(maxWidth: index == 0 ? 170 : 240, alignment: .leading)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .card()
        .opacity(dim ? 0.45 : 0.9)
        .animation(.easeInOut(duration: 0.9).repeatForever(autoreverses: true), value: dim)
        .onAppear { dim = true }
        .accessibilityLabel("正在读取")
    }
}

struct EmptyStateCard: View {
    let title: String
    var message: String = ""
    var icon: String = "sparkles"
    var primaryTitle: String? = nil
    var primaryAction: (() -> Void)? = nil
    var secondaryTitle: String? = nil
    var secondaryAction: (() -> Void)? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Image(systemName: icon)
                .font(.title3.weight(.semibold))
                .foregroundStyle(Theme.accent)
                .frame(width: 40, height: 40)
                .background(Theme.accent.opacity(0.12), in: RoundedRectangle(cornerRadius: 11, style: .continuous))
            Text(title)
                .font(.headline)
                .foregroundStyle(Theme.ink)
                .accessibilityAddTraits(.isHeader)
            if !message.isEmpty {
                Text(message)
                    .font(.footnote)
                    .foregroundStyle(Theme.subdued)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let primaryTitle, let primaryAction {
                Button(primaryTitle, action: primaryAction)
                    .buttonStyle(MinimalPrimaryButtonStyle())
            }
            if let secondaryTitle, let secondaryAction {
                Button(secondaryTitle, action: secondaryAction)
                    .buttonStyle(MinimalSecondaryButtonStyle())
            }
        }
        .card(.elevated)
    }
}

struct InlineErrorCard: View {
    let message: String
    var retryTitle = "重试"
    var retry: (() -> Void)? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Label(message, systemImage: "exclamationmark.triangle.fill")
                .font(.subheadline)
                .foregroundStyle(Theme.warning)
                .fixedSize(horizontal: false, vertical: true)
            if let retry {
                Button(retryTitle, action: retry)
                    .buttonStyle(MinimalSecondaryButtonStyle())
            }
        }
        .card(.warning)
    }
}

struct MessageRow: View {
    let text: String
    var icon: String = "checkmark.circle.fill"
    var tint: Color = Theme.accent

    var body: some View {
        Label {
            Text(text)
                .font(.subheadline)
                .foregroundStyle(Theme.ink)
                .fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: icon).foregroundStyle(tint)
        }
    }
}

extension View {
    /// High-emphasis card for the one conclusion a screen is about.
    func heroCard(_ surface: CardSurface = .elevated) -> some View {
        padding(18)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(surface.fill, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(surface.stroke, lineWidth: 0.75)
                    .allowsHitTesting(false)
            }
    }
}

extension View {
    func card(tone: Color) -> some View {
        padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(tone, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .strokeBorder(Theme.line, lineWidth: 0.5)
                    .allowsHitTesting(false)
            }
    }

    func card(_ surface: CardSurface = .standard) -> some View {
        padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(surface.fill, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .strokeBorder(surface.stroke, lineWidth: 0.5)
                    .allowsHitTesting(false)
            }
    }
}


extension String {
    /// Product copy avoids the word "挖矿"; public API labels keep their original wording for matching.
    var trainingCopy: String {
        replacingOccurrences(of: "挖矿", with: "算力")
            .replacingOccurrences(of: "矿池", with: "算力池")
            .replacingOccurrences(of: "矿工", with: "节点")
            .replacingOccurrences(of: "矿机", with: "设备")
    }
}
