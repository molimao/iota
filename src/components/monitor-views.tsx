import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { getFleet } from "@/lib/fleet.functions";
import { FLEET_PROJECTS } from "@/lib/fleet";
import { onboardingCopy } from "@/lib/onboarding";
import { Layers, Monitor, LayoutDashboard } from "lucide-react";
import type { SiteLocale } from "@/lib/site";
import { Link } from "@tanstack/react-router";
import type { ProjectId } from "@/lib/projects";
import { useLocale } from "./site/locale";

const labels = {
  overview: ["总览", "Overview", "總覽", "개요", "概要"],
  overviewDescription: [
    "",
    "Earnings, compute and trends across your projects.",
    "集中查看各專案的收益、算力與變化。",
    "모든 프로젝트의 수익·연산 성능·추이를 확인하세요.",
    "各プロジェクトの収益・処理性能・推移をまとめて確認。",
  ],
  overviewEmpty: [
    "还没有可汇总的数据",
    "Add a device to see your overview",
    "新增設備，開始查看總覽",
    "기기를 추가해 개요를 확인하세요",
    "デバイスを追加して概要を表示",
  ],
  overviewEmptyHelp: [
    "添加设备或项目地址后，余额、收益与算力会显示在这里。",
    "Once you add project addresses, available earnings and compute appear here.",
    "新增專案地址後，收益與算力會自動彙總到這裡。",
    "프로젝트 주소를 추가하면 수익과 연산 성능이 여기에 집계됩니다.",
    "プロジェクトのアドレスを追加すると、収益と処理性能をここに集計します。",
  ],
  menuProjects: ["项目", "Projects", "專案", "프로젝트", "プロジェクト"],
  menuResources: ["教程与工具", "Guides & tools", "教學與工具", "안내 및 도구", "ガイドとツール"],
  allGuides: ["全部教程", "All guides", "全部教學", "모든 안내", "すべてのガイド"],
  deviceWorkflow: [
    "同一台机器运行多个项目？在设备卡片上点“添加项目”。",
    "Running several projects on one machine? Choose Add project on its device card.",
    "同一台機器執行多個專案？在設備卡片上點「新增項目」。",
    "한 기기에서 여러 프로젝트를 실행하나요? 기기 카드에서 프로젝트 추가를 선택하세요.",
    "同じ機器で複数のプロジェクトを実行する場合は、カードの「プロジェクトを追加」を選びます。",
  ],
  allDevices: ["所有设备", "All devices", "所有設備", "모든 기기", "すべてのデバイス"],
  projects: ["按项目", "By project", "按專案", "프로젝트별", "プロジェクト別"],
  devices: ["按设备", "By device", "按設備", "기기별", "デバイス別"],
  projectDescription: [
    "选一个项目，查看该项目的网络、状态和收益记录。",
    "Choose a project to see its network, activity and reward records.",
    "選擇一個專案，查看該專案的網路、狀態與收益紀錄。",
    "프로젝트 하나를 선택해 네트워크, 상태와 보상 기록을 확인하세요.",
    "プロジェクトを選び、そのネットワーク・状態・報酬記録を確認します。",
  ],
  deviceDescription: [
    "一张卡片对应一台设备，集中查看你为它关联的各项目状态与收益。",
    "One card per device, with activity and rewards from the projects you link to it.",
    "一張卡片對應一台設備，集中查看你為它關聯的各專案狀態與收益。",
    "카드 하나가 기기 한 대를 나타냅니다. 직접 연결한 프로젝트들의 상태와 수익을 함께 확인하세요.",
    "1枚のカードが1台のデバイスです。関連付けた各プロジェクトの状態と収益をまとめて確認します。",
  ],
  navigation: ["查看方式", "Viewing mode", "查看方式", "보기 방식", "表示方法"],
  filter: ["筛选设备", "Filter devices", "篩選設備", "기기 필터", "デバイスを絞り込む"],
  filterHint: [
    "只显示关联 {project} 的设备；卡片仍保留该设备的其他项目。",
    "Only devices linked to {project}; their other projects stay on each card.",
    "只顯示關聯 {project} 的設備；卡片仍保留該設備的其他專案。",
    "{project}에 연결된 기기만 표시합니다. 카드의 다른 프로젝트는 그대로 유지됩니다.",
    "{project}に関連付けたデバイスのみ表示します。カードには他のプロジェクトも残ります。",
  ],
  iotaMonitor: ["IOTA 监控", "IOTA monitor", "IOTA 監控", "IOTA 모니터", "IOTAモニター"],
  projectRecords: [
    "查看 {project} 项目",
    "View {project} project",
    "查看 {project} 專案",
    "{project} 프로젝트 보기",
    "{project}を確認",
  ],
} as const;
export function monitorViewCopy(locale: SiteLocale) {
  const index = { zh: 0, en: 1, "zh-TW": 2, ko: 3, ja: 4 }[locale];
  return Object.fromEntries(Object.entries(labels).map(([key, text]) => [key, text[index]])) as {
    [K in keyof typeof labels]: string;
  };
}
export function MonitoringViews({
  current,
  project,
}: {
  current: "overview" | "projects" | "devices";
  project?: ProjectId | undefined;
}) {
  const { locale } = useLocale(),
    c = monitorViewCopy(locale);
  const { userId } = useAuth();
  const client = useQueryClient();
  const read = useServerFn(getFleet);
  function prepareDevices() {
    if (userId) {
      void client.prefetchQuery({
        queryKey: ["fleet", userId],
        queryFn: () => read(),
        staleTime: 15000,
      });
    }
  }
  const deviceProject = FLEET_PROJECTS.some((id) => id === project) ? project : undefined;
  return (
    <div className="header-view-switch" role="navigation" aria-label={c.navigation}>
      <Link
        to="/$locale/overview"
        params={{ locale }}
        preload={current === "devices" ? "viewport" : "intent"}
        preloadDelay={0}
        onPointerEnter={prepareDevices}
        onFocus={prepareDevices}
        aria-current={current === "overview" ? "page" : undefined}
        title={c.overviewDescription}
      >
        <LayoutDashboard size={15} />
        <span>{c.overview}</span>
      </Link>
      <Link
        to="/$locale/devices"
        params={{ locale }}
        preload={current === "overview" ? "viewport" : "intent"}
        preloadDelay={0}
        onPointerEnter={prepareDevices}
        onFocus={prepareDevices}
        search={deviceProject ? { project: deviceProject } : {}}
        aria-current={current === "devices" ? "page" : undefined}
        title={c.deviceDescription}
      >
        <Monitor size={15} />
        <span>{onboardingCopy.devices[locale]}</span>
      </Link>
      <Link
        to="/$locale/projects/{-$project}"
        params={{ locale, project }}
        preload="intent"
        aria-current={current === "projects" ? "page" : undefined}
        title={c.projectDescription}
      >
        <Layers size={15} />
        <span>{c.projects}</span>
      </Link>
    </div>
  );
}
