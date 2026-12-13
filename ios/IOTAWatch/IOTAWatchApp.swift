import Charts
import SwiftUI

@main
struct IOTAWatchApp: App {
    @UIApplicationDelegateAdaptor(InterruptionPush.self) private var push
    var body: some Scene {
        WindowGroup {
            WatchHome()
                .environment(push)
                .preferredColorScheme(.dark)
                .tint(Theme.accent)
        }
    }
}

struct ProjectGlyph: View {
    let group: MonitorProject.Group

    var body: some View {
        let tint = switch group {
        case .training: Theme.accent
        case .compute: Theme.compute
        case .mining: Theme.ink
        }
        Image(systemName: group.icon)
            .font(.system(size: 13, weight: .semibold))
            .foregroundStyle(tint)
            .frame(width: 30, height: 30)
            .background(tint.opacity(0.11), in: RoundedRectangle(cornerRadius: 9, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 9, style: .continuous)
                    .strokeBorder(tint.opacity(0.18), lineWidth: 0.75)
            }
            .accessibilityHidden(true)
    }
}

struct SavedMiner: Codable, Identifiable {
    let id: String
    let name: String
}

private struct OverviewTile: Identifiable {
    let project: MonitorProject
    let entries: [ProjectBoard.Entry]
    let count: Int
    let metrics: [ProjectReading.Metric]
    let stale: Bool
    let hint: String

    var id: String { project.id }
}

private struct TrainingLookup: Equatable {
    let ids: Set<String>
    let fetchedAt: Date?
}

