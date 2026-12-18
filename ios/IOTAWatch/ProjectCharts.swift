import Charts
import SwiftUI

struct NetworkSeriesPoint: Codable, Hashable {
    let height: Int
    let value: Double
}

struct NetworkTrendChart: View {
    let title: String
    let points: [NetworkSeriesPoint]

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title).font(.caption.weight(.semibold)).foregroundStyle(Theme.subdued)
            if points.count < 2 {
                Text("—").font(.footnote).foregroundStyle(Theme.subdued)
            } else {
                Chart(points, id: \.height) { point in
                    LineMark(x: .value("高度", point.height), y: .value("", point.value))
                        .interpolationMethod(.catmullRom)
                        .foregroundStyle(Theme.accent)
                    AreaMark(x: .value("高度", point.height), y: .value("", point.value))
                        .interpolationMethod(.catmullRom)
                        .foregroundStyle(Theme.accent.opacity(0.12))
                }
                .chartXAxis {
                    AxisMarks(values: .automatic(desiredCount: 4)) {
                        AxisValueLabel().font(.caption2).foregroundStyle(Theme.subdued)
                    }
                }
                .chartYAxis {
                    AxisMarks(position: .trailing) {
                        AxisGridLine(stroke: StrokeStyle(lineWidth: 0.5, dash: [3, 3])).foregroundStyle(Theme.lineStrong)
                        AxisValueLabel().font(.caption2).foregroundStyle(Theme.subdued)
                    }
                }
                .frame(height: 130)
            }
        }
    }
}

struct BntWorkerSparkline: View {
    let samples: [BntWorkerHistory.Sample]
    let worker: String

    private var points: [(Date, Double)] {
        samples.compactMap { sample in
            guard let rate = sample.workers.first(where: { $0.name == worker })?.hashrate else { return nil }
            return (Date(timeIntervalSince1970: sample.at / 1000), rate)
        }
    }

    var body: some View {
        if points.count < 2 {
            Color.clear.frame(height: 44)
        } else {
            Chart(points, id: \.0) { point in
                LineMark(x: .value("时间", point.0), y: .value("H/s", point.1))
                    .interpolationMethod(.catmullRom)
                    .foregroundStyle(Theme.accent.opacity(0.85))
            }
            .chartXAxis(.hidden)
            .chartYAxis(.hidden)
            .frame(height: 44)
        }
    }
}

enum BntWorkerFilter: String, CaseIterable, Identifiable {
    case all, mining, waiting, attention
    var id: String { rawValue }
    var label: String {
        switch self {
        case .all: "全部"
        case .mining: "算力中"
        case .waiting: "待确认"
        case .attention: "需关注"
        }
    }
}

enum BntWorkerState {
    static func label(_ state: String?) -> String {
        switch state {
        case "mining": "算力中"
        case "waiting": "待确认"
        case "stale": "旧数据"
        case "unavailable": "无数据"
        default: "—"
        }
    }

    static func tint(_ state: String?) -> Color {
        switch state {
        case "mining": Theme.accent
        case "waiting": Theme.compute
        case "stale", "unavailable": Theme.warning
        default: Theme.subdued
        }
    }

    static func matches(_ state: String?, filter: BntWorkerFilter) -> Bool {
        switch filter {
        case .all: true
        case .mining: state == "mining"
        case .waiting: state == "waiting"
        case .attention: state == "stale" || state == "unavailable"
        }
    }
}