import Foundation
import XCTest
@testable import IOTAWatch

enum TestFixtures {
    static func makeDefaults() -> (defaults: UserDefaults, suiteName: String) {
        let name = "IOTAWatchTests.\(UUID().uuidString)"
        let defaults = UserDefaults(suiteName: name)!
        defaults.removePersistentDomain(forName: name)
        return (defaults, name)
    }

    static func fleetResponse(deviceNames: [String], needsAttention: Bool = false) throws -> MobileFleetResponse {
        let devices = deviceNames.enumerated().map { index, name in
            """
            {
              "id": "device-\(index)",
              "name": "\(name)",
              "hardware": "Apple M3",
              "bindings": [{"id": "b-\(index)", "project": "iota", "identifier": "5Test\(index)", "worker": "iota"}],
              "agent": {
                "online": true, "lastSeen": "2026-12-18T08:30:00Z", "phase": "working",
                "needsAttention": \(needsAttention ? "true" : "false"), "appRunning": true, "workerRunning": true,
                "version": "1.0.27", "platform": "macos", "monitorOnly": false,
                "canControl": true, "canUpdate": true, "updateAvailable": false, "latestVersion": "1.0.28",
                "recovery": "enabled", "recoveryEnabled": true, "gpus": [], "miners": []
              }
            }
            """
        }.joined(separator: ",")
        let json = """
        {"plan": "free", "projectDeviceLimit": 3, "serverTime": 1765872000000, "devices": [\(devices)], "batches": []}
        """
        return try JSONDecoder().decode(MobileFleetResponse.self, from: Data(json.utf8))
    }

    static func officialMiner(hotkey: String = "5Test", throughput: Double = 10, isActive: Bool = true) -> OfficialMiner {
        OfficialMiner(
            hotkey: hotkey,
            coldkey: "coldkey",
            timestamp: Date.now.timeIntervalSince1970,
            layer: 1,
            activationCount: 5,
            throughput: throughput,
            isActive: isActive,
            registrationTime: 0,
            runId: "run-1",
            locationName: nil,
            locationCountry: nil
        )
    }

    static func trainingRun(id: String = "run-1") -> TrainingRun {
        TrainingRun(runId: id, name: id, state: "active", metadata: nil)
    }

    static func rewards(earned: Decimal, today: Decimal = 0) -> MinerRewards {
        let totals = RewardTotals(
            totalAmountEarned: earned,
            totalAmountPaid: earned,
            totalAmountPending: 0,
            totalAmountFrozen: 0
        )
        let history = today > 0
            ? [RewardRecord(id: 1, date: .now, amount: today, status: "settled")]
            : []
        return MinerRewards(totals: totals, history: history)
    }
}

@MainActor
func waitUntil(_ condition: @escaping () async -> Bool, timeout: TimeInterval = 3) async throws {
    let deadline = Date().addingTimeInterval(timeout)
    while !(await condition()) {
        if Date() > deadline {
            XCTFail("Timed out waiting for condition")
            return
        }
        try await Task.sleep(for: .milliseconds(10))
    }
}
