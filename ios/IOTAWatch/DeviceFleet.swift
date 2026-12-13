import SwiftUI

enum AgentOpsAction: String, CaseIterable, Identifiable, Encodable {
    case restart, start, stop, update

    var id: String { rawValue }

    var label: String {
        switch self {
        case .start: "启动 IOTA"
        case .stop: "停止 IOTA"
        case .restart: "重启 IOTA"
        case .update: "更新 Agent"
        }
    }

    var batchLabel: String {
        switch self {
        case .start: "批量启动 IOTA"
        case .stop: "批量停止 IOTA"
        case .restart: "批量重启 IOTA"
        case .update: "批量更新 Agent"
        }
    }

    var warning: String {
        switch self {
        case .start: "将在所选设备启动 IOTA，设备仍可能需要排队。"
        case .stop: "停止 IOTA 时也会关闭自动恢复。"
        case .restart: "重启会中断当前训练，也可能改变排队位置。"
        case .update: "更新时 IOTA 训练会继续，BNT 闲时挖矿可能短暂停止。"
        }
    }

    var icon: String {
        switch self {
        case .start: "play.fill"
        case .stop: "stop.fill"
        case .restart: "arrow.clockwise"
        case .update: "arrow.down.circle"
        }
    }

    var isDestructive: Bool { self == .stop }
}

struct MobileFleetResponse: Decodable {
    let plan: String
    let projectDeviceLimit: Int
    let serverTime: Double
    let devices: [FleetDeviceItem]
    let batches: [FleetBatch]
}

struct MobileBatchResponse: Decodable {
    let serverTime: Double
    let batches: [FleetBatch]
}

struct FleetDeviceItem: Decodable, Identifiable, Hashable {
    struct Binding: Decodable, Identifiable, Hashable {
        let id: String
        let project: String
        let identifier: String
        let pool: String?
        let worker: String
    }

    let id: String
    let name: String
    let hardware: String
    let bindings: [Binding]
    let agent: FleetAgentState?

    var needsAttention: Bool { agent?.needsAttention == true }
    var isOnline: Bool { agent?.online == true }
    var canControlNow: Bool { agent?.online == true && agent?.canControl == true && agent?.pending == nil }
    var canUpdateNow: Bool { agent?.online == true && agent?.canUpdate == true && agent?.pending == nil }
}

struct FleetAgentState: Decodable, Hashable {
    struct PendingCommand: Decodable, Hashable {
        let id: String
        let action: String
        let status: String
    }

    struct LatestCommand: Decodable, Hashable {
        let action: String
        let status: String
        let createdAt: String
    }

    struct TodayWindow: Decodable, Hashable {
        let firstAt: String
        let lastAt: String
    }

    struct GPU: Decodable, Hashable, Identifiable {
        let index: Int
        let name: String
        let utilization: Double?
        let memoryUsedMb: Double?
        let memoryTotalMb: Double?
        let temperature: Double?
        let powerWatts: Double?
        var id: Int { index }
    }

    struct IdleState: Decodable, Hashable {
        let state: String
        let hashrate: Double?
    }

    struct MinerObservation: Decodable, Hashable, Identifiable {
        let project: String
        let software: String
        let status: String
        let hashrate: Double?
        let rateUnit: String
        let accepted: Int?
        let rejected: Int?
        var id: String { "\(project):\(software)" }
    }

    let online: Bool
    let lastSeen: String?
    let snapshotAt: String?
    let phase: String
    let needsAttention: Bool
    let reasonCode: String?
    let reasonText: String?
    let appRunning: Bool?
    let workerRunning: Bool?
    let queuePosition: Int?
    let trainingPhase: String?
    let trainingStatus: String?
    let iotaTrainingToday: TodayWindow?
    let appCpu: Double?
    let processMemoryMb: Double?
    let load: Double?
    let version: String?
    let platform: String?
    let monitorOnly: Bool
    let canControl: Bool
    let canUpdate: Bool
    let updateAvailable: Bool
    let latestVersion: String
    let recovery: String
    let recoveryEnabled: Bool
    let pending: PendingCommand?
    let latestCommand: LatestCommand?
    let gpus: [GPU]
    let idleBnt: IdleState?
    let idleXds: IdleState?
    let miners: [MinerObservation]

    var phaseTitle: String {
        switch phase {
        case "working": "正在训练"
        case "uploading": "上传权重"
        case "merging": "合并分区"
        case "queued": queuePosition.map { "排队中 #\($0)" } ?? "排队中"
        case "preparing": "准备中"
        case "running": "进程运行中"
        case "waiting": "等待任务"
        case "workerStopped": "训练未运行"
        case "stopped": "已停止"
        case "blocked": "训练受阻"
        case "offline": "Agent 离线"
        default: "状态待确认"
        }
    }

    var phaseDetail: String {
        switch phase {
        case "working": "已检测到本机实际训练计算，不等同于收益已到账。"
        case "uploading": "正在上传训练权重。"
        case "merging": "正在合并训练分区。"
        case "queued": "进程运行中，正在等待训练层名额。"
        case "preparing": reasonText ?? "正在初始化或等待重新分配。"
        case "running": "进程已启动，训练待确认。"
        case "waiting": "程序已打开，当前等待训练任务。"
        case "workerStopped": "IOTA 应用已打开，但训练进程未运行。"
        case "stopped": "IOTA 应用与训练进程均未运行。"
        case "blocked": reasonText ?? "检测到异常状态，建议检查或重启。"
        case "offline": "超过 60 秒未收到 Agent 心跳。"
        default: "暂未读取到完整状态。"
        }
    }

    var phaseTint: Color {
        switch phase {
        case "working", "uploading", "merging", "queued": Theme.accent
        case "offline", "stopped", "workerStopped", "blocked": Theme.warning
        case "running": Theme.ink
        default: Theme.subdued
        }
    }

