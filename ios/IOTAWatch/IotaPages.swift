import Charts
import SwiftUI

struct MinerPage: View {
    enum Panel: String, CaseIterable, Identifiable {
        case status = "运行"
        case history = "训练"
        case rewards = "收益"
        case check = "排查"
        var id: String { rawValue }
    }

    let miner: SavedMiner
    let isSaved: Bool
    let save: (SavedMiner) -> Void
    let fromWebsite: Bool
    @State private var panel = Panel.status
    @State private var status: OfficialMiner?
    @State private var missing = false
    @State private var statusFailed = false
    @State private var loadingStatus = true
    @State private var points: [TrainingPoint] = []
    @State private var loadingHistory = false
    @State private var historyFailed = false

    var body: some View {
        VStack(spacing: 0) {
            Picker("内容", selection: $panel) {
                ForEach(Panel.allCases) { Text($0.rawValue).tag($0) }
            }
            .pickerStyle(.segmented)
            .padding(.horizontal, 16)
            .padding(.top, 8)
            switch panel {
            case .status: statusPage
            case .history: historyPage
            case .rewards:
                RewardsView(miner: miner, isSaved: isSaved, save: save, fromWebsite: fromWebsite)
            case .check: checkPage
            }
        }
        .background(Theme.background)
        .navigationTitle(miner.name.isEmpty ? "IOTA 设备" : miner.name)
        .navigationBarTitleDisplayMode(.inline)
        .task { await loadStatus() }
    }

