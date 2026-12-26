import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { agentOnline, type AgentInfo } from "@/lib/device-agent";
import { setDeviceAgentOptions } from "@/lib/device-agent.functions";
import { agentCopy as c } from "./device-agent-copy";
import { useLocale } from "./site/locale";

export function AgentRecovery({
  agent, now, preview, onPreviewChange, disabled, onBusyChange, detailed,
}: {
  agent: AgentInfo;
  now: number;
  preview: boolean;
  onPreviewChange?: (enabled: boolean) => void;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  detailed?: boolean;
}) {
  const { locale } = useLocale();
  const { userId } = useAuth();
  const client = useQueryClient();
  const save = useServerFn(setDeviceAgentOptions);
  const [demo, setDemo] = useState<boolean>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { platform, monitorOnly } = agent.snapshot;
  if (monitorOnly || platform === "win32" || platform === "linux") return null;

  async function change(recovery: boolean) {
    if (preview) {
      if (onPreviewChange) onPreviewChange(recovery);
      else setDemo(recovery);
      return;
    }
    setFailed(false);
    setSaving(true);
    onBusyChange?.(true);
    try {
      await save({ data: { deviceId: agent.deviceId, recovery, logs: agent.logsEnabled } });
      const queryKey = ["device-agents", userId];
      client.setQueryData<AgentInfo[]>(queryKey, (list) => list?.map((item) =>
        item.deviceId === agent.deviceId ? { ...item, recoveryEnabled: recovery } : item
      ));
      void client.invalidateQueries({ queryKey });
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
      onBusyChange?.(false);
    }
  }

  const enabled = demo ?? agent.recoveryEnabled;
  const offline = !agentOnline(agent.lastSeen, now);
  return (
    <div className="agent-recovery">
      <label className="agent-recovery-toggle">
        <span>{c.recovery[locale]}</span>
        <small aria-live="polite">{saving ? c.saving[locale] : enabled ? c.on[locale] : c.off[locale]}</small>
        <input type="checkbox" role="switch" aria-label={c.recovery[locale]} checked={enabled}
          disabled={disabled || saving} onChange={(e) => void change(e.target.checked)} />
      </label>
      {failed ? <small role="alert">{c.error[locale]}</small>
        : offline ? <small>{c.recoveryOffline[locale]}</small>
        : detailed && <small>{c.recoveryHint[locale]}</small>}
    </div>
  );
}
