import Charts
import SwiftUI

struct MonitorProject: Identifiable, Hashable {
    enum Group: String, CaseIterable {
        case training = "AI 训练", compute = "算力与节点", mining = "算力与收益"
        var icon: String {
            switch self {
            case .training: "waveform.path.ecg"
            case .compute: "cpu"
            case .mining: "chart.bar.xaxis"
            }
        }
    }

    struct Source: Identifiable, Hashable {
        let id: String
        let name: String
    }

    let id: String
    let name: String
    let group: Group
    let input: String
    var needsAccount = false
    var sources: [Source] = []
    var url: URL { URL(string: "https://iotahome.site/zh/projects/\(id)")! }
    var shortName: String { name.components(separatedBy: " · ").last ?? name }
    var symbol: String {
        switch id {
        case "quantus": "QTC"
        case "nosana": "NOS"
        case "akash": "AKT"
        case "ionet": "IO"
        case "vast": "USD"
        case "golem": "GLM"
        case "acurast": "ACU"
        case "mds": "MSS"
        case "flyai": "PTS"
        default: id.uppercased()
        }
    }

    static let all: [Self] = [
        .init(id: "iota", name: "IOTA", group: .training, input: "公开 Miner ID"),
        .init(id: "bnt", name: "Blocknet · BNT", group: .mining, input: "BNT 公开收益地址"),
        .init(id: "xds", name: "Discrete · XDS", group: .mining, input: "XDS 公开收款地址"),
        .init(id: "prl", name: "Pearl", group: .mining, input: "Pearl 公开收益地址", sources: [
            .init(id: "kryptex", name: "Kryptex"), .init(id: "luckypool", name: "LuckyPool"),
            .init(id: "peryn", name: "Peryn"), .init(id: "pearlhash", name: "PearlHash"),
            .init(id: "herominers", name: "HeroMiners"), .init(id: "pearlfortune", name: "Pearl Fortune"),
            .init(id: "alphapool", name: "AlphaPool"), .init(id: "pearlski", name: "Pearlski")
        ]),
        .init(id: "xid", name: "XID", group: .mining, input: "xpa 开头的公开地址"),
        .init(id: "quantus", name: "Quantus", group: .mining, input: "Quantus 公开地址", sources: [
            .init(id: "", name: "主网"), .init(id: "2miners", name: "2Miners"), .init(id: "kryptex", name: "Kryptex")
        ]),
        .init(id: "flyai", name: "fly.ai", group: .compute, input: "0x 开头的公开钱包"),
        .init(id: "nosana", name: "Nosana", group: .compute, input: "公开节点地址"),
        .init(id: "akash", name: "Akash", group: .compute, input: "akash 开头的提供商地址"),
        .init(id: "ionet", name: "io.net", group: .compute, input: "", needsAccount: true),
        .init(id: "vast", name: "Vast.ai", group: .compute, input: "", needsAccount: true),
        .init(id: "golem", name: "Golem", group: .compute, input: "0x 开头的公开节点地址"),
        .init(id: "noid", name: "NOID", group: .mining, input: "公开 NOID 地址"),
        .init(id: "acurast", name: "Acurast", group: .compute, input: "公开处理器或管理地址"),
        .init(id: "xmr", name: "Monero", group: .mining, input: "Kryptex 公开收益地址"),
        .init(id: "etc", name: "Ethereum Classic", group: .mining, input: "2Miners 公开收益地址"),
        .init(id: "rvn", name: "Ravencoin", group: .mining, input: "2Miners 公开收益地址"),
        .init(id: "zec", name: "Zcash", group: .mining, input: "2Miners 公开收益地址"),
        .init(id: "kas", name: "Kaspa", group: .mining, input: "2Miners 公开收益地址"),
        .init(id: "mds", name: "Midstate", group: .mining, input: "LuckyPool 公开 MSS 地址"),
        .init(id: "csd", name: "Compute Substrate", group: .mining, input: "G-pools 公开收益地址"),
        .init(id: "erg", name: "Ergo", group: .mining, input: "2Miners 公开收益地址"),
        .init(id: "zeph", name: "Zephyr", group: .mining, input: "2Miners 公开主网地址"),
        .init(id: "btc", name: "Bitcoin", group: .mining, input: "CKPool 公开收益地址"),
        .init(id: "ethw", name: "EthereumPoW", group: .mining, input: "2Miners 公开 ETHW 地址"),
        .init(id: "tsc", name: "TensorCash", group: .mining, input: "TSC 公开地址", sources: [
            .init(id: "boblabs", name: "Bob Labs"), .init(id: "luckypool", name: "LuckyPool"),
            .init(id: "suprnova", name: "Suprnova"), .init(id: "tigerpool", name: "Tigerpool"),
            .init(id: "ariapool", name: "AriaPool"), .init(id: "chain", name: "主网")
        ])
    ]
}

struct ProjectWatch: Codable, Identifiable, Hashable, Sendable {
    let project: String
    let address: String
    let provider: String?
    var id: String { [project, provider ?? "", address].joined(separator: ":") }
}

struct ProjectReading: Codable, Sendable {
    struct Metric: Codable, Sendable {
        let label: String
        let value: Value?
        let unit: String?

        enum Value: Codable, Sendable {
            case number(Decimal), text(String)

            init(from decoder: Decoder) throws {
                let container = try decoder.singleValueContainer()
                if let number = try? container.decode(Decimal.self) { self = .number(number) }
                else { self = .text(try container.decode(String.self)) }
            }

            func encode(to encoder: Encoder) throws {
                var container = encoder.singleValueContainer()
                switch self {
                case .number(let value): try container.encode(value)
                case .text(let value): try container.encode(value)
                }
            }
        }

        var displayLabel: String { label.trainingCopy }

        var display: String {
            guard let value else { return "—" }
            let text = switch value {
            case .number(let value): value.formatted(.number.precision(.fractionLength(0...12)))
            case .text(let value): value
            }
            return unit.map { "\(text) \($0)" } ?? text
        }

        var isOffline: Bool {
            label == "来源状态" && display == "离线"
        }

        var detailSummary: String {
            if value == nil { return display }
            return unit.map { "\(summaryValue) \($0)" } ?? summaryValue
        }

        var summaryValue: String {
            let amount: Decimal
            switch value {
            case .number(let number): amount = number
            case .text(let text):
                guard text.range(of: "^[0-9]+[.][0-9]+$", options: .regularExpression) != nil,
                      let number = Decimal(string: text, locale: Locale(identifier: "en_US_POSIX")) else { return text }
                amount = number
            case nil: return "—"
            }
            let text: String
            if label.contains("高度") { return amount.formatted() }
            if amount != 0 && abs(amount) < Decimal(1) / 10_000 {
                text = amount.formatted(.number.precision(.significantDigits(1...3)))
            } else if amount >= 100_000 {
                text = amount.formatted(.number.notation(.compactName).precision(.fractionLength(0...2)).locale(AppFormat.locale))
            } else {
                text = amount.formatted(.number.precision(.fractionLength(0...4)))
            }
            return text
        }
    }

