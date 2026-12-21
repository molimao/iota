import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useAgentClock } from "@/hooks/use-agent-clock";
import { agentReasonCopy } from "@/lib/agent-reason";
import { currentAgentReason, type AgentInfo } from "@/lib/device-agent";
import { deviceAttention } from "@/lib/device-attention";
import type { FleetDevice } from "@/lib/fleet";
import { formatAgo } from "@/lib/format";
import { localized as l } from "@/lib/product-discovery";
import type { SiteLocale } from "@/lib/site";
import { QuietDetails } from "./simple-ui";
import "./overview-attention.css";

const copy = {
  title: l(["设备待处理", "裝置待處理", "Devices to check", "확인이 필요한 기기", "要確認の端末"]),
  loading: l(["正在查看设备状态…", "正在查看裝置狀態…", "Checking device status…", "기기 상태 확인 중…", "端末の状態を確認中…"]),
  unavailable: l(["暂时读不到设备状态，刷新再试。", "暫時讀不到裝置狀態，重新整理再試。", "Device status is unavailable. Try refreshing.", "기기 상태를 읽을 수 없습니다. 새로고침해 보세요.", "端末の状態を取得できません。更新して再試行してください。"]),
  unpaired: l(["配对 Agent 后，这里会显示需要处理的设备。", "配對 Agent 後，這裡會顯示需要處理的裝置。", "Pair an Agent to see which devices need attention.", "Agent를 연결하면 확인이 필요한 기기가 여기에 표시됩니다.", "Agent を接続すると、要確認の端末がここに表示されます。"]),
  clear: l(["已上报的设备暂无待处理项。", "已回報的裝置暫無待處理項目。", "No issues detected on reporting devices.", "상태를 보고한 기기에서 발견된 문제가 없습니다.", "報告のある端末に要確認の項目はありません。"]),
  offline: l(["Agent 停止上报", "Agent 停止回報", "Agent stopped reporting", "Agent 보고 중단", "Agent の報告が途絶"]),
  lastSeen: l(["最后上报", "最後回報", "Last report", "마지막 보고", "最終報告"]),
  training: l(["IOTA 训练中断", "IOTA 訓練中斷", "IOTA training interrupted", "IOTA 학습 중단", "IOTA 学習が中断"]),
  bnt: l(["BNT 启动或运行异常", "BNT 啟動或執行異常", "BNT failed to start or run", "BNT 시작 또는 실행 오류", "BNT の起動または稼働エラー"]),
  bntInstall: l(["BNT 矿工安装失败", "BNT 礦工安裝失敗", "BNT miner installation failed", "BNT 채굴기 설치 실패", "BNT マイナーのインストールに失敗"]),
  bntMemory: l(["BNT 内存不足", "BNT 記憶體不足", "Not enough memory for BNT", "BNT 메모리 부족", "BNT のメモリ不足"]),
  xds: l(["XDS 启动或运行异常", "XDS 啟動或執行異常", "XDS failed to start or run", "XDS 시작 또는 실행 오류", "XDS の起動または稼働エラー"]),
  xdsSetup: l(["XDS 钱包或矿工配置失败", "XDS 錢包或礦工設定失敗", "XDS wallet or miner setup failed", "XDS 지갑 또는 채굴기 설정 실패", "XDS のウォレットまたはマイナー設定に失敗"]),
  see: l(["查看时间线", "查看時間線", "View timeline", "타임라인 보기", "タイムラインを見る"]),
  more: l(["更多待处理设备", "更多待處理裝置", "More devices to check", "확인이 필요한 다른 기기", "その他の要確認端末"]),
  reported: l(["Agent 上报算力", "Agent 回報算力", "Agent-reported hashrate", "Agent 보고 해시레이트", "Agent が報告したハッシュレート"]),
};

export function OverviewAttention({
  devices,
  agents,
  locale,
  unavailable,
  preview,
}: {
  devices: FleetDevice[];
  agents: readonly AgentInfo[] | undefined;
  locale: SiteLocale;
  unavailable: boolean;
  preview: boolean;
}) {
  const now = useAgentClock();
  const byDevice = new Map(agents?.map((agent) => [agent.deviceId, agent]));
  let reported = 0;
  const rows = unavailable || now === 0 ? [] : devices.flatMap((device) => {
    const agent = byDevice.get(device.id);
    if (!agent?.lastSeen) return [];
    reported++;
    const issue = deviceAttention(agent, device.bindings.some((binding) => binding.project === "iota"), now);
    if (!issue) return [];
    const reason = issue === "training" ? currentAgentReason(agent, now) : null;
    const bnt = agent.snapshot.idleBnt;
    const xds = agent.snapshot.idleXds;
    const label = reason ? `IOTA · ${agentReasonCopy[reason.code][locale]}`
      : issue === "bnt" && bnt?.state === "install_error" ? copy.bntInstall[locale]
      : issue === "bnt" && bnt?.state === "memory" ? copy.bntMemory[locale]
      : issue === "xds" && xds?.provisioning === "error" ? copy.xdsSetup[locale]
      : copy[issue][locale];
    const active = issue === "offline" ? [] : ([["BNT", bnt], ["XDS", xds]] as const).flatMap(([coin, status]) =>
      status?.state === "mining" && status.hashrate != null && status.hashrate > 0
        ? [`${coin} ${status.hashrate.toLocaleString(locale, { maximumFractionDigits: 2 })} H/s`]
        : [],
    );
    return [{ device, label, active, lastSeen: issue === "offline" ? agent.lastSeen : null }];
  });

  const row = ({ device, label, active, lastSeen }: (typeof rows)[number]) => (
    <li key={device.id} className="overview-attention-row">
      <div>
        <strong>{device.name}</strong>
        <p>{label}{lastSeen && ` · ${copy.lastSeen[locale]} ${formatAgo(Date.parse(lastSeen), now, locale)}`}</p>
        {!!active.length && <small>{copy.reported[locale]} · {active.join(" · ")}</small>}
      </div>
      {preview ? (
        <a className="fleet-outline" href={`/${locale}/review?timeline=1&sample=${encodeURIComponent(device.id)}`}>
          {copy.see[locale]} <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      ) : (
        <Link className="fleet-outline" to="/$locale/devices" params={{ locale }} search={{ timeline: device.id }} preload="intent">
          {copy.see[locale]} <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      )}
    </li>
  );

  return (
    <section className="overview-attention" aria-labelledby="overview-attention-title">
      <h2 id="overview-attention-title">{copy.title[locale]}{!!rows.length && <span>{rows.length}</span>}</h2>
      {unavailable || !agents || now === 0 || rows.length === 0 ? (
        <p className="overview-attention-empty" role="status">
          {(unavailable ? copy.unavailable : !agents || now === 0 ? copy.loading : reported ? copy.clear : copy.unpaired)[locale]}
        </p>
      ) : (
        <>
          <ul>{rows.slice(0, 3).map(row)}</ul>
          {rows.length > 3 && (
            <QuietDetails title={`${copy.more[locale]} · ${rows.length - 3}`}>
              <ul>{rows.slice(3).map(row)}</ul>
            </QuietDetails>
          )}
        </>
      )}
    </section>
  );
}
