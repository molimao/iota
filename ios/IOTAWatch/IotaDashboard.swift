import SwiftUI

enum IotaDeviceStatus: String, CaseIterable {
    case contributing, waiting, idle, notFound, unknown, refreshInterrupted

    var label: String {
        switch self {
        case .contributing: "有训练贡献"
        case .waiting: "在线待任务"
        case .idle: "暂未参与"
        case .notFound: "尚未找到"
        case .unknown: "待确认"
        case .refreshInterrupted: "刷新中断"
        }
    }

    var bucket: IotaStatusBucket {
        switch self {
        case .contributing: .contributing
        case .waiting: .waiting
        case .idle, .notFound: .attention
        default: .pending
        }
    }

    var tint: Color {
        switch self {
        case .contributing: Theme.accent
        case .waiting: Theme.compute
        case .idle, .notFound: Theme.warning
        default: Theme.subdued
        }
    }
}

enum IotaStatusBucket: String, CaseIterable, Identifiable {
    case contributing, waiting, attention, pending
    var id: String { rawValue }

    var label: String {
        switch self {
        case .contributing: "有贡献"
        case .waiting: "等待任务"
        case .attention: "需检查"
        case .pending: "待确认"
        }
    }
}

struct IotaDeviceSnapshot: Identifiable {
    let miner: SavedMiner
    var official: OfficialMiner?
    var rewards: MinerRewards?
    var status: IotaDeviceStatus
    var statusFetchedAt: Date?
    var earningsFetchedAt: Date?

    var id: String { miner.id }

    var todayUnits: Decimal? {
        guard let history = rewards?.history else { return nil }
        return IotaEarnings.sumTodayUnits(history: history, now: .now).units
    }

    var lifetimeUnits: Decimal? {
        rewards?.totals.map(\.totalAmountEarned)
    }

    var throughputText: String {
        guard let official else { return "—" }
        return official.throughputPerHour.formatted(.number.notation(.compactName).precision(.fractionLength(0...2)))
    }

    var runLabel: String {
        guard let run = official?.runId, !run.isEmpty else { return status == .unknown ? "轮次待确认" : "未在活跃轮次" }
        return "轮次 \(run)"
    }
}

enum IotaEarnings {
    static let unitScale: Decimal = 100_000_000
    private static let countedStatuses: Set<String> = ["pending", "settled"]

    static func hongKongDayStartSeconds(now: Date = .now) -> TimeInterval {
        let offset: TimeInterval = 8 * 3600
        let nowSec = now.timeIntervalSince1970
        return floor((nowSec + offset) / 86_400) * 86_400 - offset
    }

    static func sumTodayUnits(history: [RewardRecord], now: Date = .now) -> (units: Decimal?, counted: Int) {
        guard !history.isEmpty else { return (0, 0) }
        let dayStart = hongKongDayStartSeconds(now: now)
        let nowSec = now.timeIntervalSince1970
        var total = Decimal(0)
        var counted = 0
        for record in history {
            let ts = record.date.timeIntervalSince1970
            guard ts >= dayStart, ts <= nowSec else { continue }
            guard countedStatuses.contains(record.status.lowercased()) else { continue }
            total += record.amount
            counted += 1
        }
        return (total, counted)
    }

    static func formatIota(_ amount: Decimal?, fraction: Int = 4) -> String {
        guard let amount else { return "—" }
        return amount.formatted(.number.precision(.fractionLength(0...fraction)))
    }

    static func formatUsd(_ amount: Decimal?, usdPerIota: Double?) -> String {
        guard let amount, let usd = usdPerIota, usd > 0 else { return "—" }
        let value = NSDecimalNumber(decimal: amount).doubleValue * usd
        if value >= 0.01 || value == 0 {
            return String(format: "$%.2f", value)
        }
        return String(format: "$%.4f", value)
    }

    static func aggregate(_ values: [Decimal?]) -> (total: Decimal, known: Int, partial: Bool) {
        var total = Decimal(0)
        var known = 0
        for value in values {
            guard let value else { continue }
            total += value
            known += 1
        }
        return (total, known, known < values.count)
    }
}

