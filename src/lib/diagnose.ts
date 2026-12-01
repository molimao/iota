import type { DeviceStatus } from "./device-status";
import {
  agentDisplayPhase,
  agentOnline,
  currentAgentReason,
  type AgentInfo,
} from "./device-agent";
import { formatIota } from "./earnings";
import type { DeviceEarnings, MinerRecord } from "./iota-types";

export type Bilingual = { zh: string; en: string };

export type DiagnosisTone = "ok" | "info" | "warn";

export type DiagnosisNote = {
  code: string;
  tone: DiagnosisTone;
  title: Bilingual;
  cause: Bilingual;
  steps: Bilingual[];
  /** learn article slug that goes deeper on this note */
  slug?: string;
};

export type Diagnosis = {
  tone: DiagnosisTone;
  /** the one thing to read first */
  primary: DiagnosisNote;
  /** primary plus any additional reward-side findings */
  notes: DiagnosisNote[];
};

export type DiagnoseInput = {
  status: DeviceStatus;
  miner: MinerRecord | null;
  earnings: DeviceEarnings | null;
  earningsUsable: boolean;
  agent?: AgentInfo | undefined;
  statusFetchedAt?: number | null | undefined;
  now?: number | undefined;
};

const TONE_RANK: Record<DiagnosisTone, number> = { ok: 0, info: 1, warn: 2 };

function amount(units: number | null | undefined) {
  return {
    zh: formatIota(units ?? null, 4, "zh"),
    en: formatIota(units ?? null, 4, "en"),
  };
}

const RUNNING_FINE: DiagnosisNote = {
  code: "ok",
  tone: "ok",
  title: { zh: "未见异常", en: "No issue found" },
  cause: {
    zh: "官方最近一次采样显示该设备在训练，且今日已有记账收益。",
    en: "The latest official sample shows this device training, and today has accounted rewards.",
  },
  steps: [],
};