private struct WatchHome: View {
    @Environment(InterruptionPush.self) private var push
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.dynamicTypeSize) private var typeSize
    @AppStorage("savedMiners") private var savedData = Data()
    @State private var board = ProjectBoard()
    @State private var account = MobileAccount()
    @State private var fleet = DeviceFleetStore()
    @State private var tab = 0
    @State private var snapshot: NetworkSnapshot?
    @State private var activeMiners: [String: OfficialMiner] = [:]
    @State private var refreshing = false
    @State private var failed = false
    @State private var showOtherProjects = false
    @State private var hapticTick = 0

    private var localSaved: [SavedMiner] {
        (try? JSONDecoder().decode([SavedMiner].self, from: savedData)) ?? []
    }

    private var saved: [SavedMiner] {
        let website = board.websiteEntries.filter { $0.watch.project == "iota" }
        let ids = Set(website.map(\.watch.address))
        return website.map { SavedMiner(id: $0.watch.address, name: $0.name) } + localSaved.filter { !ids.contains($0.id) }
    }

    private var websiteMinerIDs: Set<String> {
        Set(board.websiteEntries.filter { $0.watch.project == "iota" }.map(\.watch.address))
    }

    #if DEBUG
    private var projectPreview: MonitorProject? {
        let args = ProcessInfo.processInfo.arguments
        guard let index = args.firstIndex(of: "-IOTAProjectPreview"), index + 1 < args.count else { return nil }
        return MonitorProject.all.first { $0.id == args[index + 1] }
    }

    private func projectPreviewEntry(_ project: MonitorProject) -> ProjectBoard.Entry? {
        let args = ProcessInfo.processInfo.arguments
        guard let index = args.firstIndex(of: "-IOTAProjectAddress"), index + 1 < args.count else { return nil }
        let sourceIndex = args.firstIndex(of: "-IOTAProjectProvider")
        let provider = sourceIndex.flatMap { $0 + 1 < args.count ? args[$0 + 1] : nil } ?? project.sources.first?.id
        return .init(watch: .init(project: project.id, address: args[index + 1], provider: provider), name: "")
    }
    #endif

    private var boardProjects: [MonitorProject] {
        let followed = Set(board.entries.map(\.watch.project)).union(saved.isEmpty ? [] : ["iota"])
        let pins = Set(board.pinned)
        let projects = MonitorProject.all
        return board.pinned.compactMap { id in projects.first { $0.id == id } }
            + projects.filter { !pins.contains($0.id) && followed.contains($0.id) }
            + projects.filter { !pins.contains($0.id) && !followed.contains($0.id) }
    }

    var body: some View {
        TabView(selection: $tab) {
            NavigationStack {
                ZStack {
                    AmbientBackdrop()
                    ScrollView {
                        VStack(alignment: .leading, spacing: 22) {
                            brand
                            quickBoard
                        }
                        .padding(.horizontal, 20)
                        .padding(.vertical, 14)
                    }
                    .scrollIndicators(.hidden)
                }
                .navigationBarTitleDisplayMode(.inline)
                .toolbar(.hidden, for: .navigationBar)
                .refreshable { await refreshBoard() }
            }
            .id(account.accountID)
            .tabItem { Label("总览", systemImage: "waveform.path.ecg") }
            .tag(0)

            NavigationStack {
                DevicesView(store: fleet, account: account, openAccount: { tab = 3 })
            }
            .id(account.accountID)
            .tabItem { Label("设备", systemImage: "desktopcomputer") }
            .badge(fleet.attentionDevices.count)
            .tag(1)

            NavigationStack {
                #if DEBUG
                if let sample = projectPreviewEntry(MonitorProject.all[0]), ProcessInfo.processInfo.arguments.contains("-IOTAMinerPreview") {
                    MinerPage(miner: .init(id: sample.watch.address, name: ""), isSaved: false, save: save, fromWebsite: false)
                } else if let sample = projectPreviewEntry(MonitorProject.all[0]), ProcessInfo.processInfo.arguments.contains("-IOTARewardsPreview") {
                    RewardsView(miner: .init(id: sample.watch.address, name: ""), isSaved: false, save: save, fromWebsite: false)
                } else if ProcessInfo.processInfo.arguments.contains("-IOTAIotaPagePreview") {
                    trainingDetails
                } else if let projectPreview {
                    ProjectDetail(project: projectPreview, board: board, account: account,
                                  entry: projectPreviewEntry(projectPreview))
                } else {
                    ProjectsView(
                        board: board,
                        account: account,
                        iotaWatchCount: saved.count,
                        iotaMine: { trainingDetails },
                        iotaNetwork: { trainingDetails },
                        activeRunsCount: snapshot?.runs.count
                    )
                }
                #else
                ProjectsView(
                    board: board,
                    account: account,
                    iotaWatchCount: saved.count,
                    iotaMine: { trainingDetails },
                    iotaNetwork: { trainingDetails },
                    activeRunsCount: snapshot?.runs.count
                )
                #endif
            }
            .tabItem { Label("项目", systemImage: "square.grid.2x2") }
            .tag(2)

            NavigationStack { AccountView(model: account) }
                .tabItem { Label("账号", systemImage: "person.crop.circle") }
                .tag(3)
        }
        #if DEBUG
        .onAppear {
            MobileEndpoint.applyLaunchArguments()
            let args = ProcessInfo.processInfo.arguments
            if args.contains("-IOTAAccountPreview") || args.contains("-IOTAPushPreview") { tab = 3 }
            else if args.contains("-IOTAMinerPreview") || args.contains("-IOTARewardsPreview") || args.contains("-IOTAIotaPagePreview") || args.contains("-IOTAProjectsPreview") || projectPreview != nil { tab = 2 }
            else if args.contains("-IOTADevicesPreview") { tab = 1 }
        }
        #endif
        .onChange(of: push.openCount, initial: true) { _, opens in
            guard opens > 0 else { return }
            if account.accountID != nil {
                fleet.filter = .attention
                tab = 1
                Task { await fleet.refresh(using: account) }
            } else {
                tab = 0
            }
        }
        .task(id: push.token) { if let token = push.token { await account.registerPush(token) } }
        .task(id: account.accountID) {
            if account.accountID != nil {
                await fleet.refresh(using: account)
                if account.pushRequested, await push.refreshPermission() {
                    push.register()
                    if let token = push.token { await account.registerPush(token) }
                }
            } else {
                fleet.reset()
            }
        }
        .task { await account.listen() }
        .task(id: TrainingLookup(ids: Set(saved.map(\.id)), fetchedAt: failed ? nil : snapshot?.fetchedAt)) {
            activeMiners = [:]
            guard let snapshot, !failed, !saved.isEmpty else { return }
            let result = await MonitorAPI.locate(Set(saved.map(\.id)), in: snapshot.runs)
            if !Task.isCancelled { activeMiners = Dictionary(uniqueKeysWithValues: result.matches.map { ("iota::\($0.key)", $0.value) }) }
        }
        .task(id: scenePhase) {
            if scenePhase == .active {
                async let permission = push.refreshPermission()
                await account.load()
                _ = await permission
            }
        }
        .task(id: WebsiteBoardInput(owner: account.accountID, entries: account.websiteAddresses)) {
            board.setWebsite(account.websiteAddresses, owner: account.accountID)
            await board.refreshWebsite(includeChainScan: true)
        }
        .task(id: scenePhase == .active && tab == 0) {
            guard scenePhase == .active, tab == 0 else { return }
            while !Task.isCancelled {
                await refreshBoard(includeChainScan: false)
                try? await Task.sleep(for: .seconds(60))
            }
        }
        .task(id: scenePhase == .active && tab == 1 && account.accountID != nil) {
            guard scenePhase == .active, tab == 1, account.accountID != nil else { return }
            while !Task.isCancelled {
                await fleet.refresh(using: account)
                try? await Task.sleep(for: .seconds(fleet.hasInFlightOps ? 10 : 30))
            }
        }
    }

    private var brand: some View {
        HStack(spacing: 10) {
            BrandLogoView(size: 30)

            VStack(alignment: .leading, spacing: 1) {
                Text("IOTA Watch")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Theme.ink)
            }

            Spacer()

            NavigationLink {
                MinersView(saved: saved, save: save, remove: remove, websiteIDs: websiteMinerIDs)
            } label: {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(Theme.ink.opacity(0.9))
                    .frame(width: 36, height: 36)
                    .background(Theme.panel, in: Circle())
                    .overlay { Circle().strokeBorder(Theme.line, lineWidth: 0.5) }
            }
            .accessibilityLabel("查询 IOTA 收益")

            Button {
                hapticTick += 1
                Task { await refreshBoard() }
            } label: {
                Group {
                    if refreshing || board.refreshing {
                        ProgressView().controlSize(.small).tint(Theme.subdued)
                    } else {
                        Image(systemName: "arrow.clockwise")
                            .font(.system(size: 14, weight: .medium))
                            .foregroundStyle(Theme.ink.opacity(0.9))
                    }
                }
                .frame(width: 36, height: 36)
                .background(Theme.panel, in: Circle())
                .overlay { Circle().strokeBorder(Theme.line, lineWidth: 0.5) }
            }
            .accessibilityLabel("刷新快捷看板")
            .disabled(refreshing || board.refreshing)
            .sensoryFeedback(.impact(weight: .light), trigger: hapticTick)
        }
    }

    private var quickBoard: some View {
        let entriesByProject = Dictionary(grouping: board.entries, by: \.watch.project)
        let tiles = boardProjects.map { overviewTile($0, entries: entriesByProject[$0.id] ?? []) }
        let withData = tiles.filter { !$0.metrics.isEmpty && !$0.stale } + tiles.filter { !$0.metrics.isEmpty && $0.stale }
        let withoutData = tiles.filter { $0.metrics.isEmpty }
        let totalFollows = tiles.reduce(0) { $0 + $1.count }

        return VStack(alignment: .leading, spacing: 24) {
            VStack(alignment: .leading, spacing: 6) {
                Text("总览")
                    .font(.system(size: 30, weight: .semibold))
                    .foregroundStyle(Theme.ink)
                    .accessibilityAddTraits(.isHeader)
                    .accessibilityIdentifier("monitor-overview")

                HStack(spacing: 8) {
                    Text("\(totalFollows) 项关注")
                    if account.accountID != nil {
                        Text("·").foregroundStyle(Theme.lineStrong)
                        Label(
                            account.websiteAddressError ? "同步失败" : "网站收藏 \(board.websiteEntries.count)",
                            systemImage: account.websiteAddressError ? "exclamationmark.icloud" : "icloud"
                        )
                        .foregroundStyle(account.websiteAddressError ? Theme.warning : Theme.accent)
                    }
                }
                .font(.caption)
                .foregroundStyle(Theme.subdued)
                .monospacedDigit()
            }

            if account.accountID != nil, !fleet.attentionDevices.isEmpty {
                Button {
                    fleet.filter = .attention
                    tab = 1
                } label: {
                    HStack(alignment: .center, spacing: 12) {
                        Image(systemName: "exclamationmark.triangle.fill")
                            .foregroundStyle(Theme.warning)
                            .font(.title3)
                            .frame(width: 36, height: 36)
                            .background(Theme.warning.opacity(0.14), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                        VStack(alignment: .leading, spacing: 3) {
                            Text("\(fleet.attentionDevices.count) 台设备需要处理")
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(Theme.ink)
                            Text(fleet.attentionDevices.prefix(3).map { "\($0.name)（\($0.agent?.phaseTitle ?? "异常")）" }.joined(separator: "、"))
                                .font(.caption)
                                .foregroundStyle(Theme.warning)
                                .lineLimit(2)
                        }
                        Spacer()
                        Image(systemName: "chevron.right")
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(Theme.warning)
                    }
                    .card(.warning)
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("overview-device-alert")
            }

            if withData.isEmpty {
                VStack(alignment: .leading, spacing: 14) {
                    Text(totalFollows == 0 ? "添加第一个项目" :
                         board.refreshing ? "正在更新…" : "暂无项目数据")
                        .font(.headline).foregroundStyle(Theme.ink)
                    HStack(spacing: 10) {
                        Button("添加项目") { tab = 2 }
                            .buttonStyle(MinimalPrimaryButtonStyle())

                        if account.accountID == nil {
                            Button("登录同步") { tab = 3 }
                                .buttonStyle(MinimalSecondaryButtonStyle())
                                .frame(width: 112)
                        }
                    }
                }
                .card()
            } else {
                VStack(alignment: .leading, spacing: 10) {
                    SectionHeading(title: "我的项目", detail: "\(withData.count) 项")
                    projectGrid(withData)
                }
            }

            VStack(alignment: .leading, spacing: 10) {
                SectionHeading(title: "全网动态")
                NavigationLink {
                    trainingDetails
                } label: {
                    HStack(spacing: 12) {
                        ProjectLogoView(projectID: "iota", symbol: "IOTA", size: 34)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("IOTA 训练")
                                .font(.subheadline.weight(.semibold))
                                .foregroundStyle(Theme.ink)
                            Text(snapshot != nil ? "剩余名额 \(remainingSlots)" : (failed ? "全网数据暂不可达" : "正在读取全网轮次…"))
                                .font(.caption)
                                .foregroundStyle(Theme.subdued)
                        }
                        Spacer(minLength: 6)
                        if let runs = snapshot?.runs.count {
                            HStack(alignment: .firstTextBaseline, spacing: 3) {
                                Text("\(runs)")
                                    .font(.system(.title3, design: .rounded).weight(.semibold).monospacedDigit())
                                    .foregroundStyle(Theme.ink)
                                Text("轮")
                                    .font(.caption2)
                                    .foregroundStyle(Theme.subdued)
                            }
                        }
                        Image(systemName: "chevron.right")
                            .font(.caption2.weight(.semibold))
                            .foregroundStyle(Theme.subdued.opacity(0.6))
                    }
                    .card()
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("overview-network-iota")
            }

            if !withoutData.isEmpty {
                DisclosureGroup(isExpanded: $showOtherProjects) {
                    projectGrid(withoutData).padding(.top, 12)
                } label: {
                    HStack(spacing: 8) {
                        Text(withData.isEmpty ? "全部支持项目" : "其他项目")
                            .font(.subheadline.weight(.medium))
                            .foregroundStyle(Theme.ink)
                        Text("\(withoutData.count)")
                            .font(.caption.monospacedDigit())
                            .foregroundStyle(Theme.subdued)
                    }
                    .frame(minHeight: 24, alignment: .leading)
                }
                .tint(Theme.subdued)
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
                .background(Theme.panel, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .strokeBorder(Theme.line, lineWidth: 0.5)
                        .allowsHitTesting(false)
                }
                .accessibilityIdentifier("overview-other-projects")
            }
        }
    }

    private func overviewTile(_ project: MonitorProject, entries: [ProjectBoard.Entry]) -> OverviewTile {
        let iota = project.id == "iota"
        let count = iota ? saved.count : entries.count
        let ids = iota ? saved.map { "iota::\($0.id)" } : entries.map(\.id)
        let readings = ids.compactMap { board.reading(for: $0) }
        let measured = ids.map { id -> (metrics: [ProjectReading.Metric], stale: Bool) in
            let reading = board.reading(for: id)
            var metrics = reading?.overviewMetrics(for: project) ?? []
            let stale = reading?.isStale ?? false
            if iota, !stale, let miner = activeMiners[id] {
                let rate = miner.throughputPerHour.formatted(.number.notation(.compactName).precision(.fractionLength(0...2)))
                metrics.append(.init(label: "训练吞吐", value: .text(rate), unit: "tokens/h"))
            }
            return (metrics: metrics, stale: stale)
        }
            .filter { !$0.metrics.isEmpty }
        if let value = measured.first(where: { !$0.stale }) ?? measured.first {
            return .init(project: project, entries: entries, count: count, metrics: value.metrics, stale: value.stale, hint: "")
        }
        let hint = if project.needsAccount { "连接账户" }
            else if readings.first?.status == "not-found" { "无地址记录" }
            else if readings.first?.status == "private-stats" { "矿池数据未公开" }
            else if !readings.isEmpty { "暂无数据" }
            else if count > 0 { "等待数据" }
            else { project.group == .mining ? "添加收益地址" : "查询我的地址" }
        return .init(project: project, entries: entries, count: count, metrics: [], stale: false, hint: hint)
    }

    private func projectGrid(_ tiles: [OverviewTile]) -> some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12), count: typeSize.isAccessibilitySize ? 1 : 2), spacing: 12) {
            ForEach(tiles) { tile in
                NavigationLink {
                    if tile.id == "iota" { trainingDetails }
                    else if tile.entries.count > 1 { watchedProject(tile.project) }
                    else { ProjectDetail(project: tile.project, board: board, account: account, entry: tile.entries.first) }
                } label: {
                    projectTile(tile)
                }
                .buttonStyle(.plain)
                .contextMenu {
                    Button {
                        board.togglePin(tile.project)
                    } label: {
                        let pinned = board.pinned.contains(tile.project.id)
                        Label(pinned ? "取消置顶" : "置顶到看板", systemImage: pinned ? "pin.slash" : "pin")
                    }
                    Button {
                        Task { await refreshBoard() }
                    } label: {
                        Label("刷新数据", systemImage: "arrow.clockwise")
                    }
                }
                .accessibilityIdentifier("overview-project-\(tile.id)")
            }
        }
    }

    private func projectTile(_ tile: OverviewTile) -> some View {
        let project = tile.project
        let pinned = board.pinned.contains(project.id)
        return VStack(alignment: .leading, spacing: 11) {
            HStack(spacing: 8) {
                ProjectLogoView(project: project, size: 30)
                VStack(alignment: .leading, spacing: 1) {
                    Text(project.shortName)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Theme.ink)
                        .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                        .minimumScaleFactor(0.76)
                        .accessibilityLabel(project.name)
                    if tile.count > 1 {
                        Text("\(tile.count) 个地址")
                            .font(.caption2)
                            .foregroundStyle(Theme.subdued)
                    }
                }
                Spacer(minLength: 0)
                if pinned {
                    Image(systemName: "pin.fill")
                        .font(.caption2)
                        .foregroundStyle(Theme.accent.opacity(0.85))
                        .accessibilityLabel("已置顶")
                } else {
                    Image(systemName: "chevron.right")
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(Theme.subdued.opacity(0.75))
                        .accessibilityHidden(true)
                }
            }

            if !tile.metrics.isEmpty {
                VStack(alignment: .leading, spacing: 8) {
                    ForEach(Array(tile.metrics.enumerated()), id: \.offset) { offset, metric in
                        if offset > 0 { Divider().overlay(Theme.line) }
                        ReadingValue(metric: metric, stale: tile.stale, compact: offset > 0)
                    }
                }
            } else {
                Spacer(minLength: 2)
                Text(tile.hint)
                    .font(.caption)
                    .foregroundStyle(Theme.subdued)
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, minHeight: typeSize.isAccessibilitySize ? nil : 64, maxHeight: .infinity, alignment: .topLeading)
        .background(
            tile.stale ? Theme.warningSurface.opacity(0.65) : Theme.panel,
            in: RoundedRectangle(cornerRadius: 15, style: .continuous)
        )
        .overlay {
            RoundedRectangle(cornerRadius: 15, style: .continuous)
                .strokeBorder(tile.stale ? Theme.warning.opacity(0.28) : Theme.line, lineWidth: 0.5)
                .allowsHitTesting(false)
        }
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
        .accessibilityHint(tile.count > 1 ? "点开查看 \(tile.count) 个关注地址" : "点开查看详情")
    }

    private func watchedProject(_ project: MonitorProject) -> some View {
        ProjectAddressList(project: project, board: board, account: account)
            .toolbar(.visible, for: .navigationBar)
    }

    private var trainingDetails: some View {
        var miners = saved
        #if DEBUG
        if let sample = projectPreviewEntry(MonitorProject.all[0]),
           ProcessInfo.processInfo.arguments.contains("-IOTAIotaPagePreview") {
            miners = [.init(id: sample.watch.address, name: "公开 Miner")]
        }
        #endif
        return IotaProjectDashboard(saved: miners, websiteIDs: websiteMinerIDs, deviceFleet: fleet,
                             openDevices: { tab = 1; fleet.filter = .attention },
                             save: save, remove: remove) {
            AnyView(VStack(alignment: .leading, spacing: 12) {
                networkSummary
                runList
            })
        }
        .background(Theme.background)
        .navigationTitle("IOTA")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible, for: .navigationBar)
        .toolbar {
            Button {
                board.togglePin(MonitorProject.all[0])
            } label: {
                let pinned = board.pinned.contains("iota")
                Image(systemName: pinned ? "pin.fill" : "pin")
                    .foregroundStyle(pinned ? Theme.accent : Theme.ink)
                    .accessibilityLabel(pinned ? "取消置顶" : "置顶项目")
            }
        }
        .task { await refresh() }
        #if DEBUG
        .onAppear { DetailQA.start("iota") }
        .onChange(of: snapshot?.fetchedAt) {
            if snapshot != nil { DetailQA.mark("network", labels: ["活跃轮次"]) }
        }
        .onChange(of: failed) {
            if failed && snapshot == nil { DetailQA.mark("network-unavailable") }
        }
        #endif
    }

    private func refreshBoard(includeChainScan: Bool = true) async {
        async let training: Void = refresh()
        async let devices: Void = fleet.refresh(using: account)
        async let local: Void = board.refresh(iota: localSaved.map(\.id), includeChainScan: includeChainScan)
        if includeChainScan {
            let previous = account.websiteAddresses
            await account.refreshAddresses()
            if account.websiteAddresses == previous { await board.refreshWebsite(includeChainScan: true) }
        } else {
            await board.refreshWebsite(includeChainScan: false)
        }
        _ = await (training, devices, local)
    }

    private var networkSummary: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("训练网络").font(.headline.weight(.semibold)).accessibilityAddTraits(.isHeader)
            HStack(alignment: .top, spacing: 16) {
                Metric(title: "活跃轮次", value: snapshot.map { String($0.runs.count) } ?? "—")
                Metric(title: "剩余名额", value: remainingSlots, unit: "个")
            }
            Divider().overlay(Theme.line)
            if let snapshot {
                HStack {
                    Text("更新于 \(snapshot.fetchedAt.formatted(date: .omitted, time: .shortened))")
                        .foregroundStyle(Theme.subdued).font(.footnote)
                    Spacer()
                    if failed {
                        StatusPill(text: "显示上次数据", tint: Theme.warning)
                    }
                }
            } else if refreshing {
                HStack(spacing: 8) {
                    ProgressView().controlSize(.small)
                    Text("正在读取主网").font(.footnote).foregroundStyle(Theme.subdued)
                }
            } else if failed {
                Text("网络连接失败，下拉重试").font(.footnote).foregroundStyle(Theme.warning)
            }
        }
        .card(.accent)
    }

    private var remainingSlots: String {
        guard let snapshot, !snapshot.runs.isEmpty else { return "—" }
        let counts = snapshot.runs.compactMap { snapshot.capacities[$0.id]?.remaining }
        guard counts.count == snapshot.runs.count else { return "—" }
        return counts.reduce(0, +).formatted()
    }

    private var runList: some View {
        VStack(alignment: .leading, spacing: 12) {
            SectionHeading(title: "当前轮次", detail: snapshot.map { "\($0.runs.count) 轮" })
            if let snapshot, snapshot.runs.isEmpty {
                Text("当前没有活跃轮次。").foregroundStyle(Theme.subdued).card()
            }
            ForEach(snapshot?.runs ?? []) { run in
                NavigationLink {
                    RunPage(run: run, capacity: snapshot?.capacities[run.id], save: save)
                } label: {
                VStack(alignment: .leading, spacing: 10) {
                    HStack(alignment: .center) {
                        Text(run.name.isEmpty ? run.id : run.name).font(.headline.monospaced())
                        Spacer(minLength: 10)
                        if let slots = snapshot?.capacities[run.id] {
                            StatusPill(text: "余 \(slots.remaining) 位", tint: slots.remaining > 0 ? Theme.accent : Theme.warning, showDot: false)
                        }
                            Image(systemName: "chevron.right").font(.caption).foregroundStyle(Theme.subdued)
                        }
                    if let slots = snapshot?.capacities[run.id] {
                        ProgressView(value: Double(slots.active), total: Double(slots.maximum))
                            .tint(Theme.accent)
                            .accessibilityLabel("轮次已用名额")
                        Text("活跃 \(slots.active) / 容量 \(slots.maximum)")
                            .font(.caption).foregroundStyle(Theme.subdued).monospacedDigit()
                    } else {
                        Text("暂无名额数据").font(.caption).foregroundStyle(Theme.subdued)
                    }
                }
                .card()
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func refresh() async {
        guard !refreshing else { return }
        refreshing = true
        defer { refreshing = false }
        async let capacities = MonitorAPI.runCapacities()
        do {
            let runs = try await MonitorAPI.activeRuns()
            guard !Task.isCancelled else { return }
            let fetchedAt = Date.now
            snapshot = NetworkSnapshot(runs: runs, capacities: [:], fetchedAt: fetchedAt)
            failed = false
            let extras = await capacities
            guard !Task.isCancelled else { return }
            snapshot = NetworkSnapshot(runs: runs, capacities: extras, fetchedAt: fetchedAt)
        } catch {
            if !Task.isCancelled { failed = true }
        }
    }

    private func save(_ miner: SavedMiner) {
        guard !board.websiteEntries.contains(where: { $0.watch.project == "iota" && $0.watch.address == miner.id }) else { return }
        let entries = [miner] + localSaved.filter { $0.id != miner.id }
        if let data = try? JSONEncoder().encode(entries) { savedData = data }
    }

    private func remove(_ id: String) {
        if let data = try? JSONEncoder().encode(localSaved.filter { $0.id != id }) { savedData = data }
    }
}

private struct WebsiteBoardInput: Equatable {
    let owner: UUID?
    let entries: [ProjectBoard.Entry]
}

struct MinersView: View {
    let saved: [SavedMiner]
    let save: (SavedMiner) -> Void
    let remove: (String) -> Void
    let websiteIDs: Set<String>
    @State private var input = ""
    @State private var selection: SavedMiner?
    @State private var invalidInput = false
    @FocusState private var editingInput: Bool

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 14) {
                    AddressInputField(placeholder: "Miner ID（5 开头，48 位）", text: $input, accessibilityID: "minerID", focus: $editingInput)
                    if invalidInput {
                        Label("请输入 5 开头的 48 位 Miner ID", systemImage: "exclamationmark.triangle.fill")
                            .font(.footnote).foregroundStyle(Theme.warning)
                    }
                    Button {
                        guard let id = MonitorAPI.minerID(from: input) else {
                            invalidInput = true
                            return
                        }
                        editingInput = false
                        invalidInput = false
                        selection = saved.first { $0.id == id } ?? SavedMiner(id: id, name: "")
                    } label: {
                        Text("查询收益").fontWeight(.semibold).frame(maxWidth: .infinity).padding(.vertical, 9)
                    }
                    .buttonStyle(.borderedProminent)
                    .foregroundStyle(Theme.background)
                }
                .card()

                if !saved.isEmpty {
                    SectionHeading(title: "我的设备", detail: "\(saved.count) 台")
                    VStack(spacing: 10) {
                        ForEach(saved) { miner in
                            HStack(spacing: 10) {
                                Button { selection = miner } label: {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(miner.name.isEmpty ? "IOTA 设备" : miner.name)
                                            .font(.headline).foregroundStyle(Theme.ink)
                                        Text(miner.id)
                                            .font(.caption.monospaced()).lineLimit(1)
                                            .truncationMode(.middle).foregroundStyle(Theme.subdued)
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .contentShape(Rectangle())
                                }.buttonStyle(.plain)
                                if websiteIDs.contains(miner.id) {
                                    Image(systemName: "icloud")
                                        .foregroundStyle(Theme.accent)
                                        .accessibilityLabel("从网站同步")
                                } else {
                                    Menu {
                                        Button("移除收藏", systemImage: "bookmark.slash", role: .destructive) { remove(miner.id) }
                                    } label: {
                                        Image(systemName: "ellipsis.circle")
                                            .foregroundStyle(Theme.subdued)
                                            .frame(width: 36, height: 36)
                                    }
                                    .accessibilityLabel("收藏选项")
                                }
                            }
                            .card()
                        }
                    }
                }
            }
            .padding(20)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Theme.background)
        .navigationTitle("查询 IOTA 收益")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar(.visible, for: .navigationBar)
        .navigationDestination(item: $selection) { miner in
            MinerPage(miner: miner, isSaved: saved.contains { $0.id == miner.id }, save: save, fromWebsite: websiteIDs.contains(miner.id))
        }
    }
}

