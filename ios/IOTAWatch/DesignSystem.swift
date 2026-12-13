import SwiftUI
import UIKit

enum Theme {
    static let background = Color(red: 0.035, green: 0.039, blue: 0.047)
    static let panel = Color(red: 0.075, green: 0.082, blue: 0.098)
    static let elevated = Color(red: 0.106, green: 0.116, blue: 0.137)
    static let ink = Color(red: 0.961, green: 0.965, blue: 0.973)
    static let accent = Color(red: 0.255, green: 0.847, blue: 0.635)
    static let highlight = Color(red: 0.071, green: 0.118, blue: 0.102)
    static let warningSurface = Color(red: 0.137, green: 0.106, blue: 0.075)
    static let mint = accent
    static let compute = Color(red: 0.561, green: 0.745, blue: 0.914)
    static let warning = Color(red: 0.945, green: 0.718, blue: 0.420)
    static let danger = Color(red: 0.941, green: 0.443, blue: 0.451)
    static let subdued = Color(red: 0.545, green: 0.569, blue: 0.620)
    static let line = Color.white.opacity(0.065)
    static let lineStrong = Color.white.opacity(0.11)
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
                colors: [tint.opacity(0.055), tint.opacity(0.012), .clear],
                center: .top,
                startRadius: 20,
                endRadius: 320
            )
            .frame(height: 300)
            .allowsHitTesting(false)
        }
        .ignoresSafeArea()
    }
}

struct MinimalPrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Theme.background)
            .frame(maxWidth: .infinity, minHeight: 46)
            .padding(.horizontal, 16)
            .background(Theme.ink, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
            .opacity(configuration.isPressed ? 0.86 : 1)
            .scaleEffect(configuration.isPressed ? 0.988 : 1)
            .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
    }
}

struct MinimalSecondaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Theme.ink)
            .frame(maxWidth: .infinity, minHeight: 46)
            .padding(.horizontal, 16)
            .background(Theme.elevated, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 13, style: .continuous)
                    .strokeBorder(Theme.lineStrong, lineWidth: 0.75)
            }
            .opacity(configuration.isPressed ? 0.8 : 1)
            .scaleEffect(configuration.isPressed ? 0.988 : 1)
            .animation(.easeOut(duration: 0.14), value: configuration.isPressed)
    }
}

/// Inline actions (device controls, secondary lookups) — same language as secondary, slightly shorter.
struct MinimalCompactButtonStyle: ButtonStyle {
    var prominent = false

    func makeBody(configuration: Configuration) -> some View {
        let radius: CGFloat = 11
        return configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(prominent ? Theme.background : Theme.ink)
            .frame(maxWidth: .infinity, minHeight: 40)
            .padding(.horizontal, 10)
            .background(prominent ? Theme.ink : Theme.elevated, in: RoundedRectangle(cornerRadius: radius, style: .continuous))
            .overlay {
                if !prominent {
                    RoundedRectangle(cornerRadius: radius, style: .continuous)
                        .strokeBorder(Theme.lineStrong, lineWidth: 0.75)
                }
            }
            .opacity(configuration.isPressed ? 0.86 : 1)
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
                .font(.caption2.weight(.semibold))
                .foregroundStyle(tint)
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 3.5)
        .background(tint.opacity(0.11), in: Capsule())
    }
}

struct SectionHeading: View {
    let title: String
    var detail: String? = nil

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(title)
                .font(.footnote.weight(.medium))
                .foregroundStyle(Theme.subdued)
                .accessibilityAddTraits(.isHeader)
            Spacer()
            if let detail {
                Text(detail)
                    .font(.caption)
                    .foregroundStyle(Theme.subdued.opacity(0.75))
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
        .background(Theme.elevated, in: RoundedRectangle(cornerRadius: 12))
        .overlay { RoundedRectangle(cornerRadius: 12).strokeBorder(Theme.line, lineWidth: 0.5) }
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
                .background(Theme.background, in: RoundedRectangle(cornerRadius: 12))
                .overlay {
                    RoundedRectangle(cornerRadius: 12)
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
            }
            .buttonStyle(.plain)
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

extension View {
    func card(tone: Color) -> some View {
        padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(tone, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(Theme.line, lineWidth: 0.5)
                    .allowsHitTesting(false)
            }
    }

    func card(_ surface: CardSurface = .standard) -> some View {
        padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(surface.fill, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(surface.stroke, lineWidth: 0.5)
                    .allowsHitTesting(false)
            }
    }
}