function agentNote(input: DiagnoseInput): DiagnosisNote | null {
  const agent = input.agent;
  if (!agent) return null;
  const now = input.now ?? Date.now();
  if (!agentOnline(agent.lastSeen, now)) {
    return {
      code: "agent_offline",
      tone: "warn",
      title: { zh: "本机 Agent 心跳已停", en: "The local Agent heartbeat stopped" },
      cause: {
        zh: "最近 90 秒没有收到这台电脑的 Agent 心跳。这只能说明本机状态未知，不能证明训练已经停止。",
        en: "No Agent heartbeat from this computer in the last 90 seconds. Local state is unknown; this does not prove training stopped.",
      },
      steps: [
        {
          zh: "先检查电脑是否休眠、断网，以及 Agent 是否仍在运行。",
          en: "Check whether the computer slept, lost network, or stopped the Agent.",
        },
        {
          zh: "恢复心跳后再看排队、训练和收益，不要只凭这一条重启 Train at Home。",
          en: "Once the heartbeat returns, recheck queue, training and rewards. Do not restart Train at Home based only on this.",
        },
      ],
      slug: "mac-status-and-restart",
    };
  }

  const phase = agentDisplayPhase(
    agent,
    { status: input.status, fetchedAt: input.statusFetchedAt ?? null },
    now,
  );
  const reason = currentAgentReason(agent, now);
  if (reason?.code === "registration_failed") {
    return {
      code: "registration_failed",
      tone: "warn",
      title: { zh: "本机注册失败，当前不会进入训练", en: "Local registration failed, so training cannot start" },
      cause: {
        zh: "Agent 在最近的本机日志中读到了注册失败。心跳仍在线，但项目还没有接受这次训练注册。",
        en: "The Agent found a registration failure in the latest local log. The heartbeat is online, but the project has not accepted this training registration.",
      },
      steps: [
        {
          zh: "确认 Miner ID 未变，且电脑网络可以访问项目接口。",
          en: "Confirm the Miner ID has not changed and the computer can reach the project API.",
        },
        {
          zh: "查看最新注册日志后再处理；不要为了清掉提示连续重启。",
          en: "Inspect the latest registration log before acting. Do not restart repeatedly just to clear the message.",
        },
      ],
      slug: "iota-registration-failed",
    };
  }
  if (reason?.code === "registration_expired") {
    return {
      code: "registration_expired",
      tone: "warn",
      title: { zh: "注册已过期，正在等待重新注册", en: "Registration expired; waiting to register again" },
      cause: {
        zh: "本机日志显示上一段注册已经过期。当前收益为 0 可能是这段等待造成的，但仍要等下一次注册结果。",
        en: "The local log says the previous registration expired. Zero rewards may come from this wait, but the next registration result still needs to arrive.",
      },
      steps: [
        {
          zh: "保持 Train at Home 和 Agent 运行，等待下一次注册或排队状态。",
          en: "Keep Train at Home and the Agent running while waiting for the next registration or queue state.",
        },
        {
          zh: "只有在训练进程明确停止、日志反复失败时才做恢复操作。",
          en: "Run recovery only when the training process is clearly stopped or the log keeps failing.",
        },
      ],
      slug: "iota-registration-expired",
    };
  }
  if (["reset_loop", "api_dns", "api_unreachable", "worker_crashed", "kicked"].includes(reason?.code ?? "")) {
    return {
      code: reason!.code,
      tone: "warn",
      title: {
        zh:
          reason!.code === "reset_loop"
            ? "本机在反复重置注册"
            : reason!.code === "api_dns"
              ? "本机无法解析项目域名"
              : reason!.code === "api_unreachable"
                ? "本机连不上项目接口"
                : reason!.code === "worker_crashed"
                  ? "训练进程刚崩溃过"
                  : "项目把本机移出了当前训练",
        en:
          reason!.code === "reset_loop"
            ? "The local Agent is repeatedly resetting registration"
            : reason!.code === "api_dns"
              ? "The computer cannot resolve the project domain"
              : reason!.code === "api_unreachable"
                ? "The computer cannot reach the project API"
                : reason!.code === "worker_crashed"
                  ? "The training process crashed"
                  : "The project removed this computer from the current run",
      },
      cause: {
        zh: "这是 Agent 从本机日志读到的具体原因。网页会继续显示状态，但不要把 0 收益解释成正常排队。",
        en: "This is the specific cause read from the local log. The site will keep updating, but zero rewards should not be treated as ordinary queuing.",
      },
      steps: [
        {
          zh: "先查看本机诊断中的原始状态和发生时间，再检查网络、磁盘空间或应用日志。",
          en: "Check the original local status and time first, then inspect connectivity, disk space, or the app log.",
        },
        {
          zh: "问题明确属于进程停止或崩溃后再恢复；连续重置时先停手收集日志。",
          en: "Recover after confirming the worker stopped or crashed. If resets continue, stop and collect the log first.",
        },
      ],
      slug: "mac-status-and-restart",
    };
  }
  if (phase === "queued") {
    const position = agent.snapshot.queue?.position;
    return {
      code: "agent_queued",
      tone: "info",
      title: {
        zh: position ? `本机在线，正在排队 #${position}` : "本机在线，正在等待任务",
        en: position ? `Online and queued at #${position}` : "Online and waiting for a task",
      },
      cause: {
        zh: "这是本机 Agent 的排队状态。排队名次不是预计等待时间，也不能换算今天会赚多少。",
        en: "This is the local Agent queue state. The rank is not an ETA and does not determine today's rewards.",
      },
      steps: [
        {
          zh: "保持训练运行；只有排位持续不变并伴随训练进程停止时，才需要继续排查。",
          en: "Keep training running. Investigate further only if the rank stays unchanged and the worker also stops.",
        },
        {
          zh: "空闲挖矿由用户单独开启；IOTA 开始训练后会自动让出优先权。",
          en: "Idle mining is a separate opt-in; IOTA takes priority when training starts.",
        },
      ],
      slug: "iota-queue-not-moving",
    };
  }
  if (phase === "preparing") {
    return {
      code: "agent_preparing",
      tone: "info",
      title: { zh: "本机在线，正在注册或初始化", en: "Online and registering or initializing" },
      cause: {
        zh: "Agent 能看到训练进程，但本机还没有报出可确认的训练进度。",
        en: "The Agent can see the worker, but the computer has not reported confirmed training progress yet.",
      },
      steps: [
        {
          zh: "等待下一次本机状态上报；不要把初始化中的空收益直接当成故障。",
          en: "Wait for the next local report. Do not treat empty rewards during initialization as a fault.",
        },
        {
          zh: "超过多次上报仍停在同一步时，再看注册失败、网络错误或应用日志。",
          en: "If several reports remain on the same step, check registration errors, connectivity, or the app log.",
        },
      ],
      slug: "iota-stuck-initializing",
    };
  }
  if (phase === "stopped" || phase === "workerStopped") {
    return {
      code: phase === "stopped" ? "agent_stopped" : "worker_stopped",
      tone: "warn",
      title: {
        zh: phase === "stopped" ? "本机 Train at Home 已停止" : "应用开着，但训练进程已停止",
        en: phase === "stopped" ? "Train at Home is stopped" : "The app is open, but the worker stopped",
      },
      cause: {
        zh: "Agent 最近一次心跳在线，但本机没有运行中的训练进程。",
        en: "The latest Agent heartbeat is online, but no training worker is running locally.",
      },
      steps: [
        {
          zh: "在这台电脑上查看应用状态和最近日志。",
          en: "Check the app state and recent log on this computer.",
        },
        {
          zh: "确认是主动停止或进程退出后，再使用启动或恢复操作。",
          en: "After confirming a deliberate stop or worker exit, use Start or recovery.",
        },
      ],
      slug: "mac-status-and-restart",
    };
  }
  if (phase === "blocked") {
    return {
      code: "agent_blocked",
      tone: "warn",
      title: { zh: "本机训练被中断", en: "Local training is interrupted" },
      cause: {
        zh: "Agent 读到训练进程仍在，但项目状态或本机错误阻止了继续训练。",
        en: "The Agent sees a running worker, but a project state or local error is blocking training.",
      },
      steps: [
        {
          zh: "查看本机最近状态和日志，确认具体错误。",
          en: "Check the latest local state and log to identify the error.",
        },
        {
          zh: "不要只因为收益为 0 连续重新启动。",
          en: "Do not repeatedly restart just because rewards are zero.",
        },
      ],
      slug: "mac-status-and-restart",
    };
  }
  if (phase === "waiting") {
    return {
      code: "agent_waiting",
      tone: "info",
      title: { zh: "本机在线，本轮没有待处理任务", en: "Online with no task in this round" },
      cause: {
        zh: "本机训练进程在运行，但当前状态表示没有可以确认的计算任务。",
        en: "The local worker is running, but its current state shows no confirmed compute task.",
      },
      steps: [
        {
          zh: "保持运行，等下一轮任务；空收益在这个阶段可能只是没有记账任务。",
          en: "Keep it running and wait for the next task. Empty rewards may simply mean no accounted task yet.",
        },
        {
          zh: "若同时出现错误或进程停止，再按对应原因处理。",
          en: "If an error or stopped worker also appears, handle that specific cause.",
        },
      ],
      slug: "iota-online-no-rewards-diagnosis",
    };
  }
  if (
    ["working", "training", "uploading", "merging"].includes(phase) &&
    ["not_found", "unknown", "refresh_interrupted"].includes(input.status)
  ) {
    return {
      code: "agent_active",
      tone: "info",
      title: { zh: "本机在线且已有训练活动", en: "Online with local training activity" },
      cause: {
        zh: "本机 Agent 最近一次上报显示应用和训练进程正常。公开名单或网页收益还没有同步，不等于本机已经停止。",
        en: "The latest local Agent report shows the app and worker running. A missing roster entry or unsynced reward does not mean the computer stopped.",
      },
      steps: [
        {
          zh: "保持训练，等待官方名单和记账下一次更新。",
          en: "Keep training and wait for the next official roster and accounting update.",
        },
        {
          zh: "只有本机明确报错或进程停止时，才进入恢复流程。",
          en: "Enter recovery only when the computer reports an error or the worker stops.",
        },
      ],
      slug: "mac-status-and-restart",
    };
  }
  return null;
}

