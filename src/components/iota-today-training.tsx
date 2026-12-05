import { formatIotaThroughput } from "@/lib/format";
import type { DeviceView } from "@/hooks/use-iota-dashboard";
import { iotaTodayTraining } from "@/lib/iota-today-training";
import type { AgentInfo, DeviceTimelinePoint } from "@/lib/device-agent";
import { hongKongDayStartSeconds } from "@/lib/earnings";
import { localized as l } from "@/lib/product-discovery";
import { LANGUAGE_TAG } from "@/lib/site";
import { useDeviceTimeline } from "./device-timeline";
import { useLocale } from "./site/locale";
import "./iota-today-training.css";

const copy = {
  label: l(["今日训练", "今日訓練", "Today's training", "오늘의 학습", "今日の学習"]),
  first: l(["首次采到训练", "首次採到訓練", "First training seen", "첫 학습 관측", "最初の学習確認"]),
  last: l(["末次采到训练", "末次採到訓練", "Last training seen", "마지막 학습 관측", "最後の学習確認"]),
  coverage: l(["采到训练 / 有上报", "採到訓練 / 有回報", "Training / reported", "학습 감지 / 보고됨", "学習確認 / 報告あり"]),
  note: l(["每 5 分钟算一个采样时段。未上报的时段不计，也不能用来推算训练时长。", "每 5 分鐘算一個採樣時段。未回報的時段不計，也不能用來推算訓練時長。", "One sample window is five minutes. Missing windows are excluded. Counts do not measure training duration.", "5분 단위로 집계해요. 보고가 없는 구간은 제외하며 학습 시간과는 달라요.", "5 分ごとの集計です。報告のない区間は除外し、学習時間の推定には使いません。"]),
  window: l(["香港时间", "香港時間", "Hong Kong time", "홍콩 시간", "香港時間"]),
  yes: l(["今天有训练记录", "今天有訓練紀錄", "Training observed today", "오늘 학습이 확인됐어요", "今日の学習を確認"]),
  official: l(["官方有训练采样", "官方有訓練採樣", "Official sample shows training", "공식 샘플에서 학습 확인", "公式のサンプルで学習を確認"]),
  loading: l(["正在查看今天的记录…", "正在查看今天的紀錄…", "Checking today's activity…", "오늘 기록 확인 중…", "今日の記録を確認中…"]),
  none: l(["今天还没看到训练记录", "今天還沒看到訓練紀錄", "No training observed today", "오늘 관측된 학습 기록 없음", "今日の学習はまだ確認できません"]),
  sample: l(["最后一次上报", "最後一次回報", "Last Agent report", "Agent 마지막 보고", "Agent の最終報告"]),
  unsure: l(["暂时无法确认今天是否训练过", "暫時無法確認今天是否訓練過", "Couldn't confirm training today", "오늘 학습 여부를 확인할 수 없어요", "今日の学習は確認できません"]),
  notReported: l(["今天没有本机采样。", "今天沒有本機採樣。", "No Agent samples today.", "오늘 Agent 샘플이 없어요.", "今日の Agent サンプルがありません。"]),
  notPaired: l(["配对 Agent 后可以查看本机记录。", "配對 Agent 後可以查看本機紀錄。", "Pair an Agent to see local activity.", "Agent를 연결하면 기기 기록을 볼 수 있어요.", "Agent を接続すると本機の記録を確認できます。"]),
  readError: l(["暂时读不到本机历史。", "暫時讀不到本機歷史。", "Agent history is temporarily unavailable.", "Agent 기록을 일시적으로 읽을 수 없어요.", "Agent の履歴を一時的に取得できません。"]),
};

export function IotaTodayTraining({ view, now, userId, agent, previewPoints }: {
  view: Pick<DeviceView, "miner" | "status">;
  now: number;
  userId: string | null;
  agent: AgentInfo | undefined;
  previewPoints?: DeviceTimelinePoint[];
}) {
  const { locale } = useLocale();
  const history = useDeviceTimeline(agent?.deviceId, userId);
  const { firstTrainingAt, latestTrainingAt, latestSampleAt, sampledIntervals, trainingIntervals } =
    iotaTodayTraining(previewPoints ?? history.data ?? [], agent, now);
  const hasCoverage = previewPoints !== undefined || (!!history.data && !history.isError);
  const clock = new Intl.DateTimeFormat(LANGUAGE_TAG[locale], {
    timeZone: "Asia/Hong_Kong", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const officialAt = view.miner ? view.miner.timestamp * 1000 : 0;
  const official = view.status === "contributing" && (view.miner?.throughput ?? 0) > 0 &&
    officialAt >= hongKongDayStartSeconds(now) * 1000 && officialAt <= now;

  let title = copy.unsure[locale];
  let detail = agent ? copy.notReported[locale] : copy.notPaired[locale];
  if (latestTrainingAt !== null) {
    title = copy.yes[locale];
    detail = "";
  } else if (official) {
    title = copy.official[locale];
    detail = `${clock.format(officialAt)} · ${formatIotaThroughput(view.miner?.throughput, locale)}`;
  } else if (agent && history.isPending) {
    title = copy.loading[locale];
    detail = "";
  } else if (agent && history.isError) {
    detail = copy.readError[locale];
  } else if (latestSampleAt !== null) {
    title = copy.none[locale];
    detail = `${copy.sample[locale]} ${clock.format(latestSampleAt)}`;
  }

  return (
    <section className="iota-today-training" aria-label={copy.label[locale]}>
      <div><span>{copy.label[locale]}</span><small>{copy.window[locale]}</small></div>
      <strong data-training={latestTrainingAt !== null || official ? "seen" : undefined}>{title}</strong>
      {detail && <p>{detail}</p>}
      <dl className="iota-training-metrics">
        <div><dt>{copy.first[locale]}</dt><dd>{firstTrainingAt === null ? "—" : clock.format(firstTrainingAt)}</dd></div>
        <div><dt>{copy.last[locale]}</dt><dd>{latestTrainingAt === null ? "—" : clock.format(latestTrainingAt)}</dd></div>
        <div><dt>{copy.coverage[locale]}</dt><dd>{hasCoverage && sampledIntervals ? `${trainingIntervals} / ${sampledIntervals}` : "—"}</dd></div>
      </dl>
      {hasCoverage && sampledIntervals > 0 && <p>{copy.note[locale]}</p>}
    </section>
  );
}