    private var statusPage: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if loadingStatus && status == nil {
                    SkeletonCard(lines: 3)
                } else if let status {
                    if statusFailed {
                        Label("更新失败，显示上次官方采样", systemImage: "exclamationmark.triangle.fill")
                            .font(.caption)
                            .foregroundStyle(Theme.warning)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            StatusPill(text: status.isActive ? "活跃" : "未活跃", tint: status.isActive ? Theme.accent : Theme.warning)
                            Spacer()
                            Text("官方采样 \(AppFormat.monthDayTime(status.sampledAt))")
                                .font(.caption).foregroundStyle(Theme.subdued)
                        }
                        DashboardGrid {
                            DashboardStat(title: "训练吞吐", value: AppFormat.compact(status.throughputPerHour), detail: "tokens/h", accent: true)
                            DashboardStat(title: "激活处理量", value: status.activationCount.formatted(.number.precision(.fractionLength(0))))
                        }
                    }.card(.accent)
                    DashboardDisclosure("训练任务与地址") {
                        line("训练任务", status.runId ?? "—")
                        line("模型分区", "第 \(Int(status.layer) + 1) 段（L\(Int(status.layer))）")
                        line("位置", [status.locationName, status.locationCountry].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " "))
                        line("训练吞吐", "\(status.throughputPerHour.formatted()) tokens/h")
                        line("注册时间", AppFormat.date(Date(timeIntervalSince1970: status.registrationTime)))
                        Divider().overlay(Theme.line)
                        CopyableAddressRow(label: "Miner ID", value: status.hotkey)
                        CopyableAddressRow(label: "Coldkey", value: status.coldkey)
                    }.card()
                } else if statusFailed {
                    InlineErrorCard(message: "暂时读不到官方轮次", retryTitle: "重试") {
                        Task { await loadStatus(forceRefresh: true) }
                    }
                } else if missing {
                    EmptyStateCard(
                        title: "当前轮次未找到该节点",
                        message: "刚启动训练时需要等下一次采样；历史收益和累计记账仍可查看。",
                        icon: "clock"
                    )
                }
            }.padding(16)
        }
        .refreshable {
            await loadStatus(forceRefresh: true)
            await loadHistory()
        }
    }

    private var historyPage: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                if (loadingHistory || loadingStatus) && points.isEmpty {
                    SkeletonCard(lines: 4)
                } else if historyFailed && points.isEmpty {
                    InlineErrorCard(message: "训练记录读取失败", retryTitle: "重试") {
                        Task { await loadHistory() }
                    }
                } else if points.isEmpty {
                    EmptyStateCard(
                        title: status?.runId == nil ? "暂无训练轮次" : "近 7 天无训练记录",
                        message: "有本机训练采样后会显示吞吐趋势和记录。",
                        icon: "chart.xyaxis.line"
                    )
                } else {
                    if historyFailed {
                        Label("更新失败，显示上次训练记录", systemImage: "exclamationmark.triangle.fill")
                            .font(.caption)
                            .foregroundStyle(Theme.warning)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    Chart(points.prefix(40).reversed()) { point in
                        if let throughput = point.throughput {
                            LineMark(x: .value("轮次", point.epoch), y: .value("tokens/h", throughput * 3600))
                                .foregroundStyle(Theme.accent)
                        }
                    }
                    .chartXScale(domain: .automatic(includesZero: false))
                    .chartYAxis {
                        AxisMarks { tick in
                            AxisGridLine()
                            AxisValueLabel {
                                if let rate = tick.as(Double.self) {
                                    Text(AppFormat.compact(rate, fraction: 0...1))
                                }
                            }
                        }
                    }
                    .frame(height: 160)
                    .card()
                    DashboardDisclosure("训练记录", detail: "最近 \(min(points.count, 30)) 条") {
                        ForEach(points.prefix(30)) { point in
                            VStack(alignment: .leading, spacing: 6) {
                                HStack {
                                    Text("Epoch \(point.epoch)").font(.subheadline.weight(.semibold))
                                    Spacer()
                                    if let rank = point.rank, let participants = point.participants {
                                        Text("排名 \(Int(rank)) / \(Int(participants))")
                                            .font(.caption).foregroundStyle(Theme.subdued)
                                    }
                                }
                                HStack {
                                    if let tokens = point.tokens { Text("Token \(tokens.formatted(.number.precision(.fractionLength(0))))") }
                                    if let contribution = point.contribution { Text("贡献 \(contribution.formatted(.number.precision(.fractionLength(1))))%") }
                                    if let throughput = point.throughput { Text("\((throughput * 3600).formatted(.number.precision(.fractionLength(0...1)))) tokens/h") }
                                }
                                .font(.caption).foregroundStyle(Theme.subdued)
                            }
                        }
                    }.card()
                }
            }.padding(16)
        }
        .task(id: status?.runId) { await loadHistory() }
        .refreshable { await loadStatus(forceRefresh: true); await loadHistory() }
    }

    private var checkPage: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if loadingStatus {
                    LoadingCard(text: "读取采样中…")
                } else if findings.isEmpty {
                    EmptyStateCard(title: "暂未发现异常", message: "已检查官方采样，当前没有需要处理的项。", icon: "checkmark.circle")
                } else {
                    ForEach(findings) { finding in
                        VStack(alignment: .leading, spacing: 8) {
                            Label(finding.title, systemImage: finding.warn ? "exclamationmark.triangle.fill" : "checkmark.circle.fill")
                                .font(.headline)
                                .foregroundStyle(finding.warn ? Theme.warning : Theme.accent)
                            Text(finding.detail).font(.subheadline).foregroundStyle(Theme.subdued)
                        }.card()
                    }
                }
            }.padding(16)
        }
    }

    private var findings: [Finding] {
        if statusFailed { return [.init(title: "无法确认训练状态", detail: "请在运行页下拉刷新重试。", warn: true)] }
        guard let status else {
            return [.init(title: "名单中没有该 Miner ID", detail: "刚启动训练？请等下一次采样。", warn: true)]
        }
        var notes = [Finding]()
        let age = Date().timeIntervalSince(status.sampledAt)
        if age > 15 * 60 {
            notes.append(.init(title: "采样已超过 15 分钟", detail: "上次采样 \(AppFormat.time(status.sampledAt))，请核对设备心跳。", warn: true))
        }
        if !status.isActive {
            notes.append(.init(title: "官方标记为未活跃", detail: "请检查本机训练程序和采样时间。", warn: true))
        }
        if status.throughput <= 0 {
            notes.append(.init(title: "最近采样吞吐为 0", detail: "单次为零不能判定停机，请对比上轮。", warn: true))
        }
        if notes.isEmpty {
            notes.append(.init(title: "官方采样正常", detail: "\(status.runId ?? "当前任务") · 活跃 · \(Int(age / 60)) 分钟前", warn: false))
        }
        return notes
    }

    private func line(_ title: String, _ value: String) -> some View {
        HStack(alignment: .top) {
            Text(title).foregroundStyle(Theme.subdued)
            Spacer()
            Text(value.isEmpty ? "—" : value).multilineTextAlignment(.trailing).foregroundStyle(Theme.ink)
        }.font(.subheadline)
    }

    private func loadStatus(forceRefresh: Bool = false) async {
        guard !loadingStatus else { return }
        loadingStatus = true
        defer { loadingStatus = false }
        guard let runs = try? await MonitorAPI.activeRuns() else {
            if !Task.isCancelled { statusFailed = true }
            return
        }
        let result = await MonitorAPI.locate([miner.id], in: runs, forceRefresh: forceRefresh)
        let found = result.matches[miner.id]
        guard !Task.isCancelled else { return }
        if let found {
            status = found
            missing = false
            statusFailed = false
        } else if result.complete {
            status = nil
            missing = true
            statusFailed = false
        } else {
            // Keep the last known sample on a partial failure instead of clearing it.
            missing = false
            statusFailed = true
        }
    }

    private func loadHistory() async {
        guard let runID = status?.runId else {
            points = []
            historyFailed = false
            return
        }
        loadingHistory = true
        defer { loadingHistory = false }
        let next = await MonitorAPI.training(runID: runID, hotkey: miner.id)
        guard !Task.isCancelled else { return }
        if let next {
            points = next
            historyFailed = false
        } else {
            historyFailed = true
        }
    }
}

private struct Finding: Identifiable {
    let title: String
    let detail: String
    let warn: Bool
    var id: String { title }
}