    let status: String
    let source: String?
    let metrics: [Metric]?
    let fetchedAt: Double?
    var note: String?
    struct HashrateSample: Codable, Sendable {
        let at: Double
        let hashrate: Double?
    }
    var hashrateHistory: [HashrateSample]?
    struct Worker: Codable, Sendable, Identifiable {
        let name: String
        let hashrate: String?
        let reportedHashrate: String?
        let shares: String?
        let state: String?
        let online: Bool?
        let lastSeen: Double?
        var id: String { name }
    }
    struct PoolAccount: Codable, Sendable, Identifiable {
        let pool: String
        let paid: Double?
        let unpaid: Double?
        let rolling: Double?
        var id: String { pool }
    }
    struct PoolReconcile: Codable, Sendable {
        struct Totals: Codable, Sendable {
            let paid: Double?
            let unpaid: Double?
            let rolling: Double?
        }
        let accounts: [PoolAccount]
        let totals: Totals?
        let incomplete: Bool?
    }
    struct Payout: Codable, Sendable, Identifiable {
        let at: Double
        let amount: Double
        let unit: String?
        var id: Double { at }
    }
    struct Record: Codable, Sendable, Identifiable {
        let title: String
        let detail: String
        var id: String { title + detail }
    }
    let workers: [Worker]?
    let payouts: [Payout]?
    let records: [Record]?
    let reconcile: PoolReconcile?
    let scanBefore: Int?
    struct TokenSnapshot: Codable, Sendable {
        let source: String?
        let metrics: [Metric]?
        let note: String?
    }
    let nock: TokenSnapshot?

    init(status: String, source: String?, metrics: [Metric]?, fetchedAt: Double?, note: String?, hashrateHistory: [HashrateSample]? = nil, workers: [Worker]? = nil, payouts: [Payout]? = nil, records: [Record]? = nil, reconcile: PoolReconcile? = nil, scanBefore: Int? = nil, nock: TokenSnapshot? = nil) {
        self.status = status
        self.source = source
        self.metrics = metrics
        self.fetchedAt = fetchedAt
        self.note = note
        self.hashrateHistory = hashrateHistory
        self.workers = workers
        self.payouts = payouts
        self.records = records
        self.reconcile = reconcile
        self.scanBefore = scanBefore
        self.nock = nock
    }
    var date: Date? { fetchedAt.map { Date(timeIntervalSince1970: $0 / 1000) } }

    func usdCaption(usdPerToken: Double?) -> String? {
        guard let usdPerToken, usdPerToken > 0, let amount = metricNumber(matching: ["近 24 小时已付", "近 24 小时收益", "矿池累计已付", "累计已付", "未付（含待确认）"]) else { return nil }
        let usd = amount * usdPerToken
        if usd >= 0.01 || usd == 0 { return String(format: "≈ $%.2f", usd) }
        return String(format: "≈ $%.4f", usd)
    }
    static let staleNote = "本次刷新失败，显示上次数据。"
    var isStale: Bool { note == Self.staleNote || note == "来源暂时不可用，显示上次数据。" }

    func metricNumber(matching labels: [String]) -> Double? {
        guard let metrics else { return nil }
        for label in labels {
            guard let metric = metrics.first(where: { $0.label == label }),
                  case .number(let value) = metric.value else { continue }
            return NSDecimalNumber(decimal: value).doubleValue
        }
        return nil
    }

    func metricText(matching labels: [String]) -> String? {
        guard let metrics else { return nil }
        for label in labels {
            if let metric = metrics.first(where: { $0.label.contains(label) }),
               case .text(let value) = metric.value, !value.isEmpty { return value }
        }
        return nil
    }

    func overviewMetrics(for project: MonitorProject) -> [Metric] {
        let values = (metrics ?? []).filter { $0.value != nil }
        let current = values.first {
            $0.label.contains("今日") && ["收益", "奖励", "已付", "到账", "积分", "记账"].contains(where: $0.label.contains)
        } ?? values.first { $0.label == "昨日收益" }
          ?? values.first { $0.label.hasPrefix("近 24 小时") }
        let earnings = current
            ?? values.first { $0.label.contains("累计") && ["收益", "奖励", "已付", "到账"].contains(where: $0.label.contains) }
            ?? values.first { $0.label == "区块奖励" || $0.label == "近 10 块奖励" || $0.label == "本月积分" || $0.label.contains("待付") }
            ?? values.first { $0.label.contains("余额") }
        let activity = values.first { $0.label.contains("算力") }
            ?? values.first { $0.label == "来源状态" || $0.label == "运行中任务" || $0.label == "关联处理器" }
            ?? values.first { $0.label.contains("出块") || $0.label == "GPU 容量" || $0.label == "钱包排名" }
        let primary = [earnings, activity].compactMap { $0 }
        if primary.isEmpty { return Array(values.prefix(2)) }
        if primary.count == 1, let extra = values.first(where: {
            ["GPU 容量", "完成任务", "矿池待付", "关联处理器"].contains($0.label) && $0.label != primary[0].label
        }) { return primary + [extra] }
        return primary
    }

    var workerTint: Color {
        workers?.contains { $0.online == false || $0.state == "stale" } == true ? Theme.warning : Theme.subdued
    }

    var workerSummary: String? {
        guard let workers, !workers.isEmpty else {
            guard case .number(let count) = metrics?.first(where: { $0.label == "Worker" || $0.label == "名单 Worker" })?.value else { return nil }
            return "上报设备 \(count.formatted(.number.precision(.fractionLength(0)))) 台 · 在线状态未知"
        }
        if workers.contains(where: { $0.state != nil }) {
            let labels = [("mining", "算力中"), ("waiting", "等待"), ("stale", "数据过期"), ("unavailable", "状态未知")]
            let statuses = labels.compactMap { state, label -> String? in
                let count = workers.filter { $0.state == state }.count
                return count > 0 ? "\(label) \(count)" : nil
            }
            if !statuses.isEmpty { return "设备 · " + statuses.joined(separator: " · ") }
        }
        let online = workers.filter { $0.online == true }.count
        let offline = workers.filter { $0.online == false }.count
        let unknown = workers.count - online - offline
        if online + offline == 0 { return "算力池上报 \(workers.count) 台 · 在线状态未知" }
        let counts = "设备 · 在线 \(online) · 离线 \(offline)"
        return unknown == 0 ? counts : "\(counts) · 未知 \(unknown)"
    }

    func withRefreshFailure() -> Self {
        var prior = self
        prior.note = Self.staleNote
        return prior
    }

    var message: String? {
        switch status {
        case "ok": note
        case "invalid": "地址或来源有误"
        case "not-found": "该来源暂无记录"
        case "private-stats": "该地址未公开算力池数据。"
        case "connection-required": "请先连接网站账号"
        case "endpoint-unavailable": "原生查询服务暂未接通。"
        default: "读取失败，稍后重试"
        }
    }

