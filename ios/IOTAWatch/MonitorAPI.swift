import Foundation

@MainActor
func readInParallel<Input: Sendable, Output: Sendable>(
    _ inputs: [Input], limit: Int = 3,
    load: @escaping @Sendable (Input) async -> Output,
    apply: (Input, Output) -> Void
) async {
    await withTaskGroup(of: (Input, Output).self) { group in
        var remaining = inputs.makeIterator()
        for _ in 0..<min(limit, inputs.count) {
            guard let input = remaining.next() else { break }
            group.addTask { (input, await load(input)) }
        }
        for await (input, output) in group {
            guard !Task.isCancelled else { return }
            apply(input, output)
            if let input = remaining.next() {
                group.addTask { (input, await load(input)) }
            }
        }
    }
}

enum MobileEndpoint {
    #if DEBUG
  private static func isPrivateLANHost(_ host: String) -> Bool {
        if host == "localhost" || host == "127.0.0.1" { return true }
        let parts = host.split(separator: ".").compactMap { Int($0) }
        guard parts.count == 4, parts.allSatisfy({ (0...255).contains($0) }) else { return false }
        if parts[0] == 10 { return true }
        if parts[0] == 192, parts[1] == 168 { return true }
        if parts[0] == 172, (16...31).contains(parts[1]) { return true }
        return false
    }

    static func applyLaunchArguments() {
        let args = ProcessInfo.processInfo.arguments
        guard let index = args.firstIndex(of: "-IOTAMobileAPIBaseURL"), index + 1 < args.count else { return }
        let value = args[index + 1].trimmingCharacters(in: .whitespacesAndNewlines)
        guard !value.isEmpty else { return }
        UserDefaults.standard.set(value, forKey: "IOTAMobileAPIBaseURL")
    }
    #endif

    static var origin: URL? {
        #if DEBUG
        if let value = UserDefaults.standard.string(forKey: "IOTAMobileAPIBaseURL") {
            guard let url = URL(string: value), let host = url.host?.lowercased(),
                  url.user == nil, url.password == nil, url.query == nil, url.fragment == nil,
                  url.path.isEmpty || url.path == "/" else { return nil }
            if isPrivateLANHost(host), url.scheme == "http" || url.scheme == "https" { return url }
            if url.scheme == "https", !["iotahome.site", "www.iotahome.site", "api.iotahome.site"].contains(host) { return url }
            return nil
        }
        #endif
        return URL(string: "https://iotahome.site")!
    }
}

struct RunMetadata: Decodable, Hashable {
    let description: String?
    let modelName: String?
    let modelSize: String?
    let nSplits: Int?
}

struct TrainingRun: Decodable, Identifiable, Hashable {
    let runId: String
    let name: String
    let state: String
    let metadata: RunMetadata?
    var id: String { runId }
}

struct OfficialMiner: Decodable, Identifiable, Hashable {
    let hotkey: String
    let coldkey: String
    let timestamp: Double
    let layer: Double
    let activationCount: Double
    let throughput: Double
    let isActive: Bool
    let registrationTime: Double
    let runId: String?
    let locationName: String?
    let locationCountry: String?
    var id: String { hotkey }

    var sampledAt: Date { Date(timeIntervalSince1970: timestamp) }
    var throughputPerHour: Double { throughput * 3600 }
}

struct RunProgress: Decodable, Hashable {
    let activationCount: Double
    let totalActivations: Double
    let tokenCount: Double
    let totalTokens: Double
    let loss: Double?
}

struct TrainingPoint: Identifiable, Hashable {
    let epoch: Int
    let tokens: Double?
    let contribution: Double?
    let rank: Double?
    let participants: Double?
    let throughput: Double?
    var id: Int { epoch }
}

struct RunCapacity {
    let active: Int
    let maximum: Int
    let remaining: Int
}

struct NetworkSnapshot {
    let runs: [TrainingRun]
    let capacities: [String: RunCapacity]
    let fetchedAt: Date
}

struct RewardTotals: Decodable {
    let totalAmountEarned: Decimal
    let totalAmountPaid: Decimal
    let totalAmountPending: Decimal
    let totalAmountFrozen: Decimal
}

struct RewardRecord: Identifiable {
    let id: Int
    let date: Date
    let amount: Decimal
    let status: String
}

struct MinerRewards {
    let totals: RewardTotals?
    let history: [RewardRecord]?

    var hasData: Bool { totals != nil || history != nil }

    func recordedToday(at now: Date) -> [RewardRecord]? {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Asia/Hong_Kong")!
        let midnight = calendar.startOfDay(for: now)
        return history?.filter { record in
            record.date >= midnight && record.date <= now && ["pending", "settled"].contains(record.status.lowercased())
        }
    }
}