function statusNote(input: DiagnoseInput): DiagnosisNote {
  switch (input.status) {
    case "refresh_interrupted":
      return {
        code: "refresh_interrupted",
        tone: "info",
        title: {
          zh: "是本站未能读取数据，不是设备故障",
          en: "This site could not read data; the device is not implicated",
        },
        cause: {
          zh: "超过 5 分钟未能成功读完官方接口，页面数字停在上一次成功读取。",
          en: "No successful read of the official API for over five minutes. The numbers below are from the last successful fetch.",
        },
        steps: [
          {
            zh: "等待一两分钟，或点击一次「立即刷新」。",
            en: "Wait a minute or two, or press Refresh now.",
          },
          {
            zh: "此期间设备上的训练不受影响，无需重启 Train at Home。",
            en: "Training on the device continues. There is no need to restart Train at Home.",
          },
          {
            zh: "若超过十几分钟仍未恢复，多为官方接口不稳定，可继续等待。",
            en: "If it does not recover in fifteen minutes, the official API is likely unstable. Waiting is sufficient.",
          },
        ],
        slug: "what-refresh-interrupted-means",
      };
    case "not_found":
      return {
        code: "not_found",
        tone: "warn",
        title: { zh: "名单中没有该 Miner ID", en: "This Miner ID is not in any run" },
        cause: {
          zh: "所有进行中的训练任务名单均读取成功，其中没有该 ID。",
          en: "Every active run list was fetched successfully and none of them contains this ID.",
        },
        steps: [
          {
            zh: "在 Train at Home 的 Miner 页面重新复制完整 ID，避免漏字。",
            en: "Copy the full ID again from the Miner page in Train at Home, making sure nothing is cut off.",
          },
          {
            zh: "确认复制的是公开 SS58 hotkey，不是 coldkey。",
            en: "Check that the public SS58 hotkey was copied, not the coldkey.",
          },
          {
            zh: "若 ID 正确，可能尚未被分配到训练任务，需等待下一轮。",
            en: "If the ID is correct, the device may not be assigned to a run yet. Wait for the next round.",
          },
        ],
        slug: "device-not-found",
      };
    case "unknown":
      return {
        code: "unknown",
        tone: "info",
        title: { zh: "本次名单读取不完整", en: "Incomplete coverage this round" },
        cause: {
          zh: "部分训练任务名单本次未能读取，覆盖不完整，暂无法判断。",
          en: "A few run lists could not be fetched this round, so coverage is incomplete.",
        },
        steps: [
          {
            zh: "等待下一次自动刷新，约 30 秒。",
            en: "Wait for the next automatic refresh, about 30 seconds.",
          },
          { zh: "无需在设备上进行操作。", en: "No action is required on the device." },
        ],
      };
    case "idle":
      return {
        code: "idle",
        tone: "warn",
        title: { zh: "官方未将该设备计为训练中", en: "Not counted as participating" },
        cause: {
          zh: "名单中有该 ID，但状态为未参与。此类情况通常需在本机排查。",
          en: "The ID is listed but reported as not participating. This usually points to the device itself.",
        },
        steps: [
          {
            zh: "在该设备上确认 Train at Home 仍在运行，状态是否为 Connected。",
            en: "Check that Train at Home is still open on that device and shows Connected.",
          },
          {
            zh: "检查设备是否休眠、断网，或被系统睡眠中断。",
            en: "Check whether the device slept, lost network, or was suspended by the system.",
          },
          {
            zh: "应用重新连接后，本页通常在两三分钟内更新。",
            en: "Once the app reconnects, this page typically updates within two or three minutes.",
          },
        ],
        slug: "device-status",
      };
    case "waiting":
      return {
        code: "waiting",
        tone: "info",
        title: { zh: "在线，等待任务", en: "Online and waiting for tasks" },
        cause: {
          zh: "官方最近一次采样显示该设备在线，但没有处理量。",
          en: "The latest official sample reports this device online with no throughput.",
        },
        steps: [
          {
            zh: "此为正常状态。分配到任务后会出现吞吐量，无需处理。",
            en: "This is normal. Throughput appears once a task is assigned. No action is required.",
          },
          {
            zh: "若连续多轮仍在等待，再查看设备上的应用日志。",
            en: "If it remains in this state for many rounds, check the app log on the device.",
          },
        ],
        slug: "device-status",
      };
    default:
      return RUNNING_FINE;
  }
}