    var lastSeenDate: Date? { FleetDate.parse(lastSeen) }
}

struct FleetBatch: Decodable, Identifiable, Hashable {
    struct Item: Decodable, Identifiable, Hashable {
        let deviceId: String
        let name: String
        let disposition: String
        let status: String?
        let state: String
        let finishedAt: String?
        var id: String { deviceId }

        var isInFlight: Bool {
            ["queued", "claimed", "noHeartbeat", "verifying", "verifyingStop"].contains(state)
        }

        var stateLabel: String {
            switch state {
            case "queued": "等待设备执行"
            case "claimed": "设备正在执行"
            case "noHeartbeat": "指令已执行，等待设备上报"
            case "verifying": "IOTA 已启动，等待训练开始"
            case "verifyingStop": "正在确认训练已停止"
            case "running": "程序已打开，还不能确定是否在训练"
            case "working": "正在训练或提交结果"
            case "waiting": "排队中"
            case "stopped": "已停止"
            case "stopUnconfirmed": "仍显示训练在运行，请检查这台 Mac"
            case "workerStopped": "应用已启动，训练没有运行"
            case "updated": "已更新 Agent"
            case "upToDate": "已是最新版"
            case "manualUpdate": "需手动安装新版"
            case "offline": "离线，已跳过"
            case "busy": "已有操作进行中"
            case "unavailable": "设备或记录已不可用"
            case "failed": "执行失败，请检查设备"
            case "expired": "未完成或已过期，请核对设备"
            default: state
            }
        }

        var stateTint: Color {
            switch state {
            case "working", "waiting", "stopped", "updated", "upToDate": Theme.accent
            case "failed", "expired", "stopUnconfirmed", "workerStopped", "offline", "manualUpdate": Theme.warning
            default: Theme.subdued
            }
        }
    }

    let id: String
    let action: String
    let createdAt: String
    let items: [Item]

    var actionLabel: String {
        AgentOpsAction(rawValue: action)?.label ?? action
    }

    var createdDate: Date? { FleetDate.parse(createdAt) }
    var hasInFlight: Bool { items.contains(where: \.isInFlight) }
}

enum FleetDate {
    private static let withFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()

    private static let basic: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime]
        return f
    }()

    static func parse(_ value: String?) -> Date? {
        guard let value, !value.isEmpty else { return nil }
        return withFraction.date(from: value) ?? basic.date(from: value)
    }

    static func relative(_ date: Date?) -> String {
        guard let date else { return "暂无上报" }
        let seconds = max(0, Int(Date.now.timeIntervalSince(date)))
        if seconds < 60 { return "\(seconds) 秒前" }
        if seconds < 3600 { return "\(seconds / 60) 分钟前" }
        if seconds < 86400 { return "\(seconds / 3600) 小时前" }
        return date.formatted(date: .abbreviated, time: .shortened)
    }
}

enum DeviceFilter: String, CaseIterable, Identifiable {
    case all, online, attention, running, queued, stopped, unpaired

    var id: String { rawValue }

    var title: String {
        switch self {
        case .all: "全部"
        case .online: "在线"
        case .attention: "需处理"
        case .running: "运行中"
        case .queued: "排队中"
        case .stopped: "离线/停止"
        case .unpaired: "未配对"
        }
    }
}

@MainActor @Observable
final class DeviceFleetStore {
    struct PendingRequest {
        let id: String
        let deviceIds: [String]
        let action: AgentOpsAction
    }

    private(set) var plan = "free"
    static let freeProjectLimit = 3
    private(set) var projectDeviceLimit = DeviceFleetStore.freeProjectLimit
    private(set) var devices: [FleetDeviceItem] = []
    private(set) var batches: [FleetBatch] = []
    private(set) var loading = false
    private(set) var loaded = false
    private(set) var errorMessage: String?
    private(set) var submitting = false
    private(set) var actionNotice: String?
    private(set) var actionError: String?
    private(set) var proRequiredPrompt = false
    private(set) var pendingRequest: PendingRequest?
    var filter: DeviceFilter = .all

    private var owner: UUID?

    var attentionDevices: [FleetDeviceItem] { devices.filter(\.needsAttention) }

    func agent(forIotaMiner hotkey: String) -> FleetAgentState? {
        for device in devices where device.bindings.contains(where: { $0.project == "iota" && $0.identifier == hotkey }) {
            if let agent = device.agent { return agent }
        }
        return nil
    }

    func pairedDeviceName(forIotaMiner hotkey: String) -> String? {
        for device in devices where device.bindings.contains(where: { $0.project == "iota" && $0.identifier == hotkey }) {
            return device.name
        }
        return nil
    }

    func attentionIotaMiners(in minerIDs: Set<String>) -> [FleetDeviceItem] {
        devices.filter { device in
            device.needsAttention &&
            device.bindings.contains(where: { $0.project == "iota" && minerIDs.contains($0.identifier) })
        }
    }
    var onlineCount: Int { devices.filter(\.isOnline).count }
    var runningCount: Int {
        devices.filter {
            guard let phase = $0.agent?.phase else { return false }
            return ["working", "uploading", "merging", "running", "waiting", "preparing"].contains(phase)
        }.count
    }
    var pairedCount: Int { devices.filter { $0.agent != nil }.count }
    var controllableOnlineDevices: [FleetDeviceItem] { devices.filter(\.canControlNow) }
    var updatableOnlineDevices: [FleetDeviceItem] { devices.filter(\.canUpdateNow) }
    var hasInFlightOps: Bool {
        batches.contains(where: \.hasInFlight) || devices.contains { $0.agent?.pending != nil }
    }