@MainActor
@Observable
final class IotaFleetModel {
    private(set) var devices: [IotaDeviceSnapshot] = []
    private(set) var usdPerIota: Double?
    private(set) var loading = false
    private(set) var statusFetchedAt: Date?

    func refresh(miners: [SavedMiner]) async {
        guard !loading else { return }
        loading = true
        defer { loading = false }
        let previous = Dictionary(uniqueKeysWithValues: devices.map { ($0.id, $0) })
        devices = miners.map {
            previous[$0.id] ?? IotaDeviceSnapshot(miner: $0, status: .unknown)
        }
        guard !miners.isEmpty else { return }
        async let price: Void = refreshPrice()
        async let activity: Void = refreshActivity(ids: Set(miners.map(\.id)))
        await readInParallel(miners.indices.map { ($0, miners[$0].id) }, load: { await MonitorAPI.rewards(for: $0.1) }) { input, rewards in
            devices[input.0].rewards = rewards.hasData ? rewards : nil
            devices[input.0].earningsFetchedAt = rewards.hasData ? .now : nil
        }
        _ = await (activity, price)
    }

    private func refreshPrice() async {
        if let price = await MonitorAPI.fetchUsdPrice(), !Task.isCancelled { usdPerIota = price }
    }

    private func refreshActivity(ids: Set<String>) async {
        let runs = try? await MonitorAPI.activeRuns()
        let result = await MonitorAPI.locate(ids, in: runs ?? [])
        guard !Task.isCancelled else { return }
        statusFetchedAt = runs != nil && result.complete ? .now : nil
        for index in devices.indices {
            let miner = result.matches[devices[index].id]
            let known = miner != nil || statusFetchedAt != nil
            devices[index].official = miner
            devices[index].status = known ? Self.computeStatus(miner: miner) : .unknown
            devices[index].statusFetchedAt = known ? .now : nil
        }
    }

    private nonisolated static func computeStatus(miner: OfficialMiner?) -> IotaDeviceStatus {
        guard let miner else { return .notFound }
        if miner.throughput > 0 { return .contributing }
        if miner.isActive { return .waiting }
        return .idle
    }
}

