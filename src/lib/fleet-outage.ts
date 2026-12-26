import { localized } from "./product-discovery";
import type { SiteLocale } from "./site";

export const fleetOutageCopy = {
  title: localized([
    "{count} 台设备集中停止上报",
    "{count} 台裝置集中停止回報",
    "{count} devices stopped reporting together",
    "기기 {count}대의 보고가 비슷한 시각에 중단됐습니다",
    "{count}台の端末からの報告が相次いで停止しました",
  ]),
  hint: localized([
    "每台都已至少 10 分钟没有上报。先检查共用网络、电源和监控程序，恢复上报后再确认任务是否运行。",
    "每台都已至少 10 分鐘沒有回報。先檢查共用網路、電源和監控程式，恢復回報後再確認任務是否執行。",
    "Each device has missed at least 10 minutes of reports. Check shared network access, power and the agent. Once reporting resumes, verify that the tasks are running.",
    "모두 10분 이상 보고가 없습니다. 공용 네트워크, 전원, 에이전트를 확인하고 보고가 재개되면 작업 상태를 확인하세요.",
    "各端末から10分以上報告がありません。共通の回線、電源、監視アプリを確認し、報告再開後にタスクの稼働を確認してください。",
  ]),
  details: localized([
    "查看设备和最后上报时间",
    "查看裝置與最後回報時間",
    "Devices and last reports",
    "기기와 마지막 보고 시각",
    "端末と最終報告時刻",
  ]),
};

export function fleetOutageTitle(count: number, locale: SiteLocale) {
  return fleetOutageCopy.title[locale].replace("{count}", String(count));
}

// A saved last report is evidence even when the owner opens the page days later.
export function stoppedTogether(
  devices: readonly { id: string; name: string }[],
  agents: ReadonlyMap<string, { lastSeen: string | null }>,
  now: number,
) {
  const stopped = devices
    .flatMap(({ id, name }) => {
      const at = Date.parse(agents.get(id)?.lastSeen ?? "");
      return now - at >= 10 * 60_000 ? [{ id, name, at }] : [];
    })
    .sort((a, b) => b.at - a.at);
  // Follow successive batches in the same incident until there is a 15-minute gap.
  for (let i = 0; i + 2 < stopped.length; i++) {
    if (stopped[i]!.at - stopped[i + 2]!.at > 15 * 60_000) continue;
    let end = i + 3;
    while (end < stopped.length && stopped[end - 1]!.at - stopped[end]!.at <= 15 * 60_000) end++;
    return stopped.slice(i, end);
  }
  return [];
}