    func reset() {
        owner = nil
        plan = "free"
        projectDeviceLimit = Self.freeProjectLimit
        devices = []
        batches = []
        loading = false
        loaded = false
        errorMessage = nil
        submitting = false
        actionNotice = nil
        actionError = nil
        proRequiredPrompt = false
        pendingRequest = nil
        filter = .all
    }

    func refresh(using account: MobileAccount) async {
        guard let accountID = account.accountID else {
            reset()
            return
        }
        if owner != accountID {
            reset()
            owner = accountID
        }
        guard !loading else { return }
        loading = true
        defer { loading = false }
        do {
            let response: MobileFleetResponse = try await account.authenticatedGet("devices")
            guard account.accountID == accountID else { return }
            plan = response.plan
            projectDeviceLimit = response.projectDeviceLimit
            devices = response.devices
            batches = response.batches
            loaded = true
            errorMessage = nil
        } catch {
            if account.accountID == accountID {
                errorMessage = "暂时读不到设备状态，下拉重试。"
            }
        }
    }

    func submit(action: AgentOpsAction, deviceIds: [String], using account: MobileAccount) async -> Bool {
        let targets = Array(Set(deviceIds)).sorted()
        guard !submitting, !targets.isEmpty, let accountID = account.accountID else { return false }
        submitting = true
        actionNotice = nil
        actionError = nil
        proRequiredPrompt = false
        defer { submitting = false }

        let request: PendingRequest
        if let existing = pendingRequest, existing.action == action, existing.deviceIds == targets {
            request = existing
        } else {
            request = PendingRequest(id: UUID().uuidString.lowercased(), deviceIds: targets, action: action)
            pendingRequest = request
        }

        struct Payload: Encodable {
            let id: String
            let deviceIds: [String]
            let action: String
        }

        do {
            let reply: MobileBatchResponse = try await account.authenticatedPost(
                "devices/batch",
                payload: Payload(id: request.id, deviceIds: request.deviceIds, action: request.action.rawValue)
            )
            guard account.accountID == accountID else { return false }
            batches = reply.batches
            pendingRequest = nil
            actionNotice = "操作已提交，下方将逐台跟踪执行与恢复状态。"
            await refresh(using: account)
            return true
        } catch AccountError.request(403, let code) where code == "pro_required" {
            pendingRequest = nil
            proRequiredPrompt = true
            actionError = "多台批量操作与远程更新 Agent 需要 Pro 权益，单台启动、停止和重启免费。"
            return false
        } catch AccountError.request(409, _) {
            pendingRequest = nil
            actionError = "上一项请求已冲突，请刷新设备状态后再试。"
            await refresh(using: account)
            return false
        } catch {
            actionError = "暂未收到结果，可再次核对同一请求，避免重复执行。"
            return false
        }
    }

    func retryPending(using account: MobileAccount) async {
        guard let pending = pendingRequest else { return }
        _ = await submit(action: pending.action, deviceIds: pending.deviceIds, using: account)
    }

    func dismissPending() {
        pendingRequest = nil
        actionError = nil
    }

    func filteredDevices() -> [FleetDeviceItem] {
        let sorted = devices.sorted { lhs, rhs in
            if lhs.needsAttention != rhs.needsAttention { return lhs.needsAttention }
            if lhs.isOnline != rhs.isOnline { return lhs.isOnline }
            return lhs.name.localizedCaseInsensitiveCompare(rhs.name) == .orderedAscending
        }
        return sorted.filter { device in
            switch filter {
            case .all: return true
            case .online: return device.isOnline
            case .attention: return device.needsAttention
            case .running:
                guard let phase = device.agent?.phase else { return false }
                return ["working", "uploading", "merging", "running", "waiting", "preparing"].contains(phase)
            case .queued: return device.agent?.phase == "queued"
            case .stopped:
                guard let phase = device.agent?.phase else { return false }
                return ["offline", "stopped", "workerStopped", "blocked"].contains(phase)
            case .unpaired: return device.agent == nil
            }
        }
    }

    func latestBatchItem(for deviceId: String) -> (batch: FleetBatch, item: FleetBatch.Item)? {
        for batch in batches {
            if let item = batch.items.first(where: { $0.deviceId == deviceId }) {
                return (batch, item)
            }
        }
        return nil
    }
}

struct DevicesView: View {
    let store: DeviceFleetStore
    let account: MobileAccount
    let openAccount: () -> Void
    @State private var showingBatch = false
    @State private var showEarlierBatches = false
    @State private var quickConfirm: (device: FleetDeviceItem, action: AgentOpsAction)?
    @State private var refreshTick = 0