function rewardNotes(input: DiagnoseInput): DiagnosisNote[] {
  const notes: DiagnosisNote[] = [];
  const earnings = input.earnings;

  if (earnings?.error || (earnings && !input.earningsUsable)) {
    notes.push({
      code: "earnings_stale",
      tone: "info",
      title: { zh: "收益未刷新，金额为旧数据", en: "Rewards did not refresh; amounts are old" },
      cause: {
        zh: "收益接口本次未返回，页面保留上一次成功读取的金额。",
        en: "The rewards endpoint did not respond this round, so the last known amounts are kept.",
      },
      steps: [
        { zh: "点击一次「立即刷新」。", en: "Press Refresh now." },
        {
          zh: "官方接口偶尔超时，通常数分钟后恢复。",
          en: "The official endpoint times out occasionally and usually recovers on its own.",
        },
      ],
    });
    return notes;
  }

  if (!earnings) return notes;

  const trainingNow = input.status === "contributing";
  if (trainingNow && earnings.todayUnits === 0) {
    notes.push({
      code: "no_today_rewards",
      tone: "info",
      title: { zh: "正在训练，今日尚未记账", en: "Training, but nothing accounted today yet" },
      cause: {
        zh: "官方按批次记账，训练与入账之间存在延迟。香港时间今日 0 点之后尚无新记录。",
        en: "Official accounting runs in batches, so there is a lag between training and a record. Nothing new since midnight Hong Kong time.",
      },
      steps: [
        {
          zh: "打开「收益记录」，查看最后一条记账时间。",
          en: "Open Reward history and check when the last record was written.",
        },
        {
          zh: "昨日有记录而今日没有，通常表示尚未到下一次记账。",
          en: "Records yesterday but none today usually means the next batch has not run.",
        },
        {
          zh: "若超过一整天仍无新记录，再按上方说明检查设备。",
          en: "If a full day passes with no new record, follow the device check above.",
        },
      ],
      slug: "how-rewards-work",
    });
  }

  const pending = earnings.pendingUnits;
  const minimum = earnings.minimumPayoutUnits;
  if (pending !== null && minimum !== null && minimum > 0 && pending > 0 && pending < minimum) {
    const have = amount(pending);
    const need = amount(minimum);
    notes.push({
      code: "below_minimum_payout",
      tone: "info",
      title: { zh: "有收益，但还没到最低支付额", en: "Earned, but below the payout threshold" },
      cause: {
        zh: `待结算 ${have.zh} IOTA，官方最低支付额为 ${need.zh} IOTA，未达阈值前先累计。`,
        en: `Pending is ${have.en} IOTA and the official payout minimum is ${need.en} IOTA, so it accumulates first.`,
      },
      steps: [
        {
          zh: "达到阈值后由官方一次性发放。",
          en: "Once it clears the threshold the official side pays it out.",
        },
        {
          zh: "此处显示的是记账口径，不是钱包余额。",
          en: "The figures here are accounting records, not a wallet balance.",
        },
      ],
      slug: "how-rewards-work",
    });
  }

  if (earnings.frozenUnits !== null && earnings.frozenUnits > 0) {
    const frozen = amount(earnings.frozenUnits);
    notes.push({
      code: "frozen",
      tone: "info",
      title: { zh: "有一部分收益被冻结", en: "Part of the rewards is frozen" },
      cause: {
        zh: `官方标记了 ${frozen.zh} IOTA 为冻结，今日收益不计入该部分。`,
        en: `The official side marked ${frozen.en} IOTA as frozen. Today's total excludes it.`,
      },
      steps: [
        {
          zh: "冻结由官方决定，本站按原样显示。",
          en: "Freezing is decided upstream. This site reports it as-is.",
        },
        {
          zh: "可在「收益记录」中查看具体条目。",
          en: "Reward history shows which records are affected.",
        },
      ],
      slug: "how-rewards-work",
    });
  }

  return notes;
}

