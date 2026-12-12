import { useState } from "react";
import type { FleetDevice, FleetBinding } from "@/lib/fleet";
import type { ProjectReading } from "./fleet-review-data";
import { useLocale } from "./site/locale";
import { localized as l } from "@/lib/product-discovery";
import { useIdleActivity } from "./idle-bnt-value";
import "./idle-bnt.css";
import "./yield-check.css";

export function YieldCheck({
  devices,
  userId,
  reading,
  preview = false,
}: {
  devices: FleetDevice[];
  userId: string | null;
  preview?: boolean;
  reading: (binding: FleetBinding) => ProjectReading;
}) {
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  const activity = useIdleActivity(open ? userId : null, preview);
  const report = preview
    ? [
        {
          deviceId: "laptop",
          queueMinutes: 77,
          trained: false,
          failedMinutes: 15,
          poolSilent: false,
        },
        {
          deviceId: "studio",
          queueMinutes: 84,
          trained: true,
          failedMinutes: 0,
          poolSilent: false,
        },
        { deviceId: "gpu", queueMinutes: 0, trained: false, failedMinutes: 0, poolSilent: true },
      ]
    : activity.data?.report;
  const byDevice = new Map(report?.map((row) => [row.deviceId, row] as const));
  const yesterday = devices
    .flatMap((device) =>
      device.bindings
        .filter((b) => b.project === "iota")
        .flatMap((b) => {
          const r = reading(b);
          return r.todayUsable &&
            r.yesterdayUnits != null &&
            r.health !== "stale" &&
            r.health !== "unavailable"
            ? [{ device, amount: r.yesterdayUnits / 1e8, id: b.id }]
            : [];
        }),
    )
    .sort((a, b) => a.amount - b.amount);
  const issues = devices.flatMap((device) => {
    const r = byDevice.get(device.id);
    const amount = yesterday.find((x) => x.device.id === device.id)?.amount;
    if (amount !== 0 && !r?.failedMinutes && !r?.poolSilent) return [];
    return [{ device, r, amount }];
  });
  return (
    <details className="yield-check" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        {
          l([
            "设备收益体检",
            "裝置收益檢查",
            "Device earnings check",
            "기기 수익 점검",
            "端末の収益チェック",
          ])[locale]
        }
        {yesterday.length > 0 && (
          <span>
            {
              l([
                "昨日 IOTA 零收益",
                "昨日 IOTA 零收益",
                "No IOTA rewards yesterday",
                "어제 IOTA 보상 없음",
                "昨日の IOTA 報酬なし",
              ])[locale]
            }{" "}
            · {yesterday.filter((r) => r.amount === 0).length}/{yesterday.length}
          </span>
        )}
      </summary>
      {open && (
        <>
          <div className="yield-findings">
            {issues.map(({ device, r, amount }) => (
              <a
                key={device.id}
                href={
                  preview
                    ? `/${locale}/review?timeline=1&sample=${device.id}`
                    : `/${locale}/devices?timeline=${encodeURIComponent(device.id)}`
                }
              >
                <div>
                  <b>{device.name}</b>
                  {amount === 0 && (
                    <p>
                      {
                        l([
                          "昨日 IOTA 结算为 0",
                          "昨日 IOTA 結算為 0",
                          "No IOTA rewards yesterday",
                          "어제 IOTA 보상 없음",
                          "昨日の IOTA 報酬はゼロ",
                        ])[locale]
                      }
                    </p>
                  )}
                  {r?.poolSilent && (
                    <p>
                      {
                        l([
                          "本机有算力，BNT 矿池超过 15 分钟未收到份额",
                          "本機有算力，BNT 礦池逾 15 分鐘未收到份額",
                          "Local hashing, no BNT pool share for 15 min",
                          "로컬 채굴 중, 15분 이상 풀 제출 없음",
                          "稼働中ですが15分以上シェアなし",
                        ])[locale]
                      }
                    </p>
                  )}
                  {r && r.failedMinutes > 0 && (
                    <p>
                      {
                        l([
                          "今日 BNT 异常或零算力",
                          "今日 BNT 異常或零算力",
                          "BNT errors or zero rate today",
                          "오늘 BNT 오류 또는 해시레이트 0",
                          "本日の BNT エラーまたは算力ゼロ",
                        ])[locale]
                      }{" "}
                      · {Math.round(r.failedMinutes)} min
                    </p>
                  )}
                  {r && r.queueMinutes > 0 && (
                    <small>
                      {
                        l([
                          "今日 IOTA 排队",
                          "今日 IOTA 排隊",
                          "Queued today",
                          "오늘 대기",
                          "本日の待機",
                        ])[locale]
                      }{" "}
                      {Math.round(r.queueMinutes)} min
                    </small>
                  )}
                </div>
                <span>
                  {
                    l(["查看时间线", "查看時間線", "View timeline", "타임라인 보기", "履歴を確認"])[
                      locale
                    ]
                  }{" "}
                  ›
                </span>
              </a>
            ))}
          </div>
          {activity.isError && (
            <button type="button" className="fleet-outline" onClick={() => void activity.refetch()}>
              {
                l([
                  "重试读取今日记录",
                  "重試讀取今日記錄",
                  "Retry today's records",
                  "오늘 기록 다시 시도",
                  "本日の記録を再読み込み",
                ])[locale]
              }
            </button>
          )}
          {!issues.length && (
            <p className="yield-note">
              {
                (yesterday.length
                  ? l([
                      "昨日已结算的设备均有收益",
                      "昨日已結算的裝置均有收益",
                      "All reported devices earned yesterday",
                      "어제 확인된 모든 기기에서 보상 발생",
                      "昨日の集計済み端末すべてに報酬あり",
                    ])
                  : l([
                      "暂无昨日结算记录",
                      "暫無昨日結算記錄",
                      "No records for yesterday",
                      "어제 기록 없음",
                      "昨日の記録なし",
                    ]))[locale]
              }
            </p>
          )}
          {yesterday.length > 0 && (
            <details>
              <summary>
                {
                  l([
                    "昨日 IOTA 收益从低到高 · 仅含已查到的记录",
                    "昨日 IOTA 收益由低到高 · 僅含已查到的記錄",
                    "Yesterday’s IOTA rewards · lowest first, known results only",
                    "어제 IOTA 보상 · 확인된 기기만 낮은 순",
                    "昨日の IOTA 報酬 · 取得できた端末を昇順で表示",
                  ])[locale]
                }
              </summary>
              <div className="yield-list">
                {yesterday.map((r) => (
                  <a
                    key={r.id}
                    href={
                      preview
                        ? `/${locale}/review?timeline=1&sample=${r.device.id}`
                        : `/${locale}/devices?timeline=${encodeURIComponent(r.device.id)}`
                    }
                  >
                    <b>{r.device.name}</b>
                    <span>
                      {r.amount.toLocaleString(locale, { maximumFractionDigits: 8 })} IOTA ›
                    </span>
                  </a>
                ))}
              </div>
            </details>
          )}
        </>
      )}
    </details>
  );
}
