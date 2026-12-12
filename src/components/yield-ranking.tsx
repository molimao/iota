import ownerSample from "@/lib/owner-iota-yield.json";
import { HARDWARE_CATALOG } from "@/lib/hardware-catalog";
import { hardwareLabel } from "@/lib/hardware-yield";
import { localized as l } from "@/lib/product-discovery";
import { useLocale } from "./site/locale";
import "./yield-check.css";

const observed = HARDWARE_CATALOG.flatMap(({ model, rows }) =>
  rows.flatMap((row) =>
    row.project === "iota" && row.basis === "observed" && row.sample
      ? [{ model, sample: row.sample, daily: row.coinsPerDay }]
      : [],
  ),
).sort((a, b) => b.daily - a.daily);

export function YieldRanking() {
  const { locale } = useLocale();
  if (!observed.length && !ownerSample.groups.length) return null;
  return (
    <details className="yield-ranking">
      <summary>
        {
          l([
            "IOTA 硬件收益排行 · 历史实测",
            "IOTA 硬體收益排行 · 歷史實測",
            "IOTA hardware rankings · observed rewards",
            "IOTA 하드웨어 순위 · 과거 실측",
            "IOTA ハードウェアランキング · 過去の実績",
          ])[locale]
        }
      </summary>
      {observed[0] && (
        <p className="rank-period">
          {observed[0].sample.start} – {observed[0].sample.end} UTC ·{" "}
          {
            l([
              "含零收益日",
              "含零收益日",
              "Daily averages include zero days",
              "무수익일 포함 일평균",
              "報酬ゼロの日を含む日平均",
            ])[locale]
          }
        </p>
      )}
      <div className="model-comparison">
        {observed.map(({ model, sample, daily }) => (
          <a key={model} href={`/${locale}/calculator/iota?gpu=${model}`}>
            <div className="rank-title">
              <b>{hardwareLabel(model)}</b>
              <strong>
                {daily.toFixed(5)} <span>IOTA / {l(["天", "天", "day", "일", "日"])[locale]}</span>
              </strong>
            </div>
            <div className="rank-track" aria-hidden="true">
              <div
                style={{
                  width: observed[0]?.daily ? (100 * daily) / observed[0].daily + "%" : "0%",
                }}
              />
            </div>
            <div className="rank-caption">
              <small>
                {sample.devices} {l(["台", "台", "device(s)", "대", "台"])[locale]} · {sample.days}{" "}
                {l(["天中有", "天中有", "days,", "일 중", "日中"])[locale]}{" "}
                {sample.days - sample.zeroDays}{" "}
                {l(["天有收益", "天有收益", "with rewards", "일 보상 발생", "日報酬あり"])[locale]}
              </small>
              <span>
                {l(["查看测算", "查看試算", "Calculate", "계산하기", "試算する"])[locale]} ›
              </span>
            </div>
          </a>
        ))}
      </div>
      <details className="yield-method">
        <summary>
          {
            l([
              "样本日期与每日收益范围",
              "樣本日期與每日收益範圍",
              "Sample dates and daily range",
              "표본 기간과 일일 수익 범위",
              "集計期間と日別報酬の範囲",
            ])[locale]
          }
        </summary>
        {observed.map(({ model, sample }) => (
          <p key={model}>
            {hardwareLabel(model)} · {sample.start} – {sample.end} UTC · {sample.min.toFixed(4)}–
            {sample.max.toFixed(4)} IOTA
          </p>
        ))}
      </details>
      {ownerSample.groups.length > 0 && (
        <section className="owner-yield">
          <h3>
            {
              l([
                "单账号实测 · 每台设备日均收益",
                "單一帳號實測 · 每台裝置日均收益",
                "One account · daily rewards per device",
                "단일 계정 · 기기당 일평균 보상",
                "単一アカウント · 端末ごとの日平均報酬",
              ])[locale]
            }
          </h3>
          <p>
            {ownerSample.start} – {ownerSample.end} ·{" "}
            {l(["香港时间", "香港時間", "Hong Kong time", "홍콩 시간", "香港時間"])[locale]}
          </p>
          {ownerSample.groups.map((group) => (
            <div className="owner-stat" key={group.label}>
              <b>
                {group.label === "all"
                  ? l(["全部设备", "全部裝置", "All devices", "전체 기기", "全端末"])[locale]
                  : group.label}{" "}
                · {group.devices} {l(["台", "台", "devices", "대", "台"])[locale]}
              </b>
              <strong>{group.daily.toFixed(4)} IOTA</strong>
              <small>
                {
                  l([
                    "日均中位数",
                    "日均中位數",
                    "Median daily average",
                    "일평균 중앙값",
                    "日平均の中央値",
                  ])[locale]
                }{" "}
                {group.median.toFixed(4)} IOTA
                <br />
                {
                  l([
                    "收益日占比",
                    "收益日占比",
                    "Days with rewards",
                    "보상이 발생한 날",
                    "報酬があった日の割合",
                  ])[locale]
                }{" "}
                {group.earning_days_pct}%
              </small>
            </div>
          ))}
          <p>
            {
              l([
                "同一账号连续 14 天的记录，含零收益日。各组设备有重叠，请勿相加。",
                "同一帳號連續 14 天的完整記錄，含零收益日。機型已計入 Mac，Mac 已計入全部裝置。各列不可相加。",
                "14 complete days from one account, including zero days. Models are included in Mac, and Macs in all devices. Groups overlap.",
                "한 계정의 14일 전체 기록으로 보상이 없는 날도 포함합니다. 모델은 Mac에, Mac은 전체에 포함됩니다.",
                "単一アカウントの連続14日分で、報酬ゼロの日も含みます。機種は Mac に、Mac は全端末に含まれます。",
              ])[locale]
            }
          </p>
        </section>
      )}
    </details>
  );
}
