import type { FleetDevice } from "@/lib/fleet";
import "./yield-check.css";
import { useQuery } from "@tanstack/react-query";
import { getIdleBntActivity } from "@/lib/idle-bnt.functions";
import { BNT_REFERENCE_USD } from "@/lib/reference-prices";
import { localized as l } from "@/lib/product-discovery";
import { useLocale } from "./site/locale";
const copy = {
  time: l([
    "BNT 挖矿时长",
    "今日挖礦時長（取樣）",
    "Mining observed today",
    "오늘 관측된 채굴",
    "本日観測された採掘",
  ]),
  unit: l(["小时", "小時", "hours", "시간", "時間"]),
  minutes: l(["分钟", "分鐘", "min", "분", "分"]),
  collecting: l([
    "正在积累采样",
    "正在累積取樣",
    "Collecting observations",
    "관측 데이터 수집 중",
    "観測データを蓄積中",
  ]),
  wallet: l([
    "钱包近 24 小时到账",
    "錢包近24小時到帳",
    "Wallet payouts · last 24h",
    "지갑 입금 · 최근 24시간",
    "ウォレット入金・直近24時間",
  ]),
  walletNote: l([
    "含此钱包下全部矿工",
    "含此錢包下全部礦工",
    "Includes all miners using this wallet",
    "이 지갑의 모든 채굴기 포함",
    "このウォレットの全マイナーを含みます",
  ]),
  missing: l([
    "暂未取得到账记录",
    "暫未取得到帳紀錄",
    "Payout records unavailable",
    "입금 기록을 가져오지 못했습니다",
    "入金記録を取得できません",
  ]),
  reference: l(["参考估值", "參考估值", "Reference value", "참고 평가액", "参考評価額"]),
  combined: l([
    "多台合计 · UTC+8",
    "多台合計 · UTC+8",
    "All devices · UTC+8",
    "전체 기기 · UTC+8",
    "全端末の合計 · UTC+8",
  ]),
  details: l(["统计说明", "統計說明", "How this is measured", "집계 방식", "集計方法"]),
  scope: l([
    "时长按香港时间今日0点起的相邻采样累计，多台设备合计；中断和缺失时段不推算。钱包到账含手动矿工，不等于闲时挖矿单独收益，也不包含余额。",
    "時長按香港時間今日0點起的相鄰取樣累計，多台裝置合計；中斷和缺失時段不推算。錢包到帳含手動礦工，不等於閒時挖礦單獨收益，也不包含餘額。",
    "Time totals adjacent observations since midnight in Hong Kong across your devices; gaps are excluded. Wallet payouts include manually run miners, are not attributable solely to idle mining, and exclude balances.",
    "시간은 홍콩 시간 자정 이후 기기의 인접 관측 구간을 합산하며 누락 구간은 제외합니다. 지갑 입금에는 수동 채굴기도 포함되며 유휴 채굴만의 수익이 아닙니다. 잔액은 제외됩니다.",
    "香港時間0時以降の隣接する観測区間を端末ごとに合計し、欠測区間は除外します。入金は手動マイナーも含むため、アイドル採掘だけの収益ではありません。残高は含みません。",
  ]),
  retry: l(["重试", "重試", "Retry", "재시도", "再試行"]),
  error: l([
    "暂时读不到使用记录",
    "暫時讀不到使用紀錄",
    "Usage records are temporarily unavailable",
    "사용 기록을 가져오지 못했습니다",
    "利用記録を取得できません",
  ]),
};
export function useIdleActivity(userId: string | null, preview: boolean) {
  return useQuery({
    queryKey: ["idle-bnt-activity", userId],
    queryFn: () => getIdleBntActivity(),
    enabled: !!userId && !preview,
    refetchInterval: 60000,
    retry: false,
  });
}

