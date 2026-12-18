import BackgroundTasks
import Foundation
import UIKit

/// Opportunistic background refresh so the next launch opens with recent device and local reading data.
enum BackgroundRefresh {
    static let identifier = "site.iotahome.watch.refresh"
    static let minimumInterval: TimeInterval = 15 * 60

    static func register() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: identifier, using: nil) { task in
            guard let refresh = task as? BGAppRefreshTask else {
                task.setTaskCompleted(success: false)
                return
            }
            let work = Task { @MainActor in
                let ok = await run()
                refresh.setTaskCompleted(success: ok)
                schedule()
            }
            refresh.expirationHandler = {
                work.cancel()
            }
        }
    }

    static func schedule() {
        BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: identifier)
        let request = BGAppRefreshTaskRequest(identifier: identifier)
        request.earliestBeginDate = Date(timeIntervalSinceNow: minimumInterval)
        do {
            try BGTaskScheduler.shared.submit(request)
        } catch {
            #if DEBUG
            print("IOTA-QA background schedule failed", error.localizedDescription)
            #endif
        }
    }

    /// Refreshes the cached device fleet and local project readings. Returns true when device data was updated live.
    @MainActor
    static func run() async -> Bool {
        let account = MobileAccount()
        guard account.hasStoredSession else {
            #if DEBUG
            print("IOTA-QA background refresh skipped: signed out")
            #endif
            return false
        }
        await account.load(syncStoreKit: false, loadAddresses: false)
        guard !Task.isCancelled, account.accountID != nil else { return false }

        let fleet = DeviceFleetStore()
        await fleet.refresh(using: account)
        guard !Task.isCancelled else { return false }
        let fleetFresh = fleet.loaded && !fleet.isStale

        let board = ProjectBoard()
        await board.refresh(iota: loadSavedMiners().map(\.id), includeChainScan: false)
        guard !Task.isCancelled else { return false }

        #if DEBUG
        print("IOTA-QA background refresh", fleetFresh, fleet.devices.count)
        #endif
        return fleetFresh
    }

    @MainActor
    private static func loadSavedMiners() -> [SavedMiner] {
        guard let data = UserDefaults.standard.data(forKey: "savedMiners"),
              let miners = try? JSONDecoder().decode([SavedMiner].self, from: data) else { return [] }
        return miners
    }
}