    static func lookup(_ watch: ProjectWatch, includeHistory: Bool = false, reconcilePools: Bool = false, beforeHeight: Int? = nil, xdsPreview: Bool = false, nockId: String? = nil) async -> Self {
        if watch.project == "iota" {
            let rewards = await MonitorAPI.rewards(for: watch.address)
            let now = Date.now
            var metrics: [Metric] = []
            if let history = rewards?.history {
                let today = IotaEarnings.sumTodayUnits(history: history, now: now)
                if let units = today.units {
                    metrics.append(.init(label: "今日收益", value: .number(units), unit: "IOTA"))
                }
            }
            if let totals = rewards?.totals {
                metrics += [.init(label: "累计收益", value: .number(totals.totalAmountEarned), unit: "IOTA"),
                            .init(label: "累计已付", value: .number(totals.totalAmountPaid), unit: "IOTA")]
            }
            return metrics.isEmpty ? failure("unavailable") : .init(status: "ok", source: "IOTA", metrics: metrics, fetchedAt: now.timeIntervalSince1970 * 1000, note: nil)
        }
        guard let origin = MobileEndpoint.origin else { return failure("endpoint-unavailable") }
        do {
            // XDS scans blocks in batches. Acurast reads processors and rewards in separate chain calls.
            let timeout: TimeInterval = switch watch.project {
            case "xds": 120
            case "acurast": 60
            default: 24
            }
            var request = URLRequest(url: origin.appending(path: "/api/mobile/v1/lookup"), timeoutInterval: timeout)
            request.httpMethod = "POST"
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            struct LookupInput: Encodable {
                let project: String
                let id: String
                let provider: String?
                let includeHistory: Bool?
                let reconcilePools: Bool?
                let beforeHeight: Int?
                let xdsPreview: Bool?
                let nockId: String?
            }
            let nock = nockId?.trimmingCharacters(in: .whitespacesAndNewlines)
            request.httpBody = try JSONEncoder().encode(LookupInput(
                project: watch.project, id: watch.address, provider: watch.provider,
                includeHistory: includeHistory && watch.project == "bnt" ? true : nil,
                reconcilePools: reconcilePools && watch.project == "prl" ? true : nil,
                beforeHeight: beforeHeight, xdsPreview: xdsPreview ? true : nil,
                nockId: watch.project == "prl" && watch.provider == "luckypool" && !(nock ?? "").isEmpty ? nock : nil
            ))
            let (data, response) = try await URLSession.shared.data(for: request)
            let code = (response as? HTTPURLResponse)?.statusCode
            if code == 200 || code == 400 { return try JSONDecoder().decode(Self.self, from: data) }
            if code == 404 || code == 405 { return failure("endpoint-unavailable") }
        } catch { }
        return failure("unavailable")
    }

    private static func failure(_ status: String) -> Self {
        .init(status: status, source: nil, metrics: nil, fetchedAt: nil, note: nil)
    }
}

@MainActor
@Observable
final class ProjectBoard {
    struct Entry: Codable, Identifiable, Hashable {
        let watch: ProjectWatch
        var name: String
        var id: String { watch.id }
    }

    private let defaults: UserDefaults
    private(set) var pinned: [String]
    private(set) var localEntries: [Entry] = []
    private(set) var websiteEntries: [Entry] = []
    var entries: [Entry] {
        let imported = Set(websiteEntries.map(\.id))
        return websiteEntries + localEntries.filter { !imported.contains($0.id) }
    }
    private(set) var readings: [String: ProjectReading] = [:]
    private var websiteReadings: [String: ProjectReading] = [:]
    private var websiteOwner: UUID?
    private var websiteRefreshing = false
    private var websiteChainScanPending = false
    private(set) var refreshing = false

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        pinned = defaults.stringArray(forKey: "pinnedProjects") ?? ["iota", "bnt", "xds", "prl"]
        if let data = defaults.data(forKey: "projectWatches") {
            localEntries = (try? JSONDecoder().decode([Entry].self, from: data)) ?? []
        }
        if let data = defaults.data(forKey: "projectReadings") {
            readings = (try? JSONDecoder().decode([String: ProjectReading].self, from: data)) ?? [:]
        }
    }

    func togglePin(_ project: MonitorProject) {
        if pinned.contains(project.id) { pinned.removeAll { $0 == project.id } }
        else { pinned.append(project.id) }
        defaults.set(pinned, forKey: "pinnedProjects")
    }

    func save(_ entry: Entry, reading: ProjectReading) {
        localEntries = [entry] + localEntries.filter { $0.id != entry.id }
        readings[entry.id] = reading
        persistEntries()
        persistReadings()
    }

    func remove(_ id: String) {
        localEntries.removeAll { $0.id == id }
        readings.removeValue(forKey: id)
        persistEntries()
        persistReadings()
    }

    func reading(for id: String) -> ProjectReading? { websiteReadings[id] ?? readings[id] }

    func setWebsite(_ entries: [Entry], owner: UUID?) {
        if websiteOwner != owner { websiteReadings = [:] }
        websiteOwner = owner
        websiteEntries = entries
        let ids = Set(entries.map(\.id))
        websiteReadings = websiteReadings.filter { ids.contains($0.key) }
    }

    func refreshWebsite(includeChainScan: Bool) async {
        guard websiteOwner != nil else { return }
        if includeChainScan { websiteChainScanPending = true }
        if websiteRefreshing { return }
        websiteRefreshing = true
        defer { websiteRefreshing = false }
        repeat {
            guard let owner = websiteOwner else {
                websiteChainScanPending = false
                return
            }
            let scan = websiteChainScanPending
            websiteChainScanPending = false
            let watches = websiteEntries.map(\.watch).filter { scan || $0.project != "xds" }
            await read(watches) { id, next in
                guard websiteOwner == owner, websiteEntries.contains(where: { $0.id == id }) else { return }
                websiteReadings[id] = refreshed(next, previous: websiteReadings[id])
            }
        } while websiteChainScanPending
    }

    func refresh(iota: [String], includeChainScan: Bool = true) async {
        guard !refreshing else { return }
        refreshing = true
        defer { refreshing = false }
        let websiteIDs = Set(websiteEntries.map(\.id))
        let watches = (iota.map { ProjectWatch(project: "iota", address: $0, provider: nil) }
            + localEntries.map(\.watch).filter { includeChainScan || $0.project != "xds" }
        ).filter { !websiteIDs.contains($0.id) }
        await read(watches) { id, next in
            guard id.hasPrefix("iota:") || localEntries.contains(where: { $0.id == id }) else { return }
            readings[id] = refreshed(next, previous: readings[id])
        }
        persistReadings()
    }

    private func refreshed(_ next: ProjectReading, previous: ProjectReading?) -> ProjectReading {
        guard next.status != "ok", next.status != "private-stats", let previous, previous.status == "ok" else { return next }
        return previous.withRefreshFailure()
    }

    private func read(_ watches: [ProjectWatch], apply: (String, ProjectReading) -> Void) async {
        let (scans, quick) = watches.reduce(into: ([ProjectWatch](), [ProjectWatch]())) { groups, watch in
            if watch.project == "xds" { groups.0.append(watch) } else { groups.1.append(watch) }
        }
        await readInParallel(quick + scans, load: { await ProjectReading.lookup($0, xdsPreview: $0.project == "xds") }) { watch, reading in
            apply(watch.id, reading)
        }
    }

    private func persistEntries() {
        if let data = try? JSONEncoder().encode(localEntries) { defaults.set(data, forKey: "projectWatches") }
    }

    private func persistReadings() {
        if let data = try? JSONEncoder().encode(readings) { defaults.set(data, forKey: "projectReadings") }
    }
}

struct ProjectsView<IotaMine: View, IotaNetwork: View>: View {
    let board: ProjectBoard
    var account: MobileAccount? = nil
    var iotaWatchCount: Int = 0
    @ViewBuilder let iotaMine: () -> IotaMine
    @ViewBuilder let iotaNetwork: () -> IotaNetwork
    var activeRunsCount: Int? = nil
    @State private var search = ""

    private func watchCount(for project: MonitorProject) -> Int {
        project.id == "iota" ? iotaWatchCount : board.entries.filter { $0.watch.project == project.id }.count
    }

    private var watchedProjects: [MonitorProject] {
        MonitorProject.all.filter { watchCount(for: $0) > 0 }
    }

