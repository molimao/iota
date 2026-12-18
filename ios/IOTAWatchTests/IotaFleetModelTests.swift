import XCTest
@testable import IOTAWatch

@MainActor
final class IotaFleetModelTests: XCTestCase {
    private let miner = SavedMiner(id: "5Miner", name: "Mac")

    func testRewardsFailureAndPartialFailureKeepPreviousValues() async throws {
        let stub = FleetStub()
        await stub.setRuns([TestFixtures.trainingRun()])
        await stub.setLocate(matches: ["5Miner": TestFixtures.officialMiner(hotkey: "5Miner", throughput: 10)], complete: true)
        await stub.setRewards(TestFixtures.rewards(earned: 100, today: 2))
        let model = makeModel(stub)

        await model.refresh(miners: [miner])
        var device = try XCTUnwrap(model.devices.first)
        XCTAssertEqual(device.lifetimeUnits, 100)
        XCTAssertEqual(device.todayUnits, 2)
        XCTAssertEqual(device.status, .contributing)
        XCTAssertFalse(device.earningsStale)
        XCTAssertFalse(device.statusStale)

        await stub.setRewards(nil)
        await model.refresh(miners: [miner])
        device = try XCTUnwrap(model.devices.first)
        XCTAssertEqual(device.lifetimeUnits, 100)
        XCTAssertEqual(device.todayUnits, 2)
        XCTAssertTrue(device.earningsStale)
        XCTAssertFalse(device.statusStale)

        // Totals failed but history succeeded: keep the previous totals, mark stale.
        await stub.setRewards(MinerRewards(totals: nil, history: []))
        await model.refresh(miners: [miner])
        device = try XCTUnwrap(model.devices.first)
        XCTAssertEqual(device.lifetimeUnits, 100)
        XCTAssertTrue(device.earningsStale)
    }

    func testStatusFailureAndIncompleteLocateKeepLastKnownStatus() async throws {
        let stub = FleetStub()
        await stub.setRuns([TestFixtures.trainingRun()])
        await stub.setLocate(matches: ["5Miner": TestFixtures.officialMiner(hotkey: "5Miner", throughput: 10)], complete: true)
        await stub.setRewards(TestFixtures.rewards(earned: 10))
        let model = makeModel(stub)
        await model.refresh(miners: [miner])
        XCTAssertEqual(model.devices.first?.status, .contributing)

        await stub.setRuns([], fail: true)
        await model.refresh(miners: [miner])
        var device = try XCTUnwrap(model.devices.first)
        XCTAssertEqual(device.status, .contributing)
        XCTAssertEqual(device.official?.hotkey, "5Miner")
        XCTAssertTrue(device.statusStale)

        await stub.setRuns([TestFixtures.trainingRun()], fail: false)
        await stub.setLocate(matches: [:], complete: false)
        await model.refresh(miners: [miner])
        device = try XCTUnwrap(model.devices.first)
        XCTAssertEqual(device.status, .contributing)
        XCTAssertTrue(device.statusStale)
    }

    func testRefreshQueuedWhileLoadingRunsAgain() async throws {
        let gate = RewardGate()
        let stub = FleetStub()
        await stub.setRuns([TestFixtures.trainingRun()])
        await stub.setLocate(matches: [:], complete: true)
        let model = IotaFleetModel(dataSource: IotaFleetDataSource(
            rewards: { _ in await gate.next() },
            activeRuns: { try await stub.activeRuns() },
            locate: { ids, runs, _ in await stub.locate(ids, runs) },
            usdPrice: { nil }
        ))

        let firstTask = Task { await model.refresh(miners: [miner]) }
        try await waitUntil { await gate.calls == 1 }
        let secondTask = Task { await model.refresh(miners: [miner]) }
        try await Task.sleep(for: .milliseconds(40))

        await gate.resume(TestFixtures.rewards(earned: 100))
        try await waitUntil { await gate.calls == 2 }
        await gate.resume(TestFixtures.rewards(earned: 200))
        await firstTask.value
        await secondTask.value

        let calls = await gate.calls
        XCTAssertEqual(calls, 2)
        XCTAssertEqual(model.devices.first?.lifetimeUnits, 200)
        XCTAssertFalse(model.devices.first?.earningsStale ?? true)
    }

    private func makeModel(_ stub: FleetStub) -> IotaFleetModel {
        IotaFleetModel(dataSource: IotaFleetDataSource(
            rewards: { _ in await stub.nextRewards() },
            activeRuns: { try await stub.activeRuns() },
            locate: { ids, runs, _ in await stub.locate(ids, runs) },
            usdPrice: { await stub.usd }
        ))
    }
}

private actor FleetStub {
    private var rewardsResult: MinerRewards?
    private var runs: [TrainingRun] = []
    private var runsFail = false
    private var matches: [String: OfficialMiner] = [:]
    private var complete = true
    private(set) var usd: Double? = 1.0

    func setRewards(_ value: MinerRewards?) { rewardsResult = value }
    func setRuns(_ value: [TrainingRun], fail: Bool = false) {
        runs = value
        runsFail = fail
    }
    func setLocate(matches value: [String: OfficialMiner], complete value2: Bool) {
        matches = value
        complete = value2
    }
    func nextRewards() -> MinerRewards? { rewardsResult }
    func activeRuns() throws -> [TrainingRun] {
        if runsFail { throw URLError(.timedOut) }
        return runs
    }
    func locate(_ ids: Set<String>, _ runs: [TrainingRun]) -> (matches: [String: OfficialMiner], complete: Bool) {
        (matches.filter { ids.contains($0.key) }, complete)
    }
}

private actor RewardGate {
    private var continuations: [CheckedContinuation<MinerRewards?, Never>] = []
    private(set) var calls = 0

    func next() async -> MinerRewards? {
        calls += 1
        return await withCheckedContinuation { continuations.append($0) }
    }

    func resume(_ value: MinerRewards?) {
        guard !continuations.isEmpty else { return }
        continuations.removeFirst().resume(returning: value)
    }
}
