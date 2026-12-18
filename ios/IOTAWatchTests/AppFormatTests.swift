import XCTest
@testable import IOTAWatch

final class AppFormatTests: XCTestCase {
    private let sample = Date(timeIntervalSince1970: 1_767_000_000)

    func testAppDeclaresSimplifiedChineseLocalization() {
        XCTAssertEqual(Bundle.main.developmentLocalization, "zh-Hans")
        let localizations = Bundle.main.localizations
        XCTAssertTrue(localizations.contains("zh-Hans"), "\(localizations)")
    }

    func testDatesUseChineseLocaleRegardlessOfSystemLanguage() {
        let date = AppFormat.date(sample)
        XCTAssertTrue(date.contains("年"), date)

        let time = AppFormat.time(sample)
        XCTAssertTrue(time.contains(":"), time)
        XCTAssertFalse(time.contains("AM") || time.contains("PM"), time)

        let dateTime = AppFormat.dateTime(sample)
        XCTAssertTrue(dateTime.contains("年"), dateTime)
        XCTAssertFalse(dateTime.contains("AM") || dateTime.contains("PM"), dateTime)

        let monthDayTime = AppFormat.monthDayTime(sample)
        XCTAssertTrue(monthDayTime.contains("/"), monthDayTime)
        XCTAssertFalse(monthDayTime.contains("AM") || monthDayTime.contains("PM"), monthDayTime)
    }

    func testCompactNumbersUseChineseUnits() {
        let compact = AppFormat.compact(12_345)
        XCTAssertTrue(compact.contains("万"), compact)
    }
}