    var body: some View {
        ZStack {
            AmbientBackdrop()
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 20) {
                    if search.isEmpty {
                        if !watchedProjects.isEmpty {
                            SectionHeading(title: "我的关注", detail: "\(watchedProjects.count) 个")
                            directoryTiles(watchedProjects)
                        }
                        NavigationLink {
                            iotaNetwork()
                        } label: {
                            HStack(spacing: 10) {
                                ProjectLogoView(projectID: "iota", symbol: "IOTA", size: 30)
                                Text("IOTA 全网训练").font(.subheadline.weight(.semibold))
                                Spacer()
                                if let activeRunsCount {
                                    Text("\(activeRunsCount) 轮活跃").font(.caption).foregroundStyle(Theme.subdued)
                                }
                                Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Theme.subdued)
                            }.card(.accent)
                        }
                        .buttonStyle(.plain)
                    } else if !MonitorProject.all.contains(where: matchesSearch) {
                        EmptyStateCard(
                            title: "没有找到匹配的项目",
                            message: "试试项目名称、代币简称，例如 BNT、Pearl、XDS。",
                            icon: "magnifyingglass"
                        )
                    }

                    ForEach([MonitorProject.Group.mining, .compute, .training], id: \.self) { group in
                        let projects = MonitorProject.all.filter { $0.group == group && matchesSearch($0) && (!search.isEmpty || watchCount(for: $0) == 0) }
                        if !projects.isEmpty {
                            VStack(alignment: .leading, spacing: 10) {
                                SectionHeading(title: group.rawValue, detail: "\(projects.count) 个")
                                directoryTiles(projects)
                            }
                        }
                    }

                    if search.isEmpty {
                        Link(destination: URL(string: "https://iotahome.site/zh/privacy")!) {
                            Label("隐私说明", systemImage: "arrow.up.right")
                                .font(.footnote).foregroundStyle(Theme.subdued)
                        }
                    }
                }
                .padding(16)
            }
        }
        .scrollDismissesKeyboard(.interactively)
        .navigationTitle("项目")
        .navigationBarTitleDisplayMode(.large)
        .searchable(text: $search, prompt: "搜索项目或代币")
    }

    private func matchesSearch(_ project: MonitorProject) -> Bool {
        search.isEmpty || [project.name, project.id, project.symbol].contains { $0.localizedCaseInsensitiveContains(search) }
    }

    private func directoryTiles(_ projects: [MonitorProject]) -> some View {
        LazyVStack(spacing: 8) {
            ForEach(projects) { project in
                let count = watchCount(for: project)
                NavigationLink {
                    projectDestination(project, count: count)
                } label: {
                    projectRow(project, count: count, pinned: board.pinned.contains(project.id))
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("directory-project-\(project.id)")
            }
        }
    }

    @ViewBuilder
    private func projectDestination(_ project: MonitorProject, count: Int) -> some View {
        if project.id == "iota" {
            iotaMine()
        } else {
            ProjectDetail(project: project, board: board, account: account,
                          entry: count == 1 ? board.entries.first { $0.watch.project == project.id } : nil)
        }
    }

    private func projectRow(_ project: MonitorProject, count: Int, pinned: Bool) -> some View {
        HStack(spacing: 12) {
            ProjectLogoView(project: project, size: 36)
            VStack(alignment: .leading, spacing: 3) {
                Text(project.name)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Theme.ink)
                    .lineLimit(2)
                Text(count > 0 ? "\(count) 项关注" : project.needsAccount ? "需在网站连接账户" : project.name == project.symbol ? "公开查询" : project.symbol)
                    .font(.caption)
                    .foregroundStyle(count > 0 ? Theme.accent : Theme.subdued)
            }
            Spacer(minLength: 6)
            if pinned {
                Image(systemName: "pin.fill").font(.caption2).foregroundStyle(Theme.accent)
                    .accessibilityLabel("已置顶")
            }
            Image(systemName: "chevron.right")
                .font(.caption.weight(.semibold))
                .foregroundStyle(Theme.subdued)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(count > 0 ? Theme.highlight : Theme.panel, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay {
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .strokeBorder(count > 0 ? Theme.accent.opacity(0.22) : Theme.line, lineWidth: 0.5)
        }
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

}

struct BntNetwork: Decodable {
    struct Chain: Decodable {
        let network_hashrate: Decimal
        let current_job_height: Decimal
    }
    let chain: Chain
}

struct ProjectBrief: Decodable {
    let metrics: [ProjectReading.Metric]
    let note: String?
    let fetchedAt: Double?
    let series: [NetworkSeriesPoint]?
    let records: [ProjectReading.Record]?

    init(bnt: BntNetwork) {
        metrics = [.init(label: "全网算力", value: .number(bnt.chain.network_hashrate / 1000), unit: "kH/s"),
                   .init(label: "区块高度", value: .number(bnt.chain.current_job_height), unit: nil)]
        note = nil
        fetchedAt = Date.now.timeIntervalSince1970 * 1000
        series = nil
        records = nil
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        metrics = try container.decodeIfPresent([ProjectReading.Metric].self, forKey: .metrics) ?? []
        note = try container.decodeIfPresent(String.self, forKey: .note)
        fetchedAt = try container.decodeIfPresent(Double.self, forKey: .fetchedAt)
        series = try container.decodeIfPresent([NetworkSeriesPoint].self, forKey: .series)
        records = try container.decodeIfPresent([ProjectReading.Record].self, forKey: .records)
    }

    private enum CodingKeys: String, CodingKey {
        case metrics, note, fetchedAt, series, records
    }
}

struct ProjectDetail: View {
    let project: MonitorProject
    let board: ProjectBoard
    var account: MobileAccount? = nil
    var entry: ProjectBoard.Entry?
    @State private var address = ""
    @State private var provider = ""
    @State private var lookup: ProjectWatch?
    @State private var reading: ProjectReading?
    @State private var loading = false
    @State private var inputError = false
    @State private var name = ""
    @State private var naming = false
    @State private var pinTick = 0
    @State private var brief: ProjectBrief?
    @State private var readingNetwork = true
    @State private var showLookup = false
    @State private var trendLoading = false
    @State private var trendUnavailable = false
    @State private var reconcileMode = false
    @State private var scanIncomplete = false
    @State private var bntFilter = BntWorkerFilter.all
    @State private var bntHistory: BntWorkerHistory?
    @State private var nockAddress = ""
    @State private var usdPerToken: Double?
    @State private var quoteMap: [String: Double] = [:]
    @FocusState private var editingAddress: Bool
    @Environment(\.openURL) private var openURL

    private var watched: [ProjectBoard.Entry] {
        board.entries.filter { $0.watch.project == project.id }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if let currentReading {
                    result(currentReading)
                } else if loading || entry != nil {
                    SkeletonCard(lines: 3)
                }

                if entry == nil {
                    if project.needsAccount {
                        Link(destination: project.url) {
                            HStack(spacing: 12) {
                                Image(systemName: "arrow.up.right.square")
                                    .font(.title3)
                                    .foregroundStyle(Theme.accent)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("前往网站连接账户").font(.headline).foregroundStyle(Theme.ink)
                                    Text("这个项目需要在网站完成账户授权后同步数据")
                                        .font(.footnote).foregroundStyle(Theme.subdued)
                                }
                                Spacer()
                                Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Theme.subdued)
                            }
                            .heroCard(.accent)
                        }
                        .buttonStyle(.plain)
                    } else if showLookup || (!loading && currentReading?.status != "ok") || watched.isEmpty {
                        form
                    } else {
                        DashboardDisclosure("查询其他地址") { form }.card()
                    }
                }

                if entry == nil, !watched.isEmpty {
                    VStack(alignment: .leading, spacing: 10) {
                        SectionHeading(title: "我的关注", detail: "\(watched.count) 项")
                        ForEach(watched) { item in
                            NavigationLink {
                                ProjectDetail(project: project, board: board, account: account, entry: item)
                            } label: {
                                ProjectWatchCard(entry: item, project: project, reading: board.reading(for: item.id))
                            }.buttonStyle(.plain)
                        }
                    }
                }

                if let brief {
                    let time = brief.fetchedAt.map {
                        AppFormat.time(Date(timeIntervalSince1970: $0 / 1000))
                    }
                    DashboardDisclosure("全网动态", detail: time, initiallyOpen: false) {
                        networkStrip(brief)
                    }.card()
                } else if hasNetworkBrief && currentReading?.status != "ok" {
                    if readingNetwork {
                        LoadingCard(text: "读取全网数据…")
                    } else {
                        InlineErrorCard(message: "全网数据暂不可用", retryTitle: "重试") {
                            Task { await loadBrief() }
                        }
                    }
                }

                if project.needsAccount && currentReading == nil {
                    EmptyStateCard(
                        title: "需要连接账户",
                        message: "io.net / Vast.ai 需在网站授权。",
                        icon: "person.badge.key",
                        primaryTitle: "前往网站",
                        primaryAction: { openURL(project.url) }
                    )
                }
            }
            .padding(16)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Theme.background)
        .navigationTitle(project.name)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible, for: .navigationBar)
        .toolbar {
            Button {
                pinTick += 1
                board.togglePin(project)
            } label: {
                let pinned = board.pinned.contains(project.id)
                Image(systemName: pinned ? "pin.fill" : "pin")
                    .foregroundStyle(pinned ? Theme.accent : Theme.ink)
                    .accessibilityLabel(pinned ? "取消置顶" : "置顶项目")
            }
            .sensoryFeedback(.selection, trigger: pinTick)
        }
        .task {
            #if DEBUG
            DetailQA.start(project.id)
            #endif
            async let brief: Void = loadBrief()
            async let quotes: Void = loadQuotes()
            await brief
            await quotes
        }
        #if DEBUG
        .onAppear {
            DetailQA.start(project.id)
            if project.needsAccount { DetailQA.mark("connection-required") }
            else if entry == nil && !hasNetworkBrief { DetailQA.mark("no-public-sample") }
        }
        #endif
        .task {
            provider = entry?.watch.provider ?? project.sources.first?.id ?? ""
            if let entry {
                address = entry.watch.address
                lookup = entry.watch
                reading = board.reading(for: entry.id)
                if project.id != "xds", let reading, reading.status == "ok", !reading.isStale,
                   let date = reading.date, (0..<60).contains(Date.now.timeIntervalSince(date)) {
                    return
                }
                await query()
            }
        }
        .task(id: lookup?.id) {
            guard project.id == "bnt", let lookup else { return }
            bntHistory = await account?.bntWorkerHistory(address: lookup.address)
        }
        .refreshable {
            async let network: Void = loadBrief()
            async let quotes: Void = loadQuotes()
            if lookup != nil {
                await query(reconcile: reconcileMode)
            }
            _ = await (network, quotes)
        }
        .sheet(isPresented: $naming) {
            SaveWatchSheet(
                title: watchedName,
                initialName: name,
                isSavedLocally: lookup.map { item in board.localEntries.contains { $0.id == item.id } } ?? false,
                onSave: { cleaned in
                    if let lookup, let reading {
                        board.save(.init(watch: lookup, name: cleaned), reading: reading)
                    }
                },
                onRemove: {
                    if let lookup { board.remove(lookup.id) }
                }
            )
        }
    }

    private var watchedName: String {
        guard let lookup else { return "关注地址" }
        if board.websiteEntries.contains(where: { $0.id == lookup.id }) { return "网站已同步" }
        let short = "\(lookup.address.prefix(8))…\(lookup.address.suffix(4))"
        return "关注 \(short)"
    }

    private var currentReading: ProjectReading? {
        reading ?? (lookup == nil ? entry.flatMap { board.reading(for: $0.id) } : nil)
    }

    private var hasNetworkBrief: Bool {
        ["bnt", "xid", "quantus", "nosana", "flyai", "xds"].contains(project.id)
    }

    private var form: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(currentReading == nil ? "查询收益与状态" : "查询其他地址")
                .font(.headline)
                .foregroundStyle(Theme.ink)
                .accessibilityAddTraits(.isHeader)
            if project.id == "prl" {
                Picker("查询范围", selection: $reconcileMode) {
                    Text("全部算力池").tag(true)
                    Text("单算力池").tag(false)
                }
                .pickerStyle(.segmented)
            }
            if !project.sources.isEmpty, !(project.id == "prl" && reconcileMode) {
                if project.sources.count > 3 {
                    Picker("算力池", selection: $provider) {
                        ForEach(project.sources) { Text($0.name).tag($0.id) }
                    }
                    .pickerStyle(.menu)
                    .tint(Theme.ink)
                } else {
                    Picker("算力池", selection: $provider) {
                        ForEach(project.sources) { Text($0.name).tag($0.id) }
                    }
                    .pickerStyle(.segmented)
                }
            }
            AddressInputField(placeholder: project.input, text: $address, accessibilityID: "projectAddress", focus: $editingAddress)
            if project.id == "prl", provider == "luckypool", !reconcileMode {
                AddressInputField(placeholder: "NOCK 收款地址（可选）", text: $nockAddress, accessibilityID: "projectNockAddress", focus: $editingAddress)
            }
            if inputError {
                Label("地址无效，请检查后重试", systemImage: "exclamationmark.triangle.fill")
                    .font(.footnote)
                    .foregroundStyle(Theme.warning)
            }
            Button {
                if project.id != "prl" { reconcileMode = false }
                Task { await query(reconcile: reconcileMode) }
            } label: {
                lookupButtonTitle(loading, title: project.id == "prl" && reconcileMode ? "查询全部算力池" : "查询", prominent: true)
            }
            .buttonStyle(MinimalPrimaryButtonStyle())
            .accessibilityIdentifier("runProjectLookup")
            .disabled(loading)
        }
        .card(.elevated)
    }

    @ViewBuilder
    private func lookupButtonTitle(_ busy: Bool, title: String, prominent: Bool) -> some View {
        Group {
            if busy {
                ProgressView().tint(prominent ? Theme.background : Theme.ink)
            } else {
                Text(title)
            }
        }
        .frame(maxWidth: .infinity)
    }

    private func query(reconcile: Bool = false, before: Int? = nil) async {
        guard !loading else { return }
        let input = address.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !input.isEmpty else { inputError = true; return }
        editingAddress = false
        inputError = false
        loading = true
        defer { loading = false }
        let watch = ProjectWatch(project: project.id, address: input, provider: reconcile ? nil : (provider.isEmpty ? nil : provider))
        let previous = lookup == watch ? reading : nil
        if lookup != watch { reading = nil; bntHistory = nil }
        lookup = watch
        trendUnavailable = false
        scanIncomplete = false
        if project.id == "xds", before == nil, previous?.status != "ok" {
            let preview = await ProjectReading.lookup(watch, xdsPreview: true)
            guard !Task.isCancelled else { return }
            if preview.status == "invalid" { reading = preview; return }
            if preview.status == "ok" { reading = preview; showLookup = false }
        }
        let next = await ProjectReading.lookup(watch, reconcilePools: reconcile, beforeHeight: before, nockId: nockAddress)
        guard !Task.isCancelled else { return }
        if project.id == "xds", next.status != "ok", reading?.status == "ok" {
            scanIncomplete = true
            return
        }
        if next.status == "ok" || previous?.status != "ok" {
            reading = next
        } else if let previous {
            reading = previous.withRefreshFailure()
        }
        if next.status == "ok" {
            showLookup = false
        }
        if before == nil, let saved = board.localEntries.first(where: { $0.id == watch.id }), next.status == "ok" {
            board.save(saved, reading: next)
        }
    }

    private func loadTrend() async {
        guard let watch = lookup else { return }
        trendLoading = true
        defer { trendLoading = false }
        let next = await ProjectReading.lookup(watch, includeHistory: true)
        guard !Task.isCancelled, lookup == watch else { return }
        if let history = next.hashrateHistory, history.contains(where: { $0.hashrate != nil }) {
            reading?.hashrateHistory = history
        } else {
            trendUnavailable = true
        }
    }

    private func result(_ data: ProjectReading) -> some View {
        let bnt = project.id == "bnt"
        let xid = project.id == "xid"
        let primary = data.overviewMetrics(for: project)
        let allMetrics = (data.metrics ?? []).filter { $0.value != nil }
        let workers = (data.workers ?? []).filter { bnt ? BntWorkerState.matches($0.state, filter: bntFilter) : true }
        return VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 10) {
                HStack(alignment: .center) {
                    SectionHeading(title: entry.flatMap { $0.watch == lookup && !$0.name.isEmpty ? $0.name : nil } ?? "查询结果", detail: data.source?.trainingCopy)
                    if let lookup, data.status == "ok", !board.entries.contains(where: { $0.id == lookup.id }) {
                        Button { name = ""; naming = true } label: {
                            Image(systemName: "bookmark")
                                .frame(width: 44, height: 44)
                        }
                        .foregroundStyle(Theme.ink)
                        .accessibilityLabel("关注此地址")
                    }
                }
                if !primary.isEmpty {
                    DashboardGrid {
                        ForEach(Array(primary.enumerated()), id: \.offset) { _, metric in
                            VStack(alignment: .leading, spacing: 4) {
                                Text(metric.displayLabel).font(.caption).foregroundStyle(Theme.subdued)
                                Text(metric.detailSummary).font(.title3.weight(.semibold)).monospacedDigit()
                                    .lineLimit(1).minimumScaleFactor(0.62)
                                    .foregroundStyle(metric.isOffline ? Theme.warning : Theme.ink)
                                if let usd = metricUsdLine(metric) {
                                    Text(usd).font(.caption2).foregroundStyle(Theme.subdued)
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .accessibilityElement(children: .combine)
                        }
                    }
                    if let rollup = data.usdCaption(usdPerToken: usdPerToken) {
                        Text(rollup).font(.caption).foregroundStyle(Theme.subdued)
                    }
                }
                if project.id == "xds", loading {
                    ProgressView("正在核对完整区间…").font(.caption).controlSize(.small)
                } else if scanIncomplete {
                    Text("扫描未完成，保留上次区间").font(.caption).foregroundStyle(Theme.warning)
                }
                if let state = data.workerSummary {
                    Label(state, systemImage: "desktopcomputer")
                        .font(.caption.weight(.medium)).foregroundStyle(data.workerTint)
                }
                if data.isStale || primary.isEmpty || project.id == "xds", let message = data.message {
                    Text(message.trainingCopy).font(.caption).foregroundStyle(data.isStale ? Theme.warning : Theme.subdued)
                } else if let date = data.date {
                    Text("更新 \(AppFormat.time(date))")
                        .font(.caption2).foregroundStyle(Theme.subdued)
                }
            }
            .card(data.isStale ? .warning : .accent)
            #if DEBUG
            .task(id: data.date) {
                DetailQA.mark(data.status, labels: primary.map(\.label), deviceState: data.workerSummary, stale: data.isStale)
            }
            #endif

            if data.status == "ok" {
                VStack(alignment: .leading, spacing: 12) {
                    if let history = data.hashrateHistory, history.contains(where: { $0.hashrate != nil }) {
                        HashrateTrend(samples: history)
                    } else if bnt {
                        HStack {
                            Button(trendLoading ? "正在读取趋势…" : "24 小时算力趋势") {
                                Task { await loadTrend() }
                            }
                            .font(.subheadline.weight(.semibold))
                            .frame(minHeight: 44)
                            .contentShape(Rectangle())
                            .disabled(trendLoading || loading)
                            Spacer()
                            if trendUnavailable {
                                Text("暂无趋势").font(.caption).foregroundStyle(Theme.subdued)
                            }
                        }
                    }
                    if !allMetrics.isEmpty {
                        DashboardDisclosure("完整指标", detail: "\(allMetrics.count) 项") {
                            DashboardGrid {
                                ForEach(Array(allMetrics.enumerated()), id: \.offset) { _, metric in
                                    DashboardStat(title: metric.displayLabel, value: metric.display)
                                }
                            }
                        }
                    }
                    if let nock = data.nock, let metrics = nock.metrics, !metrics.isEmpty {
                        DashboardDisclosure("LuckyPool NOCK", detail: nock.source ?? "NOCK") {
                            DashboardGrid {
                                ForEach(Array(metrics.enumerated()), id: \.offset) { _, metric in
                                    DashboardStat(title: metric.displayLabel, value: metric.display)
                                }
                            }
                            if let note = nock.note {
                                Text(note.trainingCopy).font(.caption).foregroundStyle(Theme.warning)
                            }
                        }
                    }
                    if let reconcile = data.reconcile, !reconcile.accounts.isEmpty {
                        DashboardDisclosure("算力池对账", detail: "\(reconcile.accounts.count) 个来源") {
                        ForEach(reconcile.accounts) { row in
                            HStack {
                                Text(project.sources.first { $0.id == row.pool }?.name ?? row.pool)
                                    .font(.subheadline).lineLimit(1)
                                Spacer()
                                VStack(alignment: .trailing, spacing: 2) {
                                    if let paid = row.paid { Text("已付 \(paid.formatted(.number.precision(.fractionLength(0...4))))").font(.caption.monospacedDigit()) }
                                    if let unpaid = row.unpaid { Text("未付 \(unpaid.formatted(.number.precision(.fractionLength(0...4))))").font(.caption2).foregroundStyle(Theme.subdued).monospacedDigit() }
                                }
                            }
                        }
                        }
                    }
                    if let allWorkers = data.workers, !allWorkers.isEmpty {
                        DashboardDisclosure("Worker 状态", detail: "\(allWorkers.count) 台") {
                            if bnt, !(data.workers ?? []).isEmpty {
                                ScrollView(.horizontal, showsIndicators: false) {
                                    HStack(spacing: 8) {
                                        ForEach(BntWorkerFilter.allCases) { filter in
                                            let count = filter == .all
                                                ? (data.workers?.count ?? 0)
                                                : (data.workers?.filter { BntWorkerState.matches($0.state, filter: filter) }.count ?? 0)
                                            Button { bntFilter = filter } label: {
                                                Text("\(filter.label) \(count)")
                                                    .font(.caption.weight(.semibold))
                                                    .padding(.horizontal, 10).padding(.vertical, 6)
                                                    .background(bntFilter == filter ? Theme.accent.opacity(0.18) : Theme.elevated, in: Capsule())
                                            }
                                            .buttonStyle(.plain)
                                        }
                                    }
                                }
                            }
                            if workers.isEmpty {
                                Text("暂无匹配设备").font(.footnote).foregroundStyle(Theme.subdued)
                            }
                            ForEach(workers) { worker in
                                VStack(alignment: .leading, spacing: 6) {
                                    HStack {
                                        Text(worker.name).font(.subheadline.weight(.medium)).lineLimit(1)
                                        Spacer()
                                        if bnt {
                                            StatusPill(text: BntWorkerState.label(worker.state),
                                                       tint: BntWorkerState.tint(worker.state), showDot: false)
                                        } else if let online = worker.online {
                                            StatusPill(text: online ? "在线" : "离线", tint: online ? Theme.accent : Theme.warning, showDot: false)
                                        }
                                    }
                                    if let rate = worker.hashrate {
                                        Text(rate).font(.caption.monospacedDigit()).foregroundStyle(Theme.ink)
                                    }
                                    if xid {
                                        HStack(spacing: 8) {
                                            if let reported = worker.reportedHashrate { metaChip("报 \(reported)") }
                                            if let shares = worker.shares { metaChip("份额 \(shares)") }
                                        }
                                    }
                                    if bnt, let history = bntHistory?.samples {
                                        BntWorkerSparkline(samples: history, worker: worker.name)
                                    }
                                }.padding(.vertical, 2)
                            }
                        }
                    }
                    if let payouts = data.payouts, !payouts.isEmpty {
                        DashboardDisclosure("最近支付", detail: "\(payouts.count) 笔") {
                            ForEach(Array(payouts.enumerated()), id: \.offset) { _, payout in
                                HStack {
                                    Text(Date(timeIntervalSince1970: payout.at > 1_000_000_000_000 ? payout.at / 1000 : payout.at), format: .dateTime.month().day().hour().minute())
                                        .font(.caption).foregroundStyle(Theme.subdued)
                                    Spacer()
                                    Text("\(payout.amount.formatted(.number.precision(.fractionLength(0...8)))) \(payout.unit ?? "")")
                                        .font(.subheadline.weight(.semibold)).monospacedDigit()
                                }
                            }
                        }
                    }
                    if let records = data.records, !records.isEmpty {
                        DashboardDisclosure(project.id == "xds" ? "扫描区块" : "最近记录",
                                            detail: "\(records.count) 条") {
                            ForEach(records) { record in
                                HStack(alignment: .top) {
                                    Text(record.title).font(.subheadline.weight(.medium))
                                    Spacer(minLength: 8)
                                    Text(record.detail).font(.caption).foregroundStyle(Theme.subdued).multilineTextAlignment(.trailing)
                                }
                            }
                        }
                    }
                    if project.id == "xds", let before = data.scanBefore, before > 1 {
                        Button("继续往前查") { Task { await query(before: before) } }
                            .buttonStyle(MinimalSecondaryButtonStyle()).disabled(loading)
                    }
                    DashboardDisclosure("地址与关注") {
                        if let lookup, !loading {
                            CopyableAddressRow(label: "查询地址", value: lookup.address)
                            if board.websiteEntries.contains(where: { $0.id == lookup.id }) {
                                Label("网站已同步", systemImage: "icloud")
                                    .font(.footnote).foregroundStyle(Theme.accent)
                            } else {
                                Button {
                                    name = board.localEntries.first { $0.id == lookup.id }?.name ?? ""
                                    naming = true
                                } label: {
                                    Label(
                                        board.localEntries.contains { $0.id == lookup.id } ? "编辑关注名称" : "关注此地址",
                                        systemImage: board.localEntries.contains { $0.id == lookup.id } ? "bookmark.fill" : "bookmark"
                                    )
                                    .font(.subheadline.weight(.semibold))
                                }
                                .buttonStyle(MinimalSecondaryButtonStyle())
                            }
                        }
                        Button("换地址") { showLookup = true }
                            .buttonStyle(MinimalSecondaryButtonStyle())
                    }
                }.card()
            }
        }
    }

    private func loadQuotes() async {
        let quotes = await MonitorAPI.fetchQuotes(projects: [project.id])
        guard !Task.isCancelled else { return }
        quoteMap = quotes
        usdPerToken = MonitorAPI.usdPerToken(project: project.id, quotes: quotes)
    }

    private func metricUsdLine(_ metric: ProjectReading.Metric) -> String? {
        guard let usdPerToken, usdPerToken > 0, case .number(let value) = metric.value else { return nil }
        guard metric.label.contains("付") || metric.label.contains("收益") || metric.label.contains("待") else { return nil }
        return "≈ \(usdSuffix(NSDecimalNumber(decimal: value).doubleValue, usd: usdPerToken))"
    }

    private func usdSuffix(_ amount: Double, usd: Double) -> String {
        let value = amount * usd
        if value >= 0.01 || value == 0 { return String(format: "$%.2f", value) }
        return String(format: "$%.4f", value)
    }

    private func loadBrief() async {
        guard hasNetworkBrief, let origin = MobileEndpoint.origin else { return }
        readingNetwork = true
        defer { readingNetwork = false }
        var request = URLRequest(url: origin.appending(path: "/api/mobile/v1/network"), timeoutInterval: 24)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONEncoder().encode(["project": project.id])
        if let (data, response) = try? await URLSession.shared.data(for: request),
           (response as? HTTPURLResponse)?.statusCode == 200,
           let next = try? JSONDecoder().decode(ProjectBrief.self, from: data),
           !next.metrics.isEmpty || !(next.records ?? []).isEmpty || !(next.series ?? []).isEmpty {
            brief = next
        } else if project.id == "bnt", !Task.isCancelled,
                  let (data, response) = try? await URLSession.shared.data(from: URL(string: "https://bntpool.com/api/stats")!),
                  (response as? HTTPURLResponse)?.statusCode == 200,
                  let stats = try? JSONDecoder().decode(BntNetwork.self, from: data) {
            brief = ProjectBrief(bnt: stats)
        } else if !Task.isCancelled {
            brief = nil
        }
        #if DEBUG
        if brief == nil && !Task.isCancelled { DetailQA.mark("network-unavailable") }
        #endif
    }

    private func networkStrip(_ brief: ProjectBrief) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            if let note = brief.note {
                Text(note.trainingCopy).font(.caption).foregroundStyle(Theme.warning)
            }
            DashboardGrid {
                ForEach(Array(brief.metrics.prefix(2).enumerated()), id: \.offset) { _, metric in
                    DashboardStat(title: metric.displayLabel, value: metric.summaryValue, detail: metric.unit)
                }
            }
            if brief.metrics.count > 2 {
                DashboardDisclosure("更多网络指标") {
                    DashboardGrid {
                        ForEach(Array(brief.metrics.dropFirst(2).enumerated()), id: \.offset) { _, metric in
                            DashboardStat(title: metric.displayLabel, value: metric.display)
                        }
                    }
                }
            }
            if let series = brief.series, series.count >= 2 {
                DashboardDisclosure(project.id == "xid" ? "难度趋势" : "出块间隔") {
                    NetworkTrendChart(title: project.id == "xid" ? "难度趋势" : "出块间隔", points: series)
                }
            }
            if project.id == "quantus", let records = brief.records, !records.isEmpty {
                DashboardDisclosure("全网出块") {
                    ForEach(records.prefix(8)) { record in
                        HStack(alignment: .top) {
                            Text(record.title).font(.subheadline.weight(.medium))
                            Spacer(minLength: 8)
                            Text(record.detail).font(.caption).foregroundStyle(Theme.subdued).multilineTextAlignment(.trailing)
                        }
                    }
                }
            }
        }
        #if DEBUG
        .task {
            DetailQA.mark("network", labels: brief.metrics.prefix(2).map(\.label), stale: brief.note != nil)
        }
        #endif
    }

    private func bntSavedSummary(_ entries: [ProjectBoard.Entry]) -> some View {
        let byAddress = Dictionary(grouping: entries, by: \.watch.address)
        let readings = byAddress.compactMap { _, group in
            group.compactMap { board.reading(for: $0.id) }.first { $0.status == "ok" }
        }
        let workers = readings.flatMap { $0.workers ?? [] }
        let mining = workers.filter { $0.state == "mining" }.count
        let waiting = workers.filter { $0.state == "waiting" }.count
        let attention = workers.filter { $0.state == "stale" || $0.state == "unavailable" }.count
        let reward = readings.compactMap { $0.metricNumber(matching: ["近 24 小时已付", "近 24 小时收益"]) }
        let paid = readings.compactMap { $0.metricNumber(matching: ["矿池累计已付"]) }
        let balance = readings.compactMap { $0.metricNumber(matching: ["矿池待付"]) }
        let hashrates = readings.compactMap { $0.metricText(matching: ["算力"]) }
        let rewardSum = reward.reduce(0, +)
        let paidSum = paid.reduce(0, +)
        let balanceSum = balance.reduce(0, +)
        let bntUsd = MonitorAPI.usdPerToken(project: "bnt", quotes: quoteMap)
        let rewardUsd = bntUsd.map { usdSuffix(rewardSum, usd: $0) } ?? ""
        return LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
            summaryTile("地址", "\(byAddress.count) · \(readings.count)/\(byAddress.count) 有数据")
            summaryTile("Worker", "\(mining) 运行 / \(waiting) 待 / \(attention) 关注")
            summaryTile("近 24h 已付", reward.isEmpty ? "—" : "\(rewardSum.formatted(.number.precision(.fractionLength(0...4)))) BNT\(rewardUsd)")
            summaryTile("累计已付", paid.isEmpty ? "—" : "\(paidSum.formatted(.number.precision(.fractionLength(0...4)))) BNT")
            summaryTile("待付", balance.isEmpty ? "—" : "\(balanceSum.formatted(.number.precision(.fractionLength(0...4)))) BNT")
            summaryTile("算力样例", hashrates.first ?? "—")
        }
        .card(.accent)
    }

    private func summaryTile(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.caption).foregroundStyle(Theme.subdued)
            Text(value).font(.title3.weight(.semibold).monospacedDigit()).foregroundStyle(Theme.ink)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func metaChip(_ text: String) -> some View {
        Text(text).font(.caption2.monospacedDigit()).foregroundStyle(Theme.subdued)
            .padding(.horizontal, 7).padding(.vertical, 3)
            .background(Theme.elevated, in: Capsule())
    }

}

