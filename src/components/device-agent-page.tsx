import { AgentRecovery } from "./agent-recovery";
import { agentListInput } from "@/lib/device-agent";
import { LinuxAgentSetup } from "./linux-agent-setup";
import { AgentGpu } from "./agent-gpu";
import { useAgentClock } from "@/hooks/use-agent-clock";
import { crashPreviewResult } from "./agent-crash-preview";
import { AgentCrashAnalysis } from "./agent-crash-analysis";
import { AgentUpdate } from "./agent-update";
import { AgentBatchPanel } from "./agent-batch";
import { batchCopy } from "./agent-batch-copy";
import { AgentHistory } from "./agent-history";
import { AgentStatus, AgentCommandResult } from "./agent-insights";
import { AgentFilterSelect, agentFilterCopy } from "./agent-filter";
import { matchesAgentFilter, type AgentFilter } from "@/lib/device-agent";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { useFleet } from "@/hooks/use-fleet";
import { useLocale } from "./site/locale";
import { LANGUAGE_TAG } from "@/lib/site";
import { AGENT_DOWNLOAD_URL, AGENT_RELEASE, WINDOWS_AGENT_DOWNLOAD_URL, agentDisplayPhase, agentUpdateAvailable, type AgentInfo } from "@/lib/device-agent";
import { ProjectMinerSlots } from "./device-miner-summary";
import { DiscreteAgentReading } from "./discrete-agent-reading";
import {
  getDeviceAgents,
  pairDeviceAgent,
  deviceAgentCommand,
  setDeviceAgentOptions,
  revokeDeviceAgent,
} from "@/lib/device-agent.functions";
import { agentCopy as copy } from "./device-agent-copy";
export function DeviceAgentPage({ preview = false }: { preview?: boolean }) {
  const showPairing = useRouterState({ select: (s) => s.location.hash === "agent-pairing" });
  const crashPreview = useRouterState({select:(s)=>new URLSearchParams(s.location.searchStr).get("crash")==="done"});
  const revealDevice = useCallback((node: HTMLElement | null) => {
    if (node) requestAnimationFrame(() => node.scrollIntoView({ block: "center" }));
  }, []);
  const requestedDevice = useRouterState({ select: (s) => new URLSearchParams(s.location.searchStr).get("device") });
  const requestedMiner = useRouterState({ select: (s) => new URLSearchParams(s.location.searchStr).get("miner") });
  const auth = useAuth(),
    fleet = useFleet(preview ? null : auth.userId, preview ? false : auth.ready),
    { locale } = useLocale(),
    client = useQueryClient();
  const t = Object.fromEntries(Object.entries(copy).map(([k, v]) => [k, v[locale]])) as {
    [K in keyof typeof copy]: string;
  };
  const list = useServerFn(getDeviceAgents),
    pair = useServerFn(pairDeviceAgent),
    command = useServerFn(deviceAgentCommand),
    settings = useServerFn(setDeviceAgentOptions),
    revoke = useServerFn(revokeDeviceAgent);
  const [code, setCode] = useState<{ token: string; expiresAt: number; deviceId: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [pairedDevice, setPairedDevice] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["device-agents", auth.userId],
    queryFn: () => list(agentListInput()),
    enabled: !preview && !!auth.userId,
    refetchInterval: code && Date.now() < code.expiresAt ? 3000 : 10000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const now = useAgentClock();
  const example: AgentInfo =
    {
      deviceId: "demo-mac",
      lastSeen: new Date(now).toISOString(),
      snapshot: {
        appRunning: true,
        workerRunning: true,
        appCpu: 286.5,
        processMemoryMb: 2810,
        load: 3.2,
        logs: '[2026-10-15 10:32:00.000] training throughput=24.8 tokens/s\n[2026-10-15 10:28:00.000] training status: {"state": "initializing"}',
        version: AGENT_RELEASE,
        trainingState:{phase:"training",status:"forward",observedAt:new Date(now).toISOString()},
      },
      logsEnabled: true,
      recoveryEnabled: false,
      pending: null,
      latestCommand: null,
    };
  const examples: AgentInfo[] = Array.from({length:4},(_,i)=>({...example,
    deviceId:`00000000-0000-4000-8000-00000000000${i+1}`,
    lastSeen:new Date(now-(i===3?180000:0)).toISOString(),
    snapshot:{...example.snapshot,...(i===1?{queue:{position:182,observedAt:new Date(now).toISOString()}}:{}),...(i===2?{version:"1.0.5"}:{})},
  }));
  const [demo, setDemo] = useState<AgentInfo[] | null>(null),
    [device, setDevice] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null),
    [confirm, setConfirm] = useState<string | null>(null);

  useEffect(() => {
    if (!confirm) return;
    const timer = setTimeout(() => setConfirm(null), 30000);
    return () => clearTimeout(timer);
  }, [confirm]);
  const actor = useRef(auth.userId);
  actor.current = auth.userId;
  useEffect(() => {
    setCode(null);
    setDevice("");
    setConfirm(null);
    setPairedDevice(null);
  }, [auth.userId]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AgentFilter>("all");
  const agents = preview ? (demo ?? examples) : (q.data ?? []);
  const agentNames = Object.fromEntries(agents.map((a,i)=>[a.deviceId,preview?["Mac Studio","Mac mini","MacBook Pro","MacBook Air"][i]??"Mac":fleet.devices.find(d=>d.id===a.deviceId)?.name??"Mac"]));
  useEffect(() => {
    if (code && q.data?.some((a) => a.deviceId === code.deviceId && a.lastSeen)) {
      setPairedDevice(code.deviceId);
      setCode(null);
      setDevice("");
    }
  }, [code, q.data]);
  useEffect(() => { setCopied(false); setCopyFailed(false); }, [code?.token]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  const visibleAgents = agents.filter(a => {
    const d = fleet.devices.find(d => d.id === a.deviceId);
    const text = `${agentNames[a.deviceId]} ${d?.bindings.map(b => b.identifier).join(" ") ?? ""}`.toLowerCase();
    return text.includes(search.trim().toLowerCase()) && matchesAgentFilter(a, statusFilter, now);
  });
  const candidates = fleet.devices.filter(
    (d) => d.bindings.some((b) => b.project === "iota" ||
      ((b.project === "bnt" || b.project === "prl") && !!b.worker.trim())) &&
      !agents.some((a) => a.deviceId === d.id),
  );
  const linkedDevice = candidates.find((d) => requestedDevice
    ? d.id === requestedDevice
    : !!requestedMiner && d.bindings.some((b) => b.project === "iota" && b.identifier === requestedMiner))?.id;
  useEffect(() => {
    if (linkedDevice) setDevice(linkedDevice);
  }, [linkedDevice, auth.userId]);
  async function act(fn: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
      if (!preview) await client.invalidateQueries({ queryKey: ["device-agents", auth.userId] });
    } catch {
      setError(t.error);
    } finally {
      setBusy(false);
    }
  }
  function requiresConfirm(id: string, action: string) {
    const k = `${id}:${action}`;
    if (confirm !== k) {
      setConfirm(k);
      return false;
    }
    setConfirm(null);
    return true;
  }
  return (
    <main id="main" className="projects-page agent-page">
      <header className="project-heading">
        <div>
          <h1>{t.settings}</h1>
          <a className="agent-entry" href={`/${locale}/projects/iota#idle-mining`}>{t.miningSettings} · BNT / XDS ↗</a>
        </div>
        <a href={`/${locale}/devices`}>{t.back} →</a>
      </header>
      {preview && <p className="review-notice">{t.demo}</p>}
      {!preview && !auth.userId ? (
        <button
          className="site-button"
          disabled={!auth.ready || auth.signingIn}
          onClick={() => void auth.signInWithGoogle()}
        >
          {t.login}
        </button>
      ) : (
        <>
          <div className="agent-tools">
          <details id="agent-pairing" className="agent-setup-guide"
            open={showPairing || !!linkedDevice || (!preview && q.isSuccess && !agents.length)}>
            <summary>{t.setupTitle}</summary>
          {!preview && !q.isError && (
            <section className="compute-panel agent-pair">
              {!candidates.length ? (
                <p>{agents.length ? t.allConnected : t.empty} <a href={`/${locale}/devices`}>{t.back} →</a></p>
              ) : (
                <>
                  <label>
                    {t.choose}
                    <select
                      value={device}
                      disabled={busy}
                      onChange={(e) => {
                        setDevice(e.target.value);
                        setCode(null);
                      }}
                    >
                      <option value="">—</option>
                      {candidates.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="site-button"
                    disabled={busy || !device}
                    onClick={() =>
                      void act(async () => {
                        const requestedUser = auth.userId;
                        const result = await pair({ data: { deviceId: device } });
                        if (actor.current === requestedUser) {
                          setCode({ ...result, deviceId: device });
                          setPairedDevice(null);
                        }
                      })
                    }
                  >
                    {t.pair}
                  </button>
                </>
              )}
              {code && (
                <div className="agent-pair-code">
                  <p>{t.steps}</p>
                  <div className="agent-code-actions">
                    <code>{now < code.expiresAt ? code.token : "—"}</code>
                    <button type="button" className="fleet-outline" disabled={now >= code.expiresAt} onClick={async () => {
                      const token = code.token;
                      try {
                        await navigator.clipboard.writeText(token);
                        setCopied(true); setCopyFailed(false);
                      } catch { setCopyFailed(true); }
                    }}>{copied ? t.copied : t.copyCode}</button>
                  </div>
                  <p role="status">{copyFailed ? t.copyFailed : now >= code.expiresAt ? t.codeExpired : t.waitPair}</p>
                  <div className="agent-pair-actions">
                  <button type="button" className="fleet-outline" disabled={q.isFetching} onClick={() => void q.refetch()}>{t.checkPair}</button>
                  </div>
                </div>
              )}
            </section>
          )}
        <div className="agent-setup-content">
          <div><strong>macOS</strong><a className="site-button" href={AGENT_DOWNLOAD_URL} download>{t.install}</a><span>{t.setupRun}</span></div>
          <div><strong>Windows · BNT / PRL / XDS</strong><a className="site-button" href={WINDOWS_AGENT_DOWNLOAD_URL} download>{t.windowsDownload}</a><span>{t.windowsSetup}</span></div>
        </div>
            <LinuxAgentSetup/>
          </details>
          {(preview || !!auth.userId) && agents.length > 0 && <details className="agent-batch-disclosure">
            <summary>{batchCopy(locale).title} <span className="agent-pro-badge">PRO</span></summary>
            <AgentBatchPanel
              key={auth.userId ?? "preview"} agents={agents} now={now} locale={locale} preview={preview} userId={auth.userId}
              names={agentNames}
            />
          </details>}
          </div>
          {pairedDevice && <p role="status" className="agent-pair-success">{fleet.devices.find((d) => d.id === pairedDevice)?.name ?? "Mac"} · {t.paired}</p>}
          {q.isError && !preview && <p role="alert">{t.unavailable}</p>}
          {error && <p role="alert">{error}</p>}
          <div className="agent-filter-toolbar">
            <input type="search" aria-label={agentFilterCopy.search[locale]} placeholder={agentFilterCopy.search[locale]} value={search} onChange={e=>setSearch(e.target.value)} />
            <AgentFilterSelect value={statusFilter} onChange={setStatusFilter} unpaired={false} />
            <span>{visibleAgents.length} / {agents.length}</span>
          </div>
          {agents.length > 0 && visibleAgents.length === 0 && <p role="status">{agentFilterCopy.empty[locale]}</p>}
          <div className="agent-grid agent-device-list">
            {visibleAgents.map((a) => {
              const s = a.snapshot,
                phase = agentDisplayPhase(a, undefined, now),
                name = agentNames[a.deviceId] ?? "Device",
                windows = s.platform === "win32";
              return (
                <section className="compute-panel" key={a.deviceId} data-phase={phase} data-selected={requestedDevice === a.deviceId || undefined} ref={requestedDevice === a.deviceId ? revealDevice : undefined}>
                  <div className="project-address-heading">
                    <h2>{name}</h2>
                    {windows && <small>Windows · {s.version} · {t.monitorOnly}</small>}
                  </div>
                  <AgentStatus agent={a} now={now} concise compact={windows} />
                  {windows ? <>
                    <ProjectMinerSlots agent={a} now={now} locale={locale}
                      bindings={fleet.devices.find((d) => d.id === a.deviceId)?.bindings.filter((b) => b.project === "bnt" || b.project === "prl") ?? []} />
                    <DiscreteAgentReading agent={a} now={now} locale={locale} />
                  </> : !q.isError && <AgentRecovery agent={a} now={now} preview={preview} detailed
                    disabled={busy} onBusyChange={setBusy}
                    onPreviewChange={(recoveryEnabled) => setDemo(agents.map((x) =>
                      x.deviceId === a.deviceId ? { ...x, recoveryEnabled } : x
                    ))} />}
                  <p className="compute-caption">
                    {t.lastReport} · {a.lastSeen ? new Date(a.snapshotAt ?? a.lastSeen).toLocaleString(LANGUAGE_TAG[locale]) : "—"}
                  </p>
                  {!windows && s.platform !== "linux" && !s.monitorOnly && <div className="agent-device-actions">
                    {([
                      ["start", t.start],
                      ["stop", confirm === `${a.deviceId}:stop` ? t.stopConfirm : t.stop],
                      ["restart", confirm === `${a.deviceId}:restart` ? t.restartConfirm : t.restart],
                    ] as const).map(([action, label]) => (
                      <button
                        className={action === "start" && phase === "stopped" ? "agent-action-primary" : "agent-action-secondary"}
                        key={action}
                        disabled={busy || phase === "offline" || !!a.pending}
                        onClick={() => {
                          if (action !== "start" && !requiresConfirm(a.deviceId, action)) return;
                          void act(async () => {
                            if (preview)
                              setDemo(agents.map((x) => x.deviceId === a.deviceId
                                ? { ...x, snapshot: { ...x.snapshot, appRunning: action !== "stop", workerRunning: action !== "stop", appCpu: action === "stop" ? null : 286.5, processMemoryMb: action === "stop" ? null : 2810 }, latestCommand: { action, status: "done", createdAt: new Date().toISOString() }, recoveryEnabled: action === "stop" ? false : x.recoveryEnabled }
                                : x));
                            else await command({ data: { deviceId: a.deviceId, action } });
                          });
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>}
                  <AgentCommandResult agent={a} />
                  {agentUpdateAvailable(s.version) && <AgentUpdate agent={a} disabled={busy} onPreviewUpdate={preview ? () => setDemo(agents.map(x=>x.deviceId===a.deviceId ? {...x,snapshot:{...x.snapshot,version:AGENT_RELEASE},latestCommand:{action:"update",status:"done",createdAt:new Date().toISOString()}}:x)) : undefined} />}
                  <details className="agent-more">
                    <summary>{t.more}</summary>
                    {!windows && <div className="compute-metrics">
                      <div className="compute-metric">
                        <span title={t.cpuNote}>{t.cpu}</span>
                        <strong>
                          {phase !== "offline" && s.appCpu != null ? `${s.appCpu.toFixed(1)}%` : "—"}
                        </strong>
                      </div>
                      <div className="compute-metric">
                        <span>{t.memory}</span>
                        <strong>
                          {phase !== "offline" && s.processMemoryMb != null
                            ? `${s.processMemoryMb.toFixed(0)} MB`
                            : "—"}
                        </strong>
                      </div>
                    </div>}
                    <AgentGpu agent={a} now={now}/>
                    {!windows && <><label className="agent-option">
                      <input
                        type="checkbox"
                        checked={a.logsEnabled}
                        disabled={busy || s.platform === "linux" || s.monitorOnly === true}
                        onChange={(e) => void act(async () => {
                          if (preview) setDemo(agents.map((x) => x.deviceId === a.deviceId ? { ...x, logsEnabled: e.target.checked } : x));
                          else await settings({ data: { deviceId: a.deviceId, recovery: a.recoveryEnabled, logs: e.target.checked } });
                        })}
                      />
                      <span>{t.logs}</span>
                    </label>
                    <AgentCrashAnalysis deviceId={a.deviceId} logsEnabled={a.logsEnabled} preview={preview} previewResult={import.meta.env.DEV && preview && crashPreview ? crashPreviewResult : undefined} />
                    <AgentHistory deviceId={a.deviceId} preview={preview} logs={s.logs} /></>}
                    <details className="agent-danger-zone">
                      <summary>{t.manageConnection}</summary>
                      <p>{t.removeDeviceNote}</p>
                      <div className="agent-danger-actions">
                        <button className="agent-revoke" disabled={busy} onClick={() => {
                          if (!requiresConfirm(a.deviceId, "revoke")) return;
                          void act(async () => {
                            if (preview) setDemo(agents.filter((x) => x.deviceId !== a.deviceId));
                            else await revoke({ data: { deviceId: a.deviceId } });
                          });
                        }}>
                          {confirm === `${a.deviceId}:revoke` ? t.confirm : t.revoke}
                        </button>
                        <button type="button" className="agent-revoke" disabled={busy} onClick={() => {
                          if (!requiresConfirm(a.deviceId, "remove")) return;
                          void act(async () => {
                            if (preview) setDemo(agents.filter((x) => x.deviceId !== a.deviceId));
                            else await fleet.mutate({action: "remove", payload: {id: a.deviceId}});
                          });
                        }}>{confirm === `${a.deviceId}:remove` ? t.confirm : t.removeDevice}</button>
                      </div>
                    </details>
                  </details>

                </section>
              );
            })}
          </div>
        </>
      )}
    </main>
  );
}