    var body: some View {
        ZStack {
            AmbientBackdrop(tint: store.attentionDevices.isEmpty ? Theme.accent : Theme.warning)
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    header
                    if account.accountID == nil {
                        signedOutCard
                    } else {
                        if let error = store.errorMessage {
                            Text(error).font(.footnote).foregroundStyle(Theme.warning).card(.warning)
                        }
                        if let notice = store.actionNotice {
                            Text(notice).font(.footnote).foregroundStyle(Theme.accent).card(.accent)
                        }
                        if let actionError = store.actionError {
                            VStack(alignment: .leading, spacing: 10) {
                                Text(actionError).font(.footnote).foregroundStyle(Theme.warning)
                                HStack(spacing: 12) {
                                    if store.pendingRequest != nil {
                                        Button("重新核对") { Task { await store.retryPending(using: account) } }
                                            .buttonStyle(.borderedProminent).foregroundStyle(Theme.background)
                                        Button("取消") { store.dismissPending() }.buttonStyle(.bordered)
                                    }
                                    if store.proRequiredPrompt {
                                        Button("查看 Pro") { openAccount() }.buttonStyle(.borderedProminent).foregroundStyle(Theme.background)
                                    }
                                }
                            }.card(.warning)
                        }
                        if store.loading && !store.loaded {
                            HStack(spacing: 10) {
                                ProgressView()
                                Text("正在读取设备状态…").font(.subheadline).foregroundStyle(Theme.subdued)
                            }.card()
                        } else if store.devices.isEmpty {
                            emptyFleetCard
                        } else {
                            fleetStatStrip
                            if store.devices.count > 1 { summaryBar }
                            filterStrip
                            deviceList
                            if !store.batches.isEmpty {
                                recentBatchesSection
                            }
                        }
                    }
                }
                .padding(.horizontal, 20)
                .padding(.vertical, 14)
            }
            .scrollIndicators(.hidden)
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.hidden, for: .navigationBar)
        .refreshable { await store.refresh(using: account) }
        .sheet(isPresented: $showingBatch) {
            BatchOpsSheet(store: store, account: account, openAccount: openAccount)
        }
        .confirmationDialog(
            quickConfirm.map { "确认\($0.action.label) · \($0.device.name)" } ?? "",
            isPresented: Binding(get: { quickConfirm != nil }, set: { if !$0 { quickConfirm = nil } }),
            titleVisibility: .visible
        ) {
            if let item = quickConfirm {
                Button("确认 · \(item.action.label)", role: item.action.isDestructive ? .destructive : nil) {
                    quickConfirm = nil
                    Task { _ = await store.submit(action: item.action, deviceIds: [item.device.id], using: account) }
                }
                Button("取消", role: .cancel) { quickConfirm = nil }
            }
        } message: {
            if let item = quickConfirm {
                Text(item.action.warning)
            }
        }
    }

    private var header: some View {
        HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 6) {
                Text("设备")
                    .font(.system(size: 30, weight: .semibold))
                    .foregroundStyle(Theme.ink)
                    .accessibilityAddTraits(.isHeader)
                    .accessibilityIdentifier("devices-header")
                if account.accountID != nil, !store.devices.isEmpty {
                    Text("已配对 \(store.pairedCount) / \(store.devices.count) 台")
                        .font(.footnote).foregroundStyle(Theme.subdued).monospacedDigit()
                }
            }
            Spacer()
            if account.accountID != nil {
                Button {
                    refreshTick += 1
                    Task { await store.refresh(using: account) }
                } label: {
                    Group {
                        if store.loading {
                            ProgressView().controlSize(.small).tint(Theme.accent)
                        } else {
                            Image(systemName: "arrow.clockwise")
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundStyle(Theme.ink)
                        }
                    }
                    .frame(width: 40, height: 40)
                    .background(Theme.panel, in: Circle())
                    .overlay { Circle().strokeBorder(Theme.line) }
                }
                .accessibilityLabel("刷新设备状态")
                .disabled(store.loading)
                .sensoryFeedback(.impact(weight: .light), trigger: refreshTick)
            }
        }
    }

    private var fleetStatStrip: some View {
        HStack(spacing: 10) {
            statTile(title: "在线", value: store.onlineCount, tint: Theme.accent) {
                store.filter = .online
            }
            statTile(title: "需处理", value: store.attentionDevices.count, tint: store.attentionDevices.isEmpty ? Theme.subdued : Theme.warning) {
                store.filter = .attention
            }
            statTile(title: "运行中", value: store.runningCount, tint: Theme.ink) {
                store.filter = .running
            }
        }
    }

    private func statTile(title: String, value: Int, tint: Color, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.caption).foregroundStyle(Theme.subdued)
                Text("\(value)")
                    .font(.system(.title2, design: .rounded).weight(.semibold).monospacedDigit())
                    .foregroundStyle(tint)
                    .contentTransition(.numericText())
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .background(Theme.panel, in: RoundedRectangle(cornerRadius: 15, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 15, style: .continuous)
                    .strokeBorder(title == "需处理" && value > 0 ? Theme.warning.opacity(0.32) : Theme.line, lineWidth: 0.5)
            }
        }
        .buttonStyle(.plain)
    }

    private var signedOutCard: some View {
        Button("登录查看设备") { openAccount() }
            .buttonStyle(MinimalPrimaryButtonStyle())
            .accessibilityIdentifier("devices-go-login")
    }

    private var emptyFleetCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("暂无设备").font(.headline)
            Text("请在 Mac 上安装并配对 Agent。")
                .font(.subheadline).foregroundStyle(Theme.subdued)
        }.card()
    }

    private var summaryBar: some View {
        HStack(spacing: 12) {
            Button {
                showingBatch = true
            } label: {
                Label("批量运维", systemImage: "square.stack.3d.up")
                    .font(.subheadline.weight(.semibold))
                    .frame(maxWidth: .infinity).padding(.vertical, 8)
            }
            .buttonStyle(.borderedProminent)
            .foregroundStyle(Theme.background)
            .disabled(store.controllableOnlineDevices.isEmpty && store.updatableOnlineDevices.isEmpty)
            .accessibilityIdentifier("devices-batch-button")
        }
    }

    private var filterStrip: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(DeviceFilter.allCases) { item in
                    let active = store.filter == item
                    Button {
                        store.filter = item
                    } label: {
                        Text(item.title)
                            .font(.footnote.weight(.semibold))
                            .padding(.horizontal, 13).padding(.vertical, 7)
                            .background(active ? Theme.accent : Theme.panel, in: Capsule())
                            .foregroundStyle(active ? Theme.background : (item == .attention && !store.attentionDevices.isEmpty ? Theme.warning : Theme.ink))
                            .overlay { Capsule().strokeBorder(active ? Theme.accent : Theme.line) }
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("device-filter-\(item.rawValue)")
                }
            }
        }
    }

    private var deviceList: some View {
        let items = store.filteredDevices()
        return VStack(alignment: .leading, spacing: 12) {
            if items.isEmpty {
                Text("当前筛选下没有设备。").font(.subheadline).foregroundStyle(Theme.subdued).card()
            } else {
                ForEach(items) { device in
                    NavigationLink {
                        DeviceDetailView(deviceId: device.id, store: store, account: account, openAccount: openAccount)
                    } label: {
                        DeviceRowCard(device: device)
                    }
                    .buttonStyle(.plain)
                    .contextMenu {
                        if device.canControlNow {
                            Button {
                                quickConfirm = (device, .restart)
                            } label: {
                                Label("重启 IOTA（免费）", systemImage: "arrow.clockwise")
                            }
                            Button {
                                quickConfirm = (device, .start)
                            } label: {
                                Label("启动 IOTA（免费）", systemImage: "play.fill")
                            }
                            Button(role: .destructive) {
                                quickConfirm = (device, .stop)
                            } label: {
                                Label("停止 IOTA（免费）", systemImage: "stop.fill")
                            }
                        }
                    }
                    .accessibilityIdentifier("device-row-\(device.id)")
                }
            }
        }
    }

    private var recentBatchesSection: some View {
        let first = store.batches.first
        let earlier = Array(store.batches.dropFirst())
        return VStack(alignment: .leading, spacing: 12) {
            Text("操作与恢复").font(.title3.bold()).foregroundStyle(Theme.ink)
                .accessibilityAddTraits(.isHeader)
            if let first {
                BatchRecordCard(batch: first)
            }
            if !earlier.isEmpty {
                DisclosureGroup("更早记录（\(earlier.count)）", isExpanded: $showEarlierBatches) {
                    VStack(alignment: .leading, spacing: 10) {
                        ForEach(earlier) { batch in
                            BatchRecordCard(batch: batch)
                        }
                    }.padding(.top, 10)
                }
                .font(.subheadline.weight(.semibold))
                .padding(.horizontal, 14).padding(.vertical, 10)
                .background(Theme.panel, in: RoundedRectangle(cornerRadius: 15))
            }
        }
    }
}