/// Coalesces concurrent full miner-list downloads per run and keeps them briefly.
/// Overview, the IOTA page and miner detail can all ask for the same run at once.
actor RunMinersCache {
    static let shared = RunMinersCache()
    private struct Entry {
        let value: [OfficialMiner]
        let storedAt: Date
    }
    private struct Flight {
        let id: UUID
        let task: Task<[OfficialMiner]?, Never>
    }

    private var entries: [String: Entry] = [:]
    private var flights: [String: Flight] = [:]
    var ttl: TimeInterval = 20

    func miners(on runID: String, force: Bool,
                load: @escaping @Sendable () async -> [OfficialMiner]?) async -> [OfficialMiner]? {
        if !force, let entry = entries[runID], Date.now.timeIntervalSince(entry.storedAt) < ttl {
            return entry.value
        }
        if let flight = flights[runID] { return await flight.task.value }
        let id = UUID()
        let task = Task { await load() }
        flights[runID] = Flight(id: id, task: task)
        let value = await task.value
        if flights[runID]?.id == id {
            flights[runID] = nil
            if let value {
                entries[runID] = Entry(value: value, storedAt: .now)
            }
        }
        return value
    }

    func invalidate() {
        entries.removeAll()
    }

    func setTTL(_ seconds: TimeInterval) {
        ttl = seconds
    }
}

enum MonitorAPI {
    private static let base = URL(string: "https://iota-web.api.macrocosmos.ai/mainnet")!

    static func minerID(from input: String) -> String? {
        let id = input.trimmingCharacters(in: .whitespacesAndNewlines)
        return id.range(of: "^5[1-9A-HJ-NP-Za-km-z]{47}$", options: .regularExpression) == nil ? nil : id
    }

    static func activeRuns() async throws -> [TrainingRun] {
        try await get("runs", as: Runs.self).runs.filter { $0.state == "active" }.sorted {
            $0.id.compare($1.id, options: [.numeric]) == .orderedDescending
        }
    }

    static func runCapacities() async -> [String: RunCapacity] {
        (try? await get("v1/runs_occupancy", as: Occupancy.self))?.capacities ?? [:]
    }