struct RunPage: View {
    let run: TrainingRun
    let capacity: RunCapacity?
    @State private var loadedCapacity: RunCapacity?
    let save: (SavedMiner) -> Void
    @State private var listFailed = false
    @State private var miners: [OfficialMiner] = []
    @State private var progress: RunProgress?
    @State private var loading = true
    @State private var query = ""

    private var shown: [OfficialMiner] {
        let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return Array(miners.prefix(80)) }
        return miners.filter { $0.hotkey.localizedCaseInsensitiveContains(trimmed) || ($0.locationCountry ?? "").localizedCaseInsensitiveContains(trimmed) }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 10) {
                    Text(run.name.isEmpty ? run.id : run.name).font(.title3.bold())
                    if let metadata = run.metadata {
                        let model = [metadata.modelName, metadata.modelSize].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
                        if !model.isEmpty { Text(model).font(.subheadline).foregroundStyle(Theme.subdued) }
                        if let description = metadata.description, !description.isEmpty {
                            DashboardDisclosure("模型说明") { Text(description).font(.footnote).foregroundStyle(Theme.subdued) }
                        }
                    }
                    DashboardGrid {
                        let capacity = capacity ?? loadedCapacity
                        DashboardStat(title: "剩余名额", value: capacity.map { "\($0.remaining)" } ?? "—", accent: capacity != nil)
                        DashboardStat(title: "活跃 / 容量", value: capacity.map { "\($0.active) / \($0.maximum)" } ?? "—")
                    }
                }.card(.accent)
                if let progress {
                    VStack(alignment: .leading, spacing: 10) {
                        SectionHeading(title: "训练进度")
                        DashboardGrid {
                            DashboardStat(title: "激活量", value: progress.activationCount.formatted(.number.precision(.fractionLength(0))),
                                          detail: "目标 \(progress.totalActivations.formatted(.number.precision(.fractionLength(0))))")
                            DashboardStat(title: "Token", value: progress.tokenCount.formatted(.number.precision(.fractionLength(0))),
                                          detail: "目标 \(progress.totalTokens.formatted(.number.precision(.fractionLength(0))))")
                        }
                        if let loss = progress.loss { line("Loss", loss.formatted(.number.precision(.fractionLength(0...4)))) }
                    }.card()
                }
                if loading {
                    SkeletonCard(lines: 3)
                } else if listFailed {
                    InlineErrorCard(message: "节点列表读取失败", retryTitle: "重新读取") {
                        Task { await reloadRun() }
                    }
                } else {
                    AddressInputField(placeholder: "在本轮中搜索 Miner ID", text: $query, accessibilityID: "runMinerSearch")
                    Text(query.isEmpty ? "吞吐前 \(shown.count) 台 / 共 \(miners.count) 台" : "\(shown.count) 条匹配")
                        .font(.caption).foregroundStyle(Theme.subdued)
                    ForEach(shown) { miner in
                        NavigationLink {
                            MinerPage(miner: SavedMiner(id: miner.hotkey, name: ""), isSaved: false, save: save, fromWebsite: false)
                        } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(miner.hotkey).font(.caption.monospaced()).lineLimit(1).truncationMode(.middle).foregroundStyle(Theme.ink)
                                    Text("L\(Int(miner.layer)) · \(miner.throughputPerHour.formatted(.number.precision(.fractionLength(0...1)))) tokens/h")
                                        .font(.caption).foregroundStyle(Theme.subdued)
                                }
                                Spacer()
                                StatusPill(text: miner.isActive ? "活跃" : "未活跃", tint: miner.isActive ? Theme.accent : Theme.warning)
                            }.card()
                        }.buttonStyle(.plain)
                    }
                }
            }.padding(16)
        }
        .background(Theme.background)
        .navigationTitle("训练轮次")
        .navigationBarTitleDisplayMode(.inline)
        .refreshable {
            await reloadRun()
            await refreshProgress()
        }
        .task {
            if capacity == nil { loadedCapacity = await MonitorAPI.runCapacities()[run.id] }
        }
        .task {
            async let current: Void = refreshProgress()
            let next = await MonitorAPI.miners(on: run.id)?.sorted { $0.throughput > $1.throughput }
            if !Task.isCancelled {
                listFailed = next == nil
                miners = next ?? []
                loading = false
            }
            await current
        }
    }

    private func reloadRun() async {
        loading = true
        listFailed = false
        let next = await MonitorAPI.miners(on: run.id, forceRefresh: true)?.sorted { $0.throughput > $1.throughput }
        if !Task.isCancelled {
            listFailed = next == nil
            miners = next ?? []
            loading = false
        }
    }

    private func refreshProgress() async {
        let next = await MonitorAPI.progress(on: run.id)
        if !Task.isCancelled { progress = next }
    }

    private func line(_ title: String, _ value: String) -> some View {
        HStack {
            Text(title).foregroundStyle(Theme.subdued)
            Spacer()
            Text(value).foregroundStyle(Theme.ink).monospacedDigit()
        }.font(.subheadline)
    }
}
