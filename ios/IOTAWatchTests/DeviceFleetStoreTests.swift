import XCTest
@testable import IOTAWatch

@MainActor
final class DeviceFleetStoreTests: XCTestCase {
    private var defaults: UserDefaults!
    private var suiteName: String!
    private let accountID = UUID()

    override func setUp() async throws {
        (defaults, suiteName) = TestFixtures.makeDefaults()
    }

    override func tearDown() async throws {
        defaults.removePersistentDomain(forName: suiteName)
    }

    func testCacheRestoresOnColdStartAndMarksStale() async throws {
        let response = try TestFixtures.fleetResponse(deviceNames: ["Mac mini"])
        let store = DeviceFleetStore(defaults: defaults)
        await store.refresh(accountID: accountID, isSignedIn: true) { response }
        XCTAssertEqual(store.devices.map(\.name), ["Mac mini"])
        XCTAssertTrue(store.loaded)
        XCTAssertFalse(store.isStale)
        XCTAssertNotNil(store.loadedAt)

        let cold = DeviceFleetStore(defaults: defaults)
        await cold.refresh(accountID: accountID, isSignedIn: true) {
            throw URLError(.notConnectedToInternet)
        }
        XCTAssertEqual(cold.devices.map(\.name), ["Mac mini"])
        XCTAssertTrue(cold.loaded)
        XCTAssertTrue(cold.isStale)
        XCTAssertNotNil(cold.loadedAt)
        XCTAssertNotNil(cold.errorMessage)
        XCTAssertTrue(cold.controllableOnlineDevices.isEmpty)
    }

    func testFailureAfterLiveLoadKeepsDevicesAndBlocksActions() async throws {
        let response = try TestFixtures.fleetResponse(deviceNames: ["Mac Studio", "Mac mini"])
        let store = DeviceFleetStore(defaults: defaults)
        await store.refresh(accountID: accountID, isSignedIn: true) { response }
        await store.refresh(accountID: accountID, isSignedIn: true) {
            throw URLError(.timedOut)
        }
        XCTAssertEqual(store.devices.count, 2)
        XCTAssertTrue(store.loaded)
        XCTAssertTrue(store.isStale)
        XCTAssertNotNil(store.errorMessage)
        XCTAssertTrue(store.controllableOnlineDevices.isEmpty)
        XCTAssertTrue(store.updatableOnlineDevices.isEmpty)
    }

    func testRefreshQueuedWhileLoadingRunsAgain() async throws {
        let gate = FetchGate()
        let first = try TestFixtures.fleetResponse(deviceNames: ["First"])
        let second = try TestFixtures.fleetResponse(deviceNames: ["Second"])
        let store = DeviceFleetStore(defaults: defaults)

        let firstTask = Task {
            await store.refresh(accountID: accountID, isSignedIn: true) { try await gate.fetch() }
        }
        try await waitUntil { await gate.calls == 1 }
        let secondTask = Task {
            await store.refresh(accountID: accountID, isSignedIn: true) { try await gate.fetch() }
        }
        try await Task.sleep(for: .milliseconds(40))

        await gate.resume(first)
        try await waitUntil { await gate.calls == 2 }
        await gate.resume(second)
        await firstTask.value
        await secondTask.value

        let calls = await gate.calls
        XCTAssertEqual(calls, 2)
        XCTAssertEqual(store.devices.map(\.name), ["Second"])
        XCTAssertFalse(store.isStale)
    }

    func testAccountSwitchDropsPreviousAccountsCache() async throws {
        let response = try TestFixtures.fleetResponse(deviceNames: ["Mac mini"])
        let store = DeviceFleetStore(defaults: defaults)
        await store.refresh(accountID: accountID, isSignedIn: true) { response }
        XCTAssertEqual(store.devices.count, 1)

        let other = UUID()
        await store.refresh(accountID: other, isSignedIn: true) {
            throw URLError(.timedOut)
        }
        XCTAssertTrue(store.devices.isEmpty)
        XCTAssertFalse(store.loaded)

        let cold = DeviceFleetStore(defaults: defaults)
        await cold.refresh(accountID: accountID, isSignedIn: true) {
            throw URLError(.timedOut)
        }
        XCTAssertTrue(cold.devices.isEmpty)
    }

    func testStoredSessionWithoutProfileKeepsCacheUntilSignOut() async throws {
        let response = try TestFixtures.fleetResponse(deviceNames: ["Mac mini"])
        let store = DeviceFleetStore(defaults: defaults)
        await store.refresh(accountID: accountID, isSignedIn: true) { response }

        await store.refresh(accountID: nil, isSignedIn: true) { response }
        XCTAssertEqual(store.devices.count, 1)
        XCTAssertFalse(store.isStale)

        await store.refresh(accountID: nil, isSignedIn: false) { response }
        XCTAssertTrue(store.devices.isEmpty)
        XCTAssertFalse(store.loaded)

        let cold = DeviceFleetStore(defaults: defaults)
        await cold.refresh(accountID: accountID, isSignedIn: true) {
            throw URLError(.timedOut)
        }
        XCTAssertTrue(cold.devices.isEmpty)
    }
}

private actor FetchGate {
    private var continuations: [CheckedContinuation<MobileFleetResponse, Error>] = []
    private(set) var calls = 0

    func fetch() async throws -> MobileFleetResponse {
        calls += 1
        return try await withCheckedThrowingContinuation { continuations.append($0) }
    }

    func resume(_ response: MobileFleetResponse) {
        guard !continuations.isEmpty else { return }
        continuations.removeFirst().resume(returning: response)
    }
}