export function diagnoseDevice(input: DiagnoseInput): Diagnosis {
  const local = agentNote(input);
  const official = statusNote(input);
  const primary = local ?? official;
  const rewards = rewardNotes(input);
  const supportingOfficial =
    local && official.code !== "ok" && official.tone !== "warn" ? [official] : [];
  const notes =
    primary.code === "ok" && rewards.length
      ? rewards
      : [primary, ...supportingOfficial, ...rewards];
  const tone = notes.reduce<DiagnosisTone>(
    (worst, note) => (TONE_RANK[note.tone] > TONE_RANK[worst] ? note.tone : worst),
    "ok",
  );
  return { tone, primary: notes[0] ?? RUNNING_FINE, notes: notes.length ? notes : [RUNNING_FINE] };
}

/** Shown under every diagnosis: the three ways people compare numbers and get confused. */
export const RECONCILE_NOTES: Array<{ q: Bilingual; a: Bilingual }> = [
  {
    q: { zh: "与官方面板数字不一致？", en: "Numbers differ from the official dashboard?" },
    a: {
      zh: "两边采样时刻不同，官方面板也有缓存。相差一轮属于正常，数量级差异才需要排查。",
      en: "The two sides sample at different moments and the official dashboard also caches. A one-round gap is normal; an order of magnitude is not.",
    },
  },
  {
    q: { zh: "美元金额为何变化？", en: "Why does the USD figure move?" },
    a: {
      zh: "美元按 SN9 公开市场价折算，价格会变动。IOTA 数量才是官方记录。",
      en: "USD is an estimate from the public SN9 market price, which moves. Only the IOTA amount is the official record.",
    },
  },
  {
    q: { zh: "累计收益为何不等于到账金额？", en: "Why is lifetime not what was received?" },
    a: {
      zh: "累计取官方 total earned，其中包含尚未结算和被冻结的部分，不是钱包余额。",
      en: "Lifetime uses the official total earned, which includes pending and frozen amounts. It is not a wallet balance.",
    },
  },
];