private struct DeviceRowCard: View {
    let device: FleetDeviceItem

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top, spacing: 10) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(device.name).font(.headline).foregroundStyle(Theme.ink)
                }
                Spacer(minLength: 8)
                statusBadge
            }

            if let agent = device.agent {
                if let pending = agent.pending {
                    HStack(spacing: 6) {
                        ProgressView().controlSize(.mini)
                        Text("\(AgentOpsAction(rawValue: pending.action)?.label ?? pending.action) · \(pending.status == "claimed" ? "设备正在执行" : "等待设备执行")")
                            .font(.caption.weight(.medium)).foregroundStyle(Theme.accent)
                    }
                } else if let reason = agent.reasonText, agent.needsAttention {
                    Label(reason, systemImage: "exclamationmark.triangle.fill")
                        .font(.caption.weight(.medium)).foregroundStyle(Theme.warning)
                } else if agent.phase == "running" {
                    Text("训练待确认")
                        .font(.caption).foregroundStyle(Theme.subdued)
                }

                HStack(spacing: 12) {
                    Text("心跳 \(FleetDate.relative(agent.lastSeenDate))")
                    if agent.updateAvailable {
                        Text("可更新").foregroundStyle(Theme.accent)
                    }
                    Spacer()
                    Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Theme.subdued)
                }
                .font(.caption).foregroundStyle(Theme.subdued)
            } else {
                HStack {
                    Text("请到网站配对").font(.caption).foregroundStyle(Theme.subdued)
                    Spacer()
                    Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(Theme.subdued)
                }
            }

            if !device.bindings.isEmpty {
                HStack(spacing: 6) {
                    ForEach(device.bindings.prefix(4)) { binding in
                        Text(binding.project.uppercased())
                            .font(.caption2.monospaced().weight(.semibold))
                            .padding(.horizontal, 7).padding(.vertical, 3)
                            .background(Theme.background, in: RoundedRectangle(cornerRadius: 6))
                            .foregroundStyle(Theme.subdued)
                    }
                    if device.bindings.count > 4 {
                        Text("+\(device.bindings.count - 4)")
                            .font(.caption2).foregroundStyle(Theme.subdued)
                    }
                }
            }
        }
        .card(device.needsAttention ? .warning : .standard)
    }

    private var statusBadge: some View {
        let label = device.agent?.phaseTitle ?? "未配对"
        let tint = device.agent?.phaseTint ?? Theme.subdued
        return StatusPill(text: label, tint: tint, showDot: device.agent != nil)
    }
}

private struct BatchRecordCard: View {
    let batch: FleetBatch

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(batch.actionLabel).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink)
                Spacer()
                Text(FleetDate.relative(batch.createdDate)).font(.caption).foregroundStyle(Theme.subdued)
            }
            Divider().overlay(Theme.line)
            ForEach(batch.items) { item in
                HStack(alignment: .top, spacing: 8) {
                    Text(item.name).font(.footnote.weight(.medium)).foregroundStyle(Theme.ink)
                    Spacer(minLength: 8)
                    HStack(spacing: 5) {
                        if item.isInFlight { ProgressView().controlSize(.mini) }
                        Text(item.stateLabel).font(.caption).foregroundStyle(item.stateTint).multilineTextAlignment(.trailing)
                    }
                }
            }
        }.card()
    }
}

struct DeviceDetailView: View {
    let deviceId: String
    let store: DeviceFleetStore
    let account: MobileAccount
    let openAccount: () -> Void
    @State private var confirmAction: AgentOpsAction?

    private var device: FleetDeviceItem? {
        store.devices.first { $0.id == deviceId }
    }

