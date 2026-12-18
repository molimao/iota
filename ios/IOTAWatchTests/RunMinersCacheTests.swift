import XCTest
@testable import IOTAWatch

final class RunMinersCacheTests: XCTestCase {
    func testConcurrentRequestsForSameRunShareOneFetch() async throws {
        let cache = RunMinersCache()
        await cache.setTTL(60)
        let counter = CallCounter()
        let miner = TestFixtures.officialMiner(hotkey: "5A")

        let counts = await withTaskGroup(of: Int.self) { group in
            for _ in 0..<8 {
                group.addTask {
                    let result = await cache.miners(on: "run-1", force: false) {
                        _ = await counter.increment()
                        try? await Task.sleep(for: .milliseconds(40))
                        return [miner]
                    }
                    return result?.count ?? -1
                }
            }
            var values: [Int] = []
            for await value in group { values.append(value) }
            return values
        }

        XCTAssertEqual(counts, Array(repeating: 1, count: 8))
        let calls = await counter.count
        XCTAssertEqual(calls, 1)
    }

    func testCacheHitTTLAndForceRefresh() async throws {
        let cache = RunMinersCache()
        await cache.setTTL(60)
        let counter = CallCounter()
        let miner = TestFixtures.officialMiner(hotkey: "5A")

        _ = await cache.miners(on: "run-1", force: false) {
            _ = await counter.increment()
            return [miner]
        }
        _ = await cache.miners(on: "run-1", force: false) {
            _ = await counter.increment()
            return [miner]
        }
        var calls = await counter.count
        XCTAssertEqual(calls, 1)

        _ = await cache.miners(on: "run-1", force: true) {
            _ = await counter.increment()
            return [miner]
        }
        calls = await counter.count
        XCTAssertEqual(calls, 2)

        await cache.setTTL(0)
        _ = await cache.miners(on: "run-1", force: false) {
            _ = await counter.increment()
            return [miner]
        }
        calls = await counter.count
        XCTAssertEqual(calls, 3)
    }

    func testFailureIsNotCached() async throws {
        let cache = RunMinersCache()
        await cache.setTTL(60)
        let counter = CallCounter()
        let miner = TestFixtures.officialMiner(hotkey: "5A")

        let failed = await cache.miners(on: "run-1", force: false) {
            _ = await counter.increment()
            return nil
        }
        let succeeded = await cache.miners(on: "run-1", force: false) {
            _ = await counter.increment()
            return [miner]
        }

        XCTAssertNil(failed)
        XCTAssertEqual(succeeded?.count, 1)
        let calls = await counter.count
        XCTAssertEqual(calls, 2)
    }

    func testInvalidateForcesNextFetch() async throws {
        let cache = RunMinersCache()
        await cache.setTTL(60)
        let counter = CallCounter()
        let miner = TestFixtures.officialMiner(hotkey: "5A")

        _ = await cache.miners(on: "run-1", force: false) {
            _ = await counter.increment()
            return [miner]
        }
        await cache.invalidate()
        _ = await cache.miners(on: "run-1", force: false) {
            _ = await counter.increment()
            return [miner]
        }
        let calls = await counter.count
        XCTAssertEqual(calls, 2)
    }
}

private actor CallCounter {
    private(set) var count = 0
    func increment() -> Int {
        count += 1
        return count
    }
}
