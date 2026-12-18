import XCTest
@testable import IOTAWatch

@MainActor
final class ProjectBoardTests: XCTestCase {
    func testPinAndWatchPersistence() throws {
        let (defaults, suiteName) = TestFixtures.makeDefaults()
        defer { defaults.removePersistentDomain(forName: suiteName) }
        let board = ProjectBoard(defaults: defaults)
        let project = try XCTUnwrap(MonitorProject.all.first)

        let wasPinned = board.pinned.contains(project.id)
        board.togglePin(project)
        XCTAssertEqual(board.pinned.contains(project.id), !wasPinned)
        XCTAssertEqual(ProjectBoard(defaults: defaults).pinned, board.pinned)

        let watch = ProjectWatch(project: "bnt", address: "wallet-1", provider: "2miners")
        let reading = ProjectReading(
            status: "ok",
            source: "2Miners",
            metrics: [.init(label: "算力", value: .number(10), unit: "MH/s")],
            fetchedAt: 1_000,
            note: nil
        )
        board.save(.init(watch: watch, name: "我的 BNT"), reading: reading)

        let reloaded = ProjectBoard(defaults: defaults)
        XCTAssertEqual(reloaded.localEntries.map(\.id), [watch.id])
        XCTAssertEqual(reloaded.localEntries.first?.name, "我的 BNT")
        XCTAssertEqual(reloaded.readings[watch.id]?.status, "ok")

        reloaded.remove(watch.id)
        XCTAssertTrue(reloaded.localEntries.isEmpty)
        XCTAssertNil(reloaded.readings[watch.id])
        XCTAssertTrue(ProjectBoard(defaults: defaults).localEntries.isEmpty)
    }

    func testRefreshFailureMarksPreviousReadingStale() {
        let reading = ProjectReading(
            status: "ok",
            source: "2Miners",
            metrics: [.init(label: "算力", value: .number(10), unit: "MH/s")],
            fetchedAt: 1_000,
            note: nil
        )
        let stale = reading.withRefreshFailure()
        XCTAssertEqual(stale.status, "ok")
        XCTAssertTrue(stale.isStale)
        XCTAssertNotNil(stale.message)
        XCTAssertEqual(stale.metrics?.first?.label, "算力")
    }
}