    var body: some View {
        ScrollView {
            if let device {
                VStack(alignment: .leading, spacing: 18) {
                    statusCard(device)
                    if let agent = device.agent, agent.canControl || agent.canUpdate {
                        controlsCard(device, agent: agent)
                    }
                    if let latest = store.latestBatchItem(for: device.id) {
                        verificationCard(latest.batch, item: latest.item)
                    }
                    if let agent = device.agent {
                        telemetryCard(agent)
                    }
                    bindingsCard(device)
                }.padding(20)
            } else {
                Text("未找到这台设备，可能已被移除。").foregroundStyle(Theme.subdued).card().padding(20)
            }
        }
        .background(Theme.background)
        .navigationTitle("设备详情")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible, for: .navigationBar)
        .refreshable { await store.refresh(using: account) }
        .confirmationDialog(
            confirmAction.map { "确认\($0.label)" } ?? "",
            isPresented: Binding(get: { confirmAction != nil }, set: { if !$0 { confirmAction = nil } }),
            titleVisibility: .visible
        ) {
            if let action = confirmAction {
                Button("确认 · \(action.label)", role: action.isDestructive ? .destructive : nil) {
                    confirmAction = nil
                    Task { _ = await store.submit(action: action, deviceIds: [deviceId], using: account) }
                }
                Button("取消", role: .cancel) { confirmAction = nil }
            }
        } message: {
            if let action = confirmAction {
                Text(action.warning)
            }
        }
    }

    private func statusCard(_ device: FleetDeviceItem) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(device.name).font(.title3.bold()).foregroundStyle(Theme.ink)
                    if !device.hardware.isEmpty {
                        Text(device.hardware).font(.caption).foregroundStyle(Theme.subdued)
                    }
                }
                Spacer()
                if let agent = device.agent {
                    StatusPill(text: agent.phaseTitle, tint: agent.phaseTint)
                }
            }
            if let agent = device.agent {
                if agent.needsAttention || agent.phase == "running" || agent.phase == "preparing" {
                    Text(agent.reasonText ?? agent.phaseDetail).font(.footnote).foregroundStyle(agent.needsAttention ? Theme.warning : Theme.subdued)
                }
                DashboardGrid {
                    DashboardStat(title: "Agent 连接", value: agent.online ? "在线" : "离线",
                                  detail: FleetDate.relative(agent.lastSeenDate), accent: agent.online)
                    if let queue = agent.queuePosition {
                        DashboardStat(title: "排队名次", value: "#\(queue)", accent: true)
                    } else if let worker = agent.workerRunning {
                        DashboardStat(title: "训练进程", value: worker ? "运行中" : "未运行")
                    }
                }
                DashboardDisclosure("设备明细") {
                    if agent.queuePosition != nil, let worker = agent.workerRunning {
                        detailRow("训练进程", worker ? "运行中" : "未运行")
                    }
                    if let phase = agent.trainingPhase, let status = agent.trainingStatus {
                        detailRow("本机训练阶段", "\(phase) · \(status)")
                    }
                    if let app = agent.appRunning { detailRow("IOTA 应用进程", app ? "运行中" : "未运行") }
                    if let today = agent.iotaTrainingToday,
                       let first = FleetDate.parse(today.firstAt), let last = FleetDate.parse(today.lastAt) {
                        detailRow("今日本地训练时段", "\(first.formatted(date: .omitted, time: .shortened)) – \(last.formatted(date: .omitted, time: .shortened))")
                    }
                    if let version = agent.version {
                        detailRow("Agent 版本", agent.updateAvailable ? "v\(version)（最新 v\(agent.latestVersion)）" : "v\(version)")
                    }
                    detailRow("自动恢复", agent.recoveryEnabled ? "已开启" : "已关闭")
                }
            } else {
                Text("请先在电脑上配对 Agent。")
                    .font(.subheadline).foregroundStyle(Theme.subdued)
            }
        }.card()
    }

    private func controlsCard(_ device: FleetDeviceItem, agent: FleetAgentState) -> some View {
        let busy = store.submitting || agent.pending != nil
        return VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("远程操作").font(.headline).foregroundStyle(Theme.ink)
                Spacer()
                Text("单台启停免费").font(.caption).foregroundStyle(Theme.subdued)
            }
            if !agent.online {
                Text("设备离线，指令不会补发。")
                    .font(.footnote).foregroundStyle(Theme.warning)
            } else if let pending = agent.pending {
                HStack(spacing: 8) {
                    ProgressView().controlSize(.small)
                    Text("已有操作进行中：\(AgentOpsAction(rawValue: pending.action)?.label ?? pending.action)")
                        .font(.footnote).foregroundStyle(Theme.accent)
                }
            }
            if agent.canControl {
                HStack(spacing: 10) {
                    ForEach([AgentOpsAction.restart, .start, .stop]) { action in
                        Button {
                            confirmAction = action
                        } label: {
                            Label(action.label.replacingOccurrences(of: " IOTA", with: ""), systemImage: action.icon)
                                .font(.subheadline.weight(.semibold))
                                .frame(maxWidth: .infinity).padding(.vertical, 8)
                        }
                        .buttonStyle(.bordered)
                        .tint(action.isDestructive ? Theme.warning : Theme.accent)
                        .disabled(!agent.online || busy)
                        .accessibilityIdentifier("device-action-\(action.rawValue)")
                    }
                }
            }
            if agent.canUpdate {
                Button {
                    confirmAction = .update
                } label: {
                    HStack {
                        Label("远程更新 Agent 至 v\(agent.latestVersion)", systemImage: "arrow.down.circle")
                        Spacer()
                        if store.plan != "pro" { Text("Pro").font(.caption.bold()) }
                    }
                    .font(.subheadline.weight(.semibold))
                    .frame(maxWidth: .infinity).padding(.vertical, 6)
                }
                .buttonStyle(.bordered)
                .disabled(!agent.online || busy)
                .accessibilityIdentifier("device-action-update")
            }
            if let notice = store.actionNotice {
                Text(notice).font(.caption).foregroundStyle(Theme.accent)
            }
            if let error = store.actionError {
                Text(error).font(.caption).foregroundStyle(Theme.warning)
                if store.proRequiredPrompt {
                    Button("查看 Pro") { openAccount() }.font(.footnote.weight(.semibold))
                }
            }
        }.card()
    }

    private func verificationCard(_ batch: FleetBatch, item: FleetBatch.Item) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("操作与恢复").font(.headline)
                Spacer()
                Text(FleetDate.relative(batch.createdDate)).font(.caption).foregroundStyle(Theme.subdued)
            }
            detailRow("操作", batch.actionLabel)
            HStack {
                Text("验证结果").foregroundStyle(Theme.subdued)
                Spacer()
                HStack(spacing: 6) {
                    if item.isInFlight { ProgressView().controlSize(.mini) }
                    Text(item.stateLabel).foregroundStyle(item.stateTint).multilineTextAlignment(.trailing)
                }
            }.font(.subheadline)
        }.card(tone: Theme.highlight)
    }

    @ViewBuilder
    private func telemetryCard(_ agent: FleetAgentState) -> some View {
        let hasSystem = agent.appCpu != nil || agent.processMemoryMb != nil || agent.load != nil
        if agent.idleBnt != nil || agent.idleXds != nil || !agent.miners.isEmpty {
            VStack(alignment: .leading, spacing: 10) {
                Text("挖矿状态").font(.headline)
                if let bnt = agent.idleBnt {
                    detailRow("BNT 闲时挖矿", bnt.hashrate.map { "\(bnt.state) · \(Int($0)) H/s" } ?? bnt.state)
                }
                if let xds = agent.idleXds {
                    detailRow("XDS 闲时挖矿", xds.hashrate.map { "\(xds.state) · \(Int($0)) H/s" } ?? xds.state)
                }
                ForEach(agent.miners) { miner in
                    Divider().overlay(Theme.line)
                    detailRow("\(miner.project.uppercased()) (\(miner.software))",
                              miner.hashrate.map { "\(miner.status) · \($0.formatted(.number.precision(.fractionLength(0...2)))) \(miner.rateUnit)" } ?? miner.status)
                }
            }.card()
        }
        if hasSystem || !agent.gpus.isEmpty {
            DashboardDisclosure("硬件与负载") {
                if let cpu = agent.appCpu {
                    detailRow("进程 CPU", "\(cpu.formatted(.number.precision(.fractionLength(0...1))))%")
                }
                if let mem = agent.processMemoryMb {
                    detailRow("进程内存", mem >= 1024 ? "\((mem / 1024).formatted(.number.precision(.fractionLength(1)))) GB" : "\(Int(mem)) MB")
                }
                if let load = agent.load {
                    detailRow("系统负载", load.formatted(.number.precision(.fractionLength(2))))
                }
                ForEach(agent.gpus) { gpu in
                    Divider().overlay(Theme.line)
                    VStack(alignment: .leading, spacing: 4) {
                        Text("GPU \(gpu.index) · \(gpu.name)").font(.footnote.weight(.semibold))
                        HStack(spacing: 12) {
                            if let util = gpu.utilization { Text("占用 \(Int(util))%") }
                            if let temp = gpu.temperature { Text("\(Int(temp))°C") }
                            if let watts = gpu.powerWatts { Text("\(Int(watts))W") }
                            if let used = gpu.memoryUsedMb, let total = gpu.memoryTotalMb {
                                Text("\(Int(used))/\(Int(total)) MB")
                            }
                        }.font(.caption).foregroundStyle(Theme.subdued).monospacedDigit()
                    }
                }
            }.card()
        }
    }

    private func bindingsCard(_ device: FleetDeviceItem) -> some View {
        DashboardDisclosure("绑定项目", detail: "\(device.bindings.count) 项") {
            if device.bindings.isEmpty {
                Text("暂未绑定项目地址。").font(.footnote).foregroundStyle(Theme.subdued)
            } else {
                ForEach(Array(device.bindings.enumerated()), id: \.element.id) { index, binding in
                    if index > 0 { Divider().overlay(Theme.line) }
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(spacing: 8) {
                            Text(binding.project.uppercased())
                                .font(.caption.monospaced().weight(.semibold))
                                .padding(.horizontal, 7).padding(.vertical, 3)
                                .background(Theme.elevated, in: RoundedRectangle(cornerRadius: 6))
                                .foregroundStyle(Theme.ink)
                            if let pool = binding.pool { Text(pool).font(.caption).foregroundStyle(Theme.subdued) }
                            if !binding.worker.isEmpty { Text("Worker: \(binding.worker)").font(.caption).foregroundStyle(Theme.subdued) }
                        }
                        CopyableAddressRow(label: "绑定地址", value: binding.identifier)
                    }
                }
            }
        }.card()
    }

    private func detailRow(_ label: String, _ value: String, tint: Color = Theme.ink) -> some View {
        HStack(alignment: .top) {
            Text(label).foregroundStyle(Theme.subdued)
            Spacer(minLength: 12)
            Text(value).foregroundStyle(tint).monospacedDigit().multilineTextAlignment(.trailing)
        }.font(.subheadline)
    }
}