private struct HashrateTrend: View {
    let samples: [ProjectReading.HashrateSample]

    var body: some View {
        let maximum = samples.compactMap(\.hashrate).max() ?? 0
        let unit = maximum >= 1_000_000 ? "MH/s" : maximum >= 1_000 ? "kH/s" : "H/s"
        let scale: Double = maximum >= 1_000_000 ? 1_000_000 : maximum >= 1_000 ? 1_000 : 1
        let segments = samples.reduce(into: [[ProjectReading.HashrateSample]]()) { segments, sample in
            if segments.isEmpty || sample.hashrate == nil { segments.append([]) }
            if sample.hashrate != nil { segments[segments.count - 1].append(sample) }
        }
        VStack(alignment: .leading, spacing: 8) {
            SectionHeading(title: "近 24 小时算力", detail: unit)
            Chart {
                ForEach(Array(segments.enumerated()), id: \.offset) { offset, segment in
                    ForEach(segment, id: \.at) { sample in
                        if let rate = sample.hashrate {
                            let date = Date(timeIntervalSince1970: sample.at / 1000)
                            if segment.count == 1 {
                                PointMark(x: .value("时间", date), y: .value(unit, rate / scale))
                                    .foregroundStyle(Theme.accent)
                            } else {
                                AreaMark(x: .value("时间", date), y: .value(unit, rate / scale), series: .value("面积", offset))
                                    .interpolationMethod(.catmullRom)
                                    .foregroundStyle(
                                        LinearGradient(colors: [Theme.accent.opacity(0.28), Theme.accent.opacity(0.02)], startPoint: .top, endPoint: .bottom)
                                    )
                                LineMark(x: .value("时间", date), y: .value(unit, rate / scale), series: .value("区段", offset))
                                    .interpolationMethod(.catmullRom)
                                    .lineStyle(StrokeStyle(lineWidth: 2, lineCap: .round))
                                    .foregroundStyle(Theme.accent)
                            }
                        }
                    }
                }
            }
            .chartYAxis {
                AxisMarks(position: .trailing) {
                    AxisGridLine(stroke: StrokeStyle(lineWidth: 0.6, dash: [3, 3])).foregroundStyle(Theme.lineStrong)
                    AxisValueLabel().foregroundStyle(Theme.subdued).font(.caption2)
                }
            }
            .chartXAxis {
                AxisMarks {
                    AxisValueLabel().foregroundStyle(Theme.subdued).font(.caption2)
                }
            }
            .frame(height: 150)
        }
    }
}