extension SavedMiner: Hashable {}

struct RewardsView: View {
    let miner: SavedMiner
    let isSaved: Bool
    let save: (SavedMiner) -> Void
    let fromWebsite: Bool
    @State private var totals: RewardTotals?
    @State private var history: [RewardRecord]?
    @State private var loadingTotals = true
    @State private var loadingHistory = true
    @State private var totalsFailed = false
    @State private var historyFailed = false
    @State private var showingSave = false
    @State private var name = ""
    @State private var savedName: String?
    @State private var showAllRewards = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if let today = MinerRewards(totals: nil, history: history).recordedToday(at: .now) {
                    todayChart(today)
                }
                if let totals {
                    VStack(alignment: .leading, spacing: 10) {
                        SectionHeading(title: "累计记账", detail: "IOTA")
                        DashboardGrid {
                            DashboardStat(title: "累计收入", value: amount(totals.totalAmountEarned), accent: true)
                            DashboardStat(title: "累计已付", value: amount(totals.totalAmountPaid))
                        }
                        DashboardDisclosure("待支付与冻结") {
                            DashboardGrid {
                                DashboardStat(title: "待支付", value: amount(totals.totalAmountPending))
                                DashboardStat(title: "冻结", value: amount(totals.totalAmountFrozen))
                            }
                        }
                        if totalsFailed {
                            Text("更新失败 · 上次记账").font(.caption).foregroundStyle(Theme.warning)
                        }
                    }.card()
                } else if loadingTotals {
                    Label("正在读取累计记账…", systemImage: "clock").font(.footnote).foregroundStyle(Theme.subdued).card()
                } else {
                    Text("暂时无法读取累计收益。").foregroundStyle(Theme.subdued).card()
                }
                DashboardDisclosure("地址与收藏") {
                    CopyableAddressRow(label: "公开 Miner ID", value: miner.id)
                    if fromWebsite {
                        Label("网站已同步", systemImage: "icloud")
                            .font(.footnote).foregroundStyle(Theme.accent)
                    } else {
                        Button {
                            name = savedName ?? miner.name
                            showingSave = true
                        } label: {
                            Label(isSaved || savedName != nil ? "编辑收藏名称" : "收藏此设备",
                                  systemImage: isSaved || savedName != nil ? "bookmark.fill" : "bookmark")
                                .font(.subheadline.weight(.semibold))
                        }.buttonStyle(.bordered)
                    }
                }.card()
                SectionHeading(title: "最近记录", detail: history.map { "\($0.count) 条" })
                if historyFailed && history != nil {
                    Text("更新失败 · 上次记录").font(.caption).foregroundStyle(Theme.warning)
                }
                if loadingHistory && history == nil {
                    Label("正在读取收益记录…", systemImage: "clock").font(.footnote).foregroundStyle(Theme.subdued).card()
                } else {
                    if let history {
                        if history.isEmpty {
                            Text("这个地址暂无收益记录。").foregroundStyle(Theme.subdued).card()
                        } else {
                            LazyVStack(spacing: 0) {
                                ForEach(Array(history.prefix(showAllRewards ? history.count : 3).enumerated()), id: \.element.id) { index, record in
                                    if index > 0 { Divider().overlay(Theme.line).padding(.vertical, 10) }
                                    HStack(alignment: .center) {
                                        VStack(alignment: .leading, spacing: 3) {
                                            Text(status(record.status))
                                                .font(.subheadline.weight(.medium))
                                                .foregroundStyle(statusColor(record.status))
                                            Text(record.date, format: .dateTime.month().day().hour().minute())
                                                .font(.caption).foregroundStyle(Theme.subdued).monospacedDigit()
                                        }
                                        Spacer()
                                        Text("\(amount(record.amount)) IOTA")
                                            .font(.subheadline.weight(.semibold))
                                            .foregroundStyle(Theme.ink)
                                            .monospacedDigit()
                                    }
                                }
                                if history.count > 3 {
                                    Button(showAllRewards ? "收起" : "查看全部 \(history.count) 条") {
                                        showAllRewards.toggle()
                                    }.font(.footnote).frame(minHeight: 44)
                                }
                            }.card()
                        }
                    } else {
                        Text("读取失败，下拉重试").foregroundStyle(Theme.subdued).card()
                    }
                }
            }
            .padding(20)
        }
        .background(Theme.background)
        .navigationTitle((savedName ?? miner.name).isEmpty ? "IOTA 收益" : (savedName ?? miner.name))
        .navigationBarTitleDisplayMode(.inline)
        .task { await refresh() }
        .refreshable { await refresh() }
        .alert("收藏设备", isPresented: $showingSave) {
            TextField("设备名称（可选）", text: $name)
            Button("取消", role: .cancel) {}
            Button("保存") {
                let cleaned = String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(60))
                save(SavedMiner(id: miner.id, name: cleaned))
                savedName = cleaned
            }
        } message: {
            Text("收藏保存在这台 iPhone 上。")
        }
    }

    private func todayChart(_ records: [RewardRecord]) -> some View {
        let total = records.reduce(Decimal(0)) { $0 + $1.amount }
        let hongKong = TimeZone(identifier: "Asia/Hong_Kong")!
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = hongKong
        let bars = Dictionary(grouping: records) { calendar.dateInterval(of: .hour, for: $0.date)!.start }
            .mapValues { $0.reduce(Decimal(0)) { $0 + $1.amount } }
            .sorted { $0.key < $1.key }
        return VStack(alignment: .leading, spacing: 12) {
            ReadingValue(metric: .init(label: "今日收益", value: .number(total), unit: "IOTA"), stale: false, compact: false)
            if !bars.isEmpty {
                Chart(bars, id: \.key) { bar in
                    BarMark(
                        x: .value("记账时间", bar.key, unit: .hour),
                        y: .value("IOTA", NSDecimalNumber(decimal: bar.value).doubleValue)
                    )
                    .cornerRadius(4)
                    .foregroundStyle(
                        LinearGradient(colors: [Theme.accent, Theme.accent.opacity(0.45)], startPoint: .top, endPoint: .bottom)
                    )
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
                .chartXScale(domain: calendar.startOfDay(for: .now)...calendar.startOfDay(for: .now).addingTimeInterval(86400))
                .frame(height: 140)
                .environment(\.calendar, calendar)
                .environment(\.timeZone, hongKong)
            }
            Text("香港时间 · 含待结算，非实际到账")
                .font(.caption).foregroundStyle(Theme.subdued)
        }.card(.accent)
    }

    private func refresh() async {
        async let totals: Void = refreshTotals()
        await refreshHistory()
        await totals
    }

    private func refreshTotals() async {
        loadingTotals = true
        defer { loadingTotals = false }
        let next = try? await MonitorAPI.rewardTotals(for: miner.id)
        guard !Task.isCancelled else { return }
        totalsFailed = next == nil
        if let next { totals = next }
    }

    private func refreshHistory() async {
        loadingHistory = true
        defer { loadingHistory = false }
        let next = await MonitorAPI.rewardHistory(for: miner.id)
        guard !Task.isCancelled else { return }
        historyFailed = next == nil
        if let next { history = next }
    }

    private func amount(_ value: Decimal) -> String {
        value.formatted(.number.precision(.fractionLength(0...8)))
    }

    private func status(_ value: String) -> String {
        switch value.lowercased() {
        case "paid": "已付"
        case "pending": "待结算"
        case "settled": "已结算"
        case "frozen": "冻结"
        case "forfeit", "forfeited": "已作废"
        default: value
        }
    }

    private func statusColor(_ value: String) -> Color {
        switch value.lowercased() {
        case "paid", "settled": Theme.accent
        case "frozen", "forfeit", "forfeited": Theme.warning
        default: Theme.ink
        }
    }
}

struct Metric: View {
    let title: String
    let value: String
    var unit: String = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.caption).foregroundStyle(Theme.subdued)
            Text(value).font(.system(.title, design: .rounded, weight: .bold))
                .foregroundStyle(Theme.ink)
                .monospacedDigit().minimumScaleFactor(0.55).lineLimit(1)
                .contentTransition(.numericText())
            if !unit.isEmpty { Text(unit).font(.caption.weight(.semibold)).foregroundStyle(Theme.accent) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

struct ReadingValue: View {
    let metric: ProjectReading.Metric
    let stale: Bool
    let compact: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(stale ? "\(metric.label) · 上次" : metric.label)
                .font(.caption)
                .foregroundStyle(stale ? Theme.warning : Theme.subdued)
            Text(metric.display)
                .font((compact ? Font.subheadline : .title3).weight(.semibold))
                .monospacedDigit()
                .foregroundStyle(metric.isOffline ? Theme.warning : compact && !stale ? Theme.accent : Theme.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.65)
                .contentTransition(.numericText())
        }.accessibilityElement(children: .combine)
    }
}