export function IdleBntValue({
  devices,
  userId,
  preview = false,
}: {
  devices: FleetDevice[];
  userId: string | null;
  preview?: boolean;
}) {
  const { locale } = useLocale();
  const query = useIdleActivity(userId, preview);
  const data = preview ? { minutes: 96, walletPaid24h: 1.28 } : query.data;
  const names = new Map(devices.map((d) => [d.id, d.name]));
  const rows = (
    preview
      ? devices.slice(0, 2).map((device, i) => ({
          deviceId: device.id,
          minutes: i ? 32 : 64,
          xdsMinutes: i ? 0 : 53,
          estimate: i ? 0.044 : 0.096,
          failedMinutes: 0,
          poolSilent: false,
          trained: !i,
          queueMinutes: i ? 77 : 84,
        }))
      : (query.data?.report ?? [])
  )
    .filter((r) => names.has(r.deviceId))
    .sort(
      (a, b) => Number(b.poolSilent) - Number(a.poolSilent) || b.failedMinutes - a.failedMinutes,
    );
  const estimates = rows.flatMap((r) => (r.estimate == null ? [] : [r.estimate]));
  const total = estimates.reduce((a, b) => a + b, 0);
  const min = copy.minutes[locale];
  if (!preview && !userId) return null;
  if (!preview && query.data && !query.data.address && !rows.length)
    return (
      <p className="yield-note">
        {
          l([
            "今天还没有连续的 Agent 采样。",
            "今天還沒有連續的 Agent 取樣。",
            "No consecutive Agent samples today.",
            "오늘 연속된 Agent 기록이 없습니다.",
            "本日の連続した Agent 記録はまだありません。",
          ])[locale]
        }
      </p>
    );
  return (
    <section className="idle-bnt-value" aria-busy={query.isPending && !preview}>
      <h3 className="yield-report-heading">
        {
          l([
            "今日闲时挖矿报告",
            "今日閒時挖礦報告",
            "Today’s idle mining report",
            "오늘의 유휴 채굴 보고서",
            "本日のアイドル採掘レポート",
          ])[locale]
        }
      </h3>
      {(preview || query.data?.address) && (
        <div className="yield-totals">
          <div>
            <span>
              {
                l([
                  "今日闲时预估产出",
                  "今日閒時預估產出",
                  "Estimated idle output today",
                  "오늘 유휴 채굴 추정량",
                  "本日のアイドル採掘推定量",
                ])[locale]
              }
            </span>
            <strong>
              {estimates.length ? total.toLocaleString(locale, { maximumFractionDigits: 8 }) : "—"}{" "}
              <small>BNT</small>
            </strong>
            {estimates.length > 0 && (
              <b>
                {total > 0 && total * BNT_REFERENCE_USD < 0.01
                  ? "< $0.01"
                  : "≈ $" + (total * BNT_REFERENCE_USD).toFixed(2)}{" "}
                USD
              </b>
            )}
          </div>
          <div>
            <span>{copy.time[locale]}</span>
            <strong>
              {data?.minutes == null
                ? "—"
                : (data.minutes < 60 ? Math.floor(data.minutes) : data.minutes / 60).toLocaleString(
                    locale,
                    { maximumFractionDigits: 1 },
                  )}{" "}
              <small>
                {data?.minutes != null && (data.minutes < 60 ? copy.minutes : copy.unit)[locale]}
              </small>
            </strong>
            <small>{data?.minutes == null ? copy.collecting[locale] : copy.combined[locale]}</small>
          </div>
        </div>
      )}
      {rows.length > 0 && (
        <>
          <div className="yield-list device-output">
            {rows.map((r) => (
              <a
                key={r.deviceId}
                href={
                  preview
                    ? `/${locale}/review?timeline=1&sample=${r.deviceId}`
                    : `/${locale}/devices?timeline=${encodeURIComponent(r.deviceId)}`
                }
              >
                <b>{names.get(r.deviceId)} ›</b>
                <strong>
                  {r.estimate != null
                    ? "≈ " +
                      r.estimate.toLocaleString(locale, { maximumFractionDigits: 8 }) +
                      " BNT"
                    : "—"}
                </strong>
                {total > 0 && r.estimate != null && (
                  <div className="rank-track" aria-hidden="true">
                    <div style={{ width: (100 * r.estimate) / total + "%" }} />
                  </div>
                )}
                <span className="output-times">
                  <span>
                    {r.trained
                      ? l([
                          "今日已训练",
                          "今日已訓練",
                          "Trained today",
                          "오늘 학습함",
                          "本日学習済み",
                        ])[locale]
                      : ""}
                  </span>
                  <span>
                    {r.queueMinutes > 0
                      ? l(["排队", "排隊", "Queued", "대기", "待機"])[locale] +
                        " " +
                        Math.round(r.queueMinutes) +
                        min
                      : ""}
                  </span>
                  <span>{r.minutes != null && "BNT " + Math.round(r.minutes) + " " + min}</span>
                  <span>
                    {r.xdsMinutes != null && "XDS " + Math.round(r.xdsMinutes) + " " + min}
                  </span>
                </span>
                {r.poolSilent && (
                  <em>
                    {
                      l([
                        "本机持续有算力，矿池超过 15 分钟未收到份额。检查连接和 Worker。",
                        "本機持續有算力，礦池逾 15 分鐘未收到份額。請檢查連線和 Worker。",
                        "Local hashing but no pool share for 15 min. Check connection and worker.",
                        "15분 이상 풀에 제출 기록이 없습니다. 연결과 워커를 확인하세요.",
                        "ローカル稼働中ですが15分以上シェアなし。接続とワーカーを確認してください。",
                      ])[locale]
                    }
                  </em>
                )}
                {r.failedMinutes > 0 && (
                  <em>
                    {
                      l([
                        "BNT 异常或零算力",
                        "BNT 異常或零算力",
                        "BNT error or zero hashrate",
                        "BNT 오류 또는 해시레이트 0",
                        "BNT エラーまたは算力ゼロ",
                      ])[locale]
                    }{" "}
                    · {Math.round(r.failedMinutes)} {min}
                  </em>
                )}
              </a>
            ))}
          </div>
        </>
      )}
      {query.isPending && !preview && <p role="status">{copy.collecting[locale]}</p>}
      {query.isError && (
        <p role="alert">
          {copy.error[locale]}{" "}
          <button type="button" className="fleet-outline" onClick={() => void query.refetch()}>
            {copy.retry[locale]}
          </button>
        </p>
      )}
      {(preview || query.data?.address) && (
        <div className="yield-wallet">
          <div>
            {copy.wallet[locale]}
            <small>{copy.walletNote[locale]}</small>
          </div>
          <b>
            {data?.walletPaid24h == null
              ? copy.missing[locale]
              : data.walletPaid24h.toLocaleString(locale, { maximumFractionDigits: 8 }) + " BNT"}
          </b>
        </div>
      )}
      <details>
        <summary>{copy.details[locale]}</summary>
        <p className="yield-note">
          {
            l([
              "按香港时间当日实测算力和当前全网难度估算，缺测时段跳过。美元为参考价，XDS 仅计时。",
              "依香港時間當日實測算力及目前全網難度估算，略過缺測。美元為參考價，XDS 僅計時。",
              "Hong Kong day, sampled rates and current network share. Gaps excluded. Indicative USD. XDS time only.",
              "홍콩 기준 오늘의 측정값과 현재 네트워크 점유율로 추정합니다. 결측 제외, 달러는 참고가, XDS는 시간만 표시합니다.",
              "香港時間の本日の実測値と現在のネットワーク比率で推定。欠測を除外。米ドルは参考値、XDS は時間のみ。",
            ])[locale]
          }
        </p>
        <p>
          {copy.reference[locale]} · ${BNT_REFERENCE_USD}/BNT
        </p>
        <p>{copy.scope[locale]}</p>
      </details>
    </section>
  );
}