private struct BatchOpsSheet: View {
    let store: DeviceFleetStore
    let account: MobileAccount
    let openAccount: () -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var action: AgentOpsAction = .restart
    @State private var selected: Set<String> = []
    @State private var confirming = false

    private var eligible: [FleetDeviceItem] {
        action == .update ? store.updatableOnlineDevices : store.controllableOnlineDevices
    }

    private var requiresPro: Bool {
        action == .update || selected.count > 1
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    VStack(alignment: .leading, spacing: 12) {
                        Text("选择操作").font(.headline)
                        LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
                            ForEach(AgentOpsAction.allCases) { item in
                                let picked = action == item
                                let tint = item.isDestructive ? Theme.warning : Theme.accent
                                Button {
                                    action = item
                                    selected = selected.intersection(Set(eligible.map(\.id)))
                                    confirming = false
                                } label: {
                                    HStack(spacing: 8) {
                                        Image(systemName: item.icon)
                                            .font(.subheadline.weight(.semibold))
                                            .foregroundStyle(picked ? tint : Theme.subdued)
                                        Text(item.label)
                                            .font(.subheadline.weight(.semibold))
                                            .foregroundStyle(picked ? Theme.ink : Theme.subdued)
                                            .lineLimit(1)
                                            .minimumScaleFactor(0.85)
                                        Spacer(minLength: 0)
                                    }
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 11)
                                    .background(picked ? tint.opacity(0.14) : Theme.background, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                                    .overlay {
                                        RoundedRectangle(cornerRadius: 12, style: .continuous)
                                            .strokeBorder(picked ? tint.opacity(0.6) : Theme.line, lineWidth: picked ? 1.2 : 1)
                                    }
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        Text(action.warning).font(.caption).foregroundStyle(Theme.subdued)
                    }.card()

                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            Text("目标设备（\(selected.count)/\(eligible.count)）").font(.headline)
                            Spacer()
                            if !eligible.isEmpty {
                                Button(selected.count == eligible.count ? "清空选择" : "全选可用") {
                                    selected = selected.count == eligible.count ? [] : Set(eligible.map(\.id))
                                }.font(.footnote.weight(.semibold))
                            }
                        }
                        if eligible.isEmpty {
                            Text(action == .update ? "当前没有在线且可远程更新的 Mac Agent。" : "当前没有在线且可远程控制的 Mac 设备。")
                                .font(.footnote).foregroundStyle(Theme.subdued)
                        } else {
                            ForEach(eligible) { device in
                                let picked = selected.contains(device.id)
                                Button {
                                    if picked { selected.remove(device.id) } else { selected.insert(device.id) }
                                    confirming = false
                                } label: {
                                    HStack(spacing: 10) {
                                        Image(systemName: picked ? "checkmark.circle.fill" : "circle")
                                            .foregroundStyle(picked ? Theme.accent : Theme.subdued)
                                        VStack(alignment: .leading, spacing: 2) {
                                            Text(device.name).font(.subheadline.weight(.medium)).foregroundStyle(Theme.ink)
                                            Text(device.agent?.phaseTitle ?? "").font(.caption).foregroundStyle(device.agent?.phaseTint ?? Theme.subdued)
                                        }
                                        Spacer()
                                    }
                                    .padding(.vertical, 6)
                                    .contentShape(Rectangle())
                                }.buttonStyle(.plain)
                            }
                        }
                    }.card()

                    if requiresPro && store.plan != "pro" {
                        VStack(alignment: .leading, spacing: 8) {
                            Text("批量操作和远程更新需 Pro。")
                                .font(.footnote).foregroundStyle(Theme.warning)
                            Button("查看 Pro") {
                                dismiss()
                                openAccount()
                            }.font(.footnote.weight(.semibold))
                        }.card()
                    }

                    if confirming {
                        VStack(alignment: .leading, spacing: 12) {
                            Text("核对目标与影响").font(.headline).foregroundStyle(Theme.warning)
                            Text("即将对 \(selected.count) 台设备执行「\(action.label)」：\(eligible.filter { selected.contains($0.id) }.map(\.name).joined(separator: "、"))")
                                .font(.footnote).foregroundStyle(Theme.ink)
                            Text(action.warning).font(.caption).foregroundStyle(Theme.subdued)
                            Text("跳过离线和忙碌设备，逐台显示结果。")
                                .font(.caption).foregroundStyle(Theme.subdued)
                            HStack(spacing: 12) {
                                Button("返回") { confirming = false }.buttonStyle(.bordered)
                                Button {
                                    Task {
                                        let ok = await store.submit(action: action, deviceIds: Array(selected), using: account)
                                        if ok { dismiss() }
                                    }
                                } label: {
                                    if store.submitting {
                                        ProgressView().tint(Theme.background).frame(maxWidth: .infinity)
                                    } else {
                                        Text("确认执行").fontWeight(.semibold).frame(maxWidth: .infinity)
                                    }
                                }
                                .buttonStyle(.borderedProminent)
                                .tint(action.isDestructive ? Theme.warning : Theme.accent)
                                .foregroundStyle(Theme.background)
                                .disabled(store.submitting)
                            }
                        }.card(tone: Theme.highlight)
                    } else {
                        Button {
                            confirming = true
                        } label: {
                            Text(selected.count > 1 ? "\(action.batchLabel)（\(selected.count) 台）" : "\(action.label)（\(selected.count) 台）")
                                .fontWeight(.semibold).frame(maxWidth: .infinity).padding(.vertical, 9)
                        }
                        .buttonStyle(.borderedProminent)
                        .foregroundStyle(Theme.background)
                        .disabled(selected.isEmpty || (requiresPro && store.plan != "pro") || store.submitting)
                        .accessibilityIdentifier("batch-review-button")
                    }
                }.padding(20)
            }
            .background(Theme.background)
            .navigationTitle("批量运维")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("关闭") { dismiss() }.disabled(store.submitting)
                }
            }
        }
    }
}