    static func miners(on runID: String, forceRefresh: Bool = false) async -> [OfficialMiner]? {
        guard let safe = runID.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) else { return nil }
        return await RunMinersCache.shared.miners(on: runID, force: forceRefresh) {
            guard let listed = try? await get("miners?run_id=\(safe)", as: MinerList.self) else { return nil }
            return listed.miners
        }
    }

    static func invalidateRunCache() async {
        await RunMinersCache.shared.invalidate()
    }

    static func progress(on runID: String) async -> RunProgress? {
        guard let safe = runID.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) else { return nil }
        return try? await get("progress?run_id=\(safe)", as: RunProgress.self)
    }

    static func locate(_ ids: Set<String>, in runs: [TrainingRun],
                       forceRefresh: Bool = false) async -> (matches: [String: OfficialMiner], complete: Bool) {
        await withTaskGroup(of: [OfficialMiner]?.self) { group in
            for run in runs.prefix(12) {
                group.addTask { await miners(on: run.id, forceRefresh: forceRefresh) }
            }
            var matches = [String: OfficialMiner]()
            var complete = runs.count <= 12
            for await list in group {
                guard let list else { complete = false; continue }
                for miner in list where ids.contains(miner.hotkey) && matches[miner.hotkey] == nil {
                    matches[miner.hotkey] = miner
                }
                if matches.count == ids.count {
                    group.cancelAll()
                    break
                }
            }
            return (matches, complete)
        }
    }

    /// Returns nil when the request fails so callers can distinguish "no records" from "could not load".
    static func training(runID: String, hotkey: String) async -> [TrainingPoint]? {
        guard let run = runID.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed),
              let id = hotkey.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) else { return nil }
        let prefix = "v1/epoch_miner_scores/runs/\(run)/hotkeys/\(id)"
        async let metrics = try? get("\(prefix)/metrics?period=week", as: EpochSeries.self)
        async let throughput = try? get("\(prefix)/throughput?period=week", as: ThroughputSeries.self)
        let series = await metrics
        let rates = await throughput
        guard let series,
              series.epochs.count == series.tokenCounts.count,
              series.epochs.count == series.actContributionPercs.count,
              series.epochs.count == series.activationRanks.count,
              series.epochs.count == series.numHotkeysInEpochs.count else { return nil }
        var rateByEpoch: [Int: Double] = [:]
        if let rates, rates.epochs.count == rates.throughputs.count {
            for (epoch, value) in zip(rates.epochs, rates.throughputs) { rateByEpoch[Int(epoch)] = value }
        }
        return zip(series.epochs, zip(series.tokenCounts, zip(series.actContributionPercs, zip(series.activationRanks, series.numHotkeysInEpochs))))
            .map { epoch, rest in
                let (tokens, rest2) = rest
                let (contribution, rest3) = rest2
                let (rank, participants) = rest3
                return TrainingPoint(epoch: Int(epoch), tokens: tokens, contribution: contribution, rank: rank, participants: participants, throughput: rateByEpoch[Int(epoch)])
            }
            .sorted { $0.epoch > $1.epoch }
    }

    /// Returns nil when both calls fail. A partial result with either totals or history is still returned.
    static func rewards(for id: String) async -> MinerRewards? {
        async let total = try? rewardTotals(for: id)
        async let history = rewardHistory(for: id)
        let result = await MinerRewards(totals: total, history: history)
        return result.hasData ? result : nil
    }

    static func rewardHistory(for id: String) async -> [RewardRecord]? {
        (try? await get("v1/entitlements/history/hotkey/\(id)", as: History.self))?.records
    }

    static func fetchQuotes(projects: [String]) async -> [String: Double] {
        guard !projects.isEmpty, let origin = MobileEndpoint.origin else { return [:] }
        var request = URLRequest(url: origin.appending(path: "/api/mobile/v1/quotes"), timeoutInterval: 16)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONEncoder().encode(["projects": Array(Set(projects))])
        guard let (data, response) = try? await URLSession.shared.data(for: request),
              let code = (response as? HTTPURLResponse)?.statusCode, code == 200,
              let decoded = try? JSONDecoder().decode(QuoteResponse.self, from: data) else { return [:] }
        return decoded.quotes
    }

    private struct QuoteResponse: Decodable {
        let quotes: [String: Double]
    }

    static func usdPerToken(project: String, quotes: [String: Double] = [:]) -> Double? {
        if let value = quotes[project], value > 0 { return value }
        if project == "bnt" { return 0.16 }
        return nil
    }

    static func fetchUsdPrice() async -> Double? {
        guard let url = URL(string: "https://api.coingecko.com/api/v3/simple/price?ids=iota-2&vs_currencies=usd") else { return nil }
        var request = URLRequest(url: url, timeoutInterval: 10)
        request.cachePolicy = .returnCacheDataElseLoad
        guard let (data, response) = try? await URLSession.shared.data(for: request),
              let http = response as? HTTPURLResponse, http.statusCode == 200,
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: [String: Double]],
              let usd = json["iota-2"]?["usd"], usd > 0 else { return nil }
        return usd
    }

    static func rewardTotals(for id: String) async throws -> RewardTotals {
        try await get("v1/entitlements/totals/hotkey/\(id)", as: RewardTotals.self)
    }

    private static func endpoint(_ path: String) -> URL {
        let parts = path.split(separator: "?", maxSplits: 1).map(String.init)
        let url = base.appending(path: parts[0])
        guard parts.count == 2, var components = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return url }
        components.percentEncodedQuery = parts[1]
        return components.url ?? url
    }

    private static func get<Value: Decodable>(_ path: String, as type: Value.Type) async throws -> Value {
        var request = URLRequest(url: endpoint(path))
        request.timeoutInterval = 15
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, http.statusCode == 200 else {
            throw URLError(.badServerResponse)
        }
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return try decoder.decode(type, from: data)
    }

    private struct MinerList: Decodable { let miners: [OfficialMiner] }
    private struct EpochSeries: Decodable {
        let epochs: [Double]
        let tokenCounts: [Double]
        let actContributionPercs: [Double]
        let activationRanks: [Double]
        let numHotkeysInEpochs: [Double]
    }
    private struct ThroughputSeries: Decodable {
        let epochs: [Double]
        let throughputs: [Double]
    }

    private struct Runs: Decodable {
        let runs: [TrainingRun]
    }

    private struct Occupancy: Decodable {
        let runIds: [String]
        let activeMiners: [Int]
        let maxMiners: [Int]
        let slotsRemaining: [Int]

        var capacities: [String: RunCapacity] {
            var result: [String: RunCapacity] = [:]
            for (id, counts) in zip(runIds, zip(zip(activeMiners, maxMiners), slotsRemaining)) {
                let ((active, maximum), remaining) = counts
                if maximum > 0 && (0...maximum).contains(active) && (0...maximum).contains(remaining) {
                    result[id] = RunCapacity(active: active, maximum: maximum, remaining: remaining)
                }
            }
            return result
        }
    }

    private struct History: Decodable {
        let alphaAmounts: [Decimal]
        let timestamps: [Double]
        let statuses: [String]

        var records: [RewardRecord]? {
            guard alphaAmounts.count == timestamps.count, timestamps.count == statuses.count else { return nil }
            return timestamps.indices
                .map { RewardRecord(id: $0, date: Date(timeIntervalSince1970: timestamps[$0]), amount: alphaAmounts[$0], status: statuses[$0]) }
                .filter { $0.date <= .now }
                .sorted { $0.date > $1.date }
        }
    }
}