struct ProjectAddressList: View {
    let project: MonitorProject
    let board: ProjectBoard
    var account: MobileAccount? = nil

    private var entries: [ProjectBoard.Entry] {
        board.entries.filter { $0.watch.project == project.id }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                SectionHeading(title: "我的关注", detail: "\(entries.count) 个")
                ForEach(entries) { entry in
                    NavigationLink {
                        ProjectDetail(project: project, board: board, account: account, entry: entry)
                    } label: {
                        ProjectWatchCard(entry: entry, project: project, reading: board.reading(for: entry.id))
                    }.buttonStyle(.plain)
                }
                NavigationLink {
                    ProjectDetail(project: project, board: board, account: account)
                } label: {
                    Label("查询其他公开地址", systemImage: "plus").frame(maxWidth: .infinity)
                }.buttonStyle(MinimalSecondaryButtonStyle())
            }.padding(20)
        }
        .background(Theme.background)
        .navigationTitle(project.name)
        .navigationBarTitleDisplayMode(.inline)
    }
}


struct ProjectWatchCard: View {
    let entry: ProjectBoard.Entry
    let project: MonitorProject
    let reading: ProjectReading?

    var body: some View {
        let metrics = reading?.overviewMetrics(for: project) ?? []
        VStack(alignment: .leading, spacing: 9) {
            HStack {
                let short = "\(entry.watch.address.prefix(8))…\(entry.watch.address.suffix(4))"
                Text(entry.name.isEmpty ? short : entry.name)
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink).lineLimit(1)
                Spacer()
                Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Theme.subdued)
            }
            if let reading, let state = reading.workerSummary { Text(state).font(.caption).foregroundStyle(reading.workerTint) }
            if metrics.isEmpty {
                Text((reading?.message ?? "等待数据").trainingCopy)
                    .font(.footnote).foregroundStyle(Theme.subdued)
            } else {
                DashboardGrid {
                    ForEach(Array(metrics.enumerated()), id: \.offset) { _, metric in
                        ReadingValue(metric: metric, stale: reading?.isStale == true, compact: true)
                    }
                }
            }
        }.card()
    }
}


#if DEBUG
@MainActor enum DetailQA {
    private static var startTime: TimeInterval?
    private static var currentProject: String?
    private static let file = URL.documentsDirectory.appending(path: "detail-qa.json")

    static func start(_ project: String) {
        guard ProcessInfo.processInfo.arguments.contains("-IOTADetailQA"), startTime == nil else { return }
        currentProject = project
        startTime = ProcessInfo.processInfo.systemUptime
        try? FileManager.default.removeItem(at: file)
    }

    static func mark(_ status: String, labels: [String] = [], deviceState: String? = nil, stale: Bool = false) {
        guard let startTime, let currentProject else { return }
        var events = (try? Data(contentsOf: file)).flatMap { try? JSONSerialization.jsonObject(with: $0) as? [[String: Any]] } ?? []
        guard !events.contains(where: { $0["status"] as? String == status }) else { return }
        var event: [String: Any] = ["project": currentProject, "status": status, "labels": labels, "stale": stale,
                                    "ms": Int((ProcessInfo.processInfo.systemUptime - startTime) * 1000)]
        if let deviceState { event["device_state"] = deviceState }
        events.append(event)
        try? JSONSerialization.data(withJSONObject: events).write(to: file, options: .atomic)
    }
}
#endif