struct IotaProjectDashboard: View {
    let saved: [SavedMiner]
    let websiteIDs: Set<String>
    let deviceFleet: DeviceFleetStore?
    let openDevices: (() -> Void)?
    let save: (SavedMiner) -> Void
    let remove: (String) -> Void
    @ViewBuilder let network: () -> AnyView
    @State private var fleet = IotaFleetModel()
    @State private var filter: IotaStatusBucket?
    @State private var search = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if !saved.isEmpty {
                    if fleet.loading && saved.count == 1 {
                        ProgressView("更新中…").font(.footnote)
                    }
                    agentAttentionBanner
                    if saved.count > 1 { summarySection }
                    if saved.count > 1 {
                        DashboardDisclosure("搜索与筛选") { deviceTools }.card()
                    }
                    deviceCards
                    DashboardDisclosure("全网训练") { network() }.card()
                } else {
                    emptyState
                    network()
                }
                DashboardDisclosure("更多工具") {
                    calculatorEntry
                    lookupEntry
                }.card()
            }
            .padding(20)
        }
        .task(id: saved.map(\.id)) { await fleet.refresh(miners: saved) }
        .refreshable { await fleet.refresh(miners: saved) }
        #if DEBUG
        .onChange(of: fleet.devices.first.map { [$0.earningsFetchedAt, $0.statusFetchedAt] }) {
            guard let device = fleet.devices.first else { return }
            let labels = [device.todayUnits != nil ? "今日收益" : nil,
                          device.official != nil ? "训练吞吐" : nil].compactMap { $0 }
            if !labels.isEmpty { DetailQA.mark(labels.count == 2 ? "ok" : "partial", labels: labels, deviceState: device.status.label) }
        }
        #endif
    }

    private var calculatorEntry: some View {
        Link(destination: URL(string: "https://iotahome.site/zh/calculator/iota")!) {
            HStack(spacing: 8) {
                Image(systemName: "function")
                Text("收益计算器")
                Spacer()
                Image(systemName: "arrow.up.right").font(.caption2.weight(.semibold))
            }
            .font(.subheadline.weight(.medium))
            .foregroundStyle(Theme.accent)
        }
    }

    private var lookupEntry: some View {
        NavigationLink {
            MinersView(saved: saved, save: save, remove: remove, websiteIDs: websiteIDs)
        } label: {
            HStack(spacing: 8) {
                Image(systemName: "magnifyingglass").foregroundStyle(Theme.accent)
                Text(saved.isEmpty ? "查 Miner ID" : "添加 / 查询")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink)
                Spacer()
                Image(systemName: "chevron.right").font(.caption2.weight(.semibold)).foregroundStyle(Theme.subdued)
            }
        }
        .buttonStyle(.plain)
    }

    @ViewBuilder
    private var agentAttentionBanner: some View {
        if let deviceFleet, !deviceFleet.attentionIotaMiners(in: Set(saved.map(\.id))).isEmpty, let openDevices {
            Button(action: openDevices) {
                HStack(alignment: .center, spacing: 12) {
                    Image(systemName: "desktopcomputer.trianglebadge.exclamationmark")
                        .foregroundStyle(Theme.warning)
                    VStack(alignment: .leading, spacing: 3) {
                        Text("\(deviceFleet.attentionIotaMiners(in: Set(saved.map(\.id))).count) 台已配对 Mac 需要处理")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(Theme.ink)
                        Text(deviceFleet.attentionIotaMiners(in: Set(saved.map(\.id))).prefix(2).map(\.name).joined(separator: "、"))
                            .font(.caption)
                            .foregroundStyle(Theme.warning)
                            .lineLimit(1)
                    }
                    Spacer()
                    Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Theme.warning)
                }
                .card(.warning)
            }
            .buttonStyle(.plain)
        }
    }

    private var summarySection: some View {
        let todayValues = fleet.devices.map(\.todayUnits)
        let lifetimeValues = fleet.devices.map(\.lifetimeUnits)
        let today = IotaEarnings.aggregate(todayValues)
        let lifetime = IotaEarnings.aggregate(lifetimeValues)
        return VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("\(saved.count) 台设备")
                    .font(.headline)
                Spacer()
                if fleet.loading {
                    ProgressView().controlSize(.small)
                } else if let at = fleet.statusFetchedAt {
                    Text("更新 \(at.formatted(date: .omitted, time: .shortened))")
                        .font(.caption).foregroundStyle(Theme.subdued)
                }
            }
            HStack(alignment: .top, spacing: 12) {
                rewardSummaryCard(title: "今日收益", detail: "香港时间", total: today.total,
                                  partial: today.known < saved.count, known: today.known, count: saved.count)
                rewardSummaryCard(title: "累计收益", detail: nil, total: lifetime.total,
                                  partial: lifetime.known < saved.count, known: lifetime.known, count: saved.count)
            }
        }
    }

    private func rewardSummaryCard(title: String, detail: String?, total: Decimal, partial: Bool, known: Int, count: Int) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(title).font(.caption.weight(.semibold)).foregroundStyle(Theme.subdued)
                if let detail {
                    Text(detail)
                        .font(.caption2).foregroundStyle(Theme.subdued)
                }
            }
            Text(IotaEarnings.formatIota(known == 0 && partial ? nil : total))
                .font(.title2.bold().monospacedDigit())
            HStack(spacing: 6) {
                Text(IotaEarnings.formatUsd(known == 0 && partial ? nil : total, usdPerIota: fleet.usdPerIota))
                if partial {
                    Text("已读取 \(known)/\(count)")
                        .font(.caption2).foregroundStyle(Theme.warning)
                }
            }
            .font(.caption).foregroundStyle(Theme.subdued)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(Theme.panel, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay { RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Theme.line, lineWidth: 0.5) }
    }

    private var deviceTools: some View {
        VStack(alignment: .leading, spacing: 12) {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    filterChip(label: "全部", count: fleet.devices.count, active: filter == nil) { filter = nil }
                    ForEach(IotaStatusBucket.allCases) { bucket in
                        let count = fleet.devices.filter { $0.status.bucket == bucket }.count
                        filterChip(label: bucket.label, count: count, active: filter == bucket) { filter = bucket }
                    }
                }
            }
            AddressInputField(placeholder: "搜索设备名称或 ID", text: $search, accessibilityID: "iotaDeviceSearch")
        }
    }

    private func filterChip(label: String, count: Int, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 4) {
                Text(label)
                Text("\(count)").monospacedDigit()
            }
            .font(.caption.weight(.semibold))
            .padding(.horizontal, 12).padding(.vertical, 7)
            .background(active ? Theme.accent.opacity(0.18) : Theme.panel, in: Capsule())
            .foregroundStyle(active ? Theme.accent : Theme.subdued)
        }
        .buttonStyle(.plain)
    }

    private var visibleDevices: [IotaDeviceSnapshot] {
        let trimmed = search.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return fleet.devices.filter { row in
            (filter == nil || row.status.bucket == filter) &&
            (trimmed.isEmpty || row.miner.name.lowercased().contains(trimmed) || row.miner.id.lowercased().contains(trimmed))
        }
    }

    private var deviceCards: some View {
        VStack(alignment: .leading, spacing: 12) {
            if visibleDevices.isEmpty {
                Text(fleet.loading ? "正在读取设备数据…" : "暂无匹配设备").font(.subheadline).foregroundStyle(Theme.subdued).card()
            }
            ForEach(visibleDevices) { row in
                NavigationLink {
                    MinerPage(miner: row.miner, isSaved: true, save: save, fromWebsite: websiteIDs.contains(row.miner.id))
                } label: {
                    IotaDeviceCard(row: row, usdPerIota: fleet.usdPerIota,
                                   agent: deviceFleet?.agent(forIotaMiner: row.miner.id),
                                   deviceName: deviceFleet?.pairedDeviceName(forIotaMiner: row.miner.id))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var emptyState: some View {
        NavigationLink {
            MinersView(saved: saved, save: save, remove: remove, websiteIDs: websiteIDs)
        } label: {
            Label("添加 Miner ID", systemImage: "plus")
                .font(.subheadline.weight(.semibold))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 10)
        }
        .buttonStyle(.borderedProminent)
        .foregroundStyle(Theme.background)
    }
}

private struct IotaDeviceCard: View {
    let row: IotaDeviceSnapshot
    let usdPerIota: Double?
    let agent: FleetAgentState?
    let deviceName: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                StatusPill(text: row.status.label, tint: row.status.tint)
                if let agent {
                    StatusPill(text: agent.phaseTitle, tint: agent.phaseTint, showDot: agent.online == true)
                }
                Spacer()
                Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Theme.subdued)
            }
            Text(row.miner.name.isEmpty ? deviceName ?? "\(row.miner.id.prefix(6))…\(row.miner.id.suffix(5))" : row.miner.name)
                .font(.headline).foregroundStyle(Theme.ink).lineLimit(1)
            DashboardGrid {
                DashboardStat(title: "今日收益 · IOTA", value: IotaEarnings.formatIota(row.todayUnits),
                              detail: row.todayUnits != nil ? IotaEarnings.formatUsd(row.todayUnits, usdPerIota: usdPerIota) : nil,
                              accent: row.todayUnits != nil)
                DashboardStat(title: "训练吞吐", value: row.throughputText,
                              detail: row.official != nil ? "tokens/h" : nil)
            }
            if let at = row.statusFetchedAt {
                Text("\(row.runLabel) · \(at.formatted(date: .omitted, time: .shortened))")
                    .font(.caption2).foregroundStyle(Theme.subdued)
            }
        }
        .card()
    }

}
