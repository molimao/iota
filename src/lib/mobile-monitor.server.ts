import { validComputeId } from "./compute";
import { discreteAddressKeys } from "./discrete";
import { hongKongDayStartSeconds } from "./earnings";
import { flyaiWalletStats } from "./flyai";
import { isPrivatePlatform, validPlatformId } from "./platforms";
import { isPoolProject, validNockAddress, validPoolAddress, poolName, poolProvider, PRL_POOL_IDS, type PoolProvider } from "./pool-projects";
import { BNT_REFERENCE_USD } from "./reference-prices";
import { poolHashrate } from "./pool-monitor";
import { finite, formatProjectBlockRecords, isAvailableProject, PROJECTS, record, validProjectAddress, type ProjectId } from "./projects";

type Metric = { label: string; value: string | number | null; unit?: string };
const result = (source: string, metrics: Metric[], fetchedAt: number | null, note?: string) =>
  ({ status: "ok", source, metrics, fetchedAt, note }) as const;
const status = (value: "invalid" | "unavailable" | "not-found" | "connection-required" | "private-stats") =>
  ({ status: value }) as const;
const unavailable = (error: string | null) => status(error === "not-found" || error === "private-stats" ? error : "unavailable");

type LookupOpts = {
  xdsPreview: boolean;
  includeHistory: boolean;
  reconcilePools: boolean;
  beforeHeight: number | undefined;
  nockId?: string;
};

async function pearlReconcile(address: string) {
  const { readPoolAccount } = await import("./pool-monitor.server");
  const results = await Promise.all(PRL_POOL_IDS.map(async (pool) => ({
    pool,
    result: await readPoolAccount("prl", address, pool),
  })));
  const accounts = results.flatMap(({ pool, result }) => {
    const d = result.data;
    if (!d || result.stale || result.error ||
      !(d.workerCount > 0 || [d.balance, d.paid, d.reward, d.hashrate, d.pendingEstimate].some((n) => (n ?? 0) > 0))) return [];
    return [{
      pool,
      paid: d.paid,
      unpaid: d.balance === null || d.pendingEstimate === null ? null : d.balance + (d.pendingEstimate ?? 0),
      rolling: d.period === "rolling24h" ? d.reward : null,
    }];
  });
  const sum = (key: "paid" | "unpaid" | "rolling") => {
    const values = accounts.map((row) => row[key]).filter((n): n is number => n != null);
    return values.length ? values.reduce((a, b) => a + b, 0) : null;
  };
  return {
    accounts,
    totals: { paid: sum("paid"), unpaid: sum("unpaid"), rolling: sum("rolling") },
    incomplete: results.some(({ result }) => (result.error && result.error !== "not-found") || result.stale),
  };
}

function formatMhs(value: number | null) {
  if (value == null) return null;
  return value >= 1000 ? `${(value / 1000).toFixed(value >= 10000 ? 1 : 2)} GH/s` : `${value.toFixed(value >= 100 ? 0 : 1)} MH/s`;
}

async function lookup(project: ProjectId, id: string, provider: string | undefined, opts: LookupOpts) {
  const { includeHistory, reconcilePools, beforeHeight } = opts;
  if (isPrivatePlatform(project)) return status("connection-required");
  if (project === "iota" || project === "gonka") return status("invalid");
  if (provider !== undefined && !isPoolProject(project)) return status("invalid");

  if (project === "prl" && reconcilePools) {
    if (!validPoolAddress(project, id)) return status("invalid");
    const reconcile = await pearlReconcile(id);
    const metrics: Metric[] = [
      { label: "累计已付", value: reconcile.totals.paid, unit: "PRL" },
      { label: "未付（含待确认）", value: reconcile.totals.unpaid, unit: "PRL" },
      { label: "近 24 小时收益", value: reconcile.totals.rolling, unit: "PRL" },
      { label: "有数据的矿池", value: reconcile.accounts.length },
    ];
    return {
      ...result("Pearl 多矿池", metrics, Date.now(), reconcile.incomplete ? "部分矿池暂未读到。" : undefined),
      reconcile,
    };
  }

  if (isPoolProject(project) && (project !== "quantus" || provider !== undefined)) {
    const { readPoolAccount } = await import("./pool-monitor.server");
    // The pool reader validates both the address and provider for the selected project.
    const pool = (provider ?? poolProvider(project)) as NonNullable<Parameters<typeof readPoolAccount>[2]>;
    const { data, fetchedAt, error, stale } = await readPoolAccount(project, id, pool);
    if (!data || data.sourceUnavailable) return unavailable(error);
    const unit = PROJECTS[project].token;
    const rateLabel = data.hashrateWindow === "1hr" ? "1 小时平均算力" : data.hashrateWindow === "10min" ? "10 分钟平均算力" : "矿池算力";
    const rewardLabel = project === "bnt" ? "近 24 小时已付" : data.period === "rolling24h" ? "近 24 小时收益" : "UTC 今日收益";
    const todayPaid = project === "bnt" && fetchedAt != null &&
      hongKongDayStartSeconds(fetchedAt) === hongKongDayStartSeconds() ? data.todayPaid : null;
    const metrics: Metric[] = data.chainBalanceExact !== undefined
      ? [{ label: "链上余额", value: data.chainBalanceExact, unit }]
      : [
          ...(todayPaid != null ? [{ label: "今日已付 · 香港", value: todayPaid, unit }] : []),
          { label: rateLabel, value: data.hashrate == null ? null : poolHashrate(project, data.hashrate, data.rateUnit) },
          { label: "Worker", value: data.workerCount },
          { label: "矿池待付", value: data.balance, unit },
          ...(data.pendingEstimate != null ? [{ label: "待成熟预估", value: data.pendingEstimate, unit }] : []),
          ...(data.queued != null ? [{ label: "排队支付", value: data.queued, unit }] : []),
          { label: "矿池累计已付", value: data.paid, unit },
          ...(data.period !== "unknown" ? [{ label: rewardLabel, value: data.reward, unit }] : []),
        ];
    const workers = data.workers.slice(0, 40).map((worker) => ({
      name: worker.name,
      hashrate: worker.hashrate == null ? null : poolHashrate(project, worker.hashrate, worker.rateUnit ?? data.rateUnit),
      online: worker.online,
      lastSeen: worker.lastSeen,
      ...(project === "bnt" ? {
        state: stale ? "stale" as const
          : worker.hashrate == null ? "unavailable" as const
          : worker.hashrate > 0 ? "mining" as const
          : "waiting" as const,
      } : {}),
    }));
    const payouts = (data.payouts ?? []).slice(0, 12).map((payout) => ({ at: payout.at, amount: payout.amount, unit }));
    const snapshot = {
      ...result(poolName(project, pool), metrics, fetchedAt, stale ? "来源暂时不可用，显示上次数据。" : data.partial ? "来源只提供部分数据。" : undefined),
      workers, payouts,
    };
    if (project === "prl" && pool === "luckypool" && opts.nockId && validNockAddress(opts.nockId)) {
      const { readLuckyPoolNock } = await import("./pool-monitor.server");
      const nock = await readLuckyPoolNock(opts.nockId);
      if (nock.data) {
        return {
          ...snapshot,
          nock: {
            source: "LuckyPool NOCK",
            metrics: [
              { label: "近 24 小时收益", value: nock.data.reward, unit: "NOCK" },
              { label: "矿池待付", value: nock.data.balance, unit: "NOCK" },
              ...(nock.data.pendingEstimate != null ? [{ label: "待成熟预估", value: nock.data.pendingEstimate, unit: "NOCK" }] : []),
              { label: "矿池累计已付", value: nock.data.paid, unit: "NOCK" },
            ],
            note: nock.stale ? "来源暂时不可用，显示上次数据。" : undefined,
          },
        };
      }
    }
    if (project !== "bnt" || !includeHistory) return snapshot;
    try {
      const { readBntHashrateHistory } = await import("./bnt-hashrate.server");
      const { hashrateChartPoints } = await import("./bnt-hashrate");
      const series = await readBntHashrateHistory(id, "24h");
      return series.data && !series.stale ? { ...snapshot, hashrateHistory: hashrateChartPoints(series.data) } : snapshot;
    } catch {
      return snapshot;
    }
  }

  switch (project) {
    case "quantus": {
      if (!validProjectAddress(project, id)) return status("invalid");
      const { readQuantusAccount } = await import("./projects-upstream.server");
      const { data, fetchedAt, error, stale } = await readQuantusAccount(id);
      if (!data) return unavailable(error);
      if (!data.found) return status("not-found");
      return {
        ...result("Quantus 主网", [
          { label: "累计区块奖励", value: data.lifetime, unit: "QTC" },
          { label: "香港时间今日奖励", value: data.today, unit: "QTC" },
          { label: "累计出块", value: data.blocks },
        ], fetchedAt, stale ? "来源暂时不可用，显示上次数据。" : undefined),
        records: formatProjectBlockRecords(data.recent, "QTC"),
      };
    }
    case "xid": {
      if (!validProjectAddress(project, id)) return status("invalid");
      const { readProjectNetwork } = await import("./projects-upstream.server");
      const { data, fetchedAt, error, stale } = await readProjectNetwork(project);
      if (!data) return unavailable(error);
      const workers = data.workers.filter((worker) => worker.address === id);
      if (!workers.length && data.balances[id] == null && data.minedBlocks[id] == null)
        return status(data.poolStale || stale ? "unavailable" : "not-found");
      const rates = workers.map((worker) => worker.hashrate);
      return {
        ...result("SuperKnet", [
          { label: "地址余额", value: data.balances[id] ?? null, unit: "XID" },
          { label: "已记录出块", value: data.minedBlocks[id] ?? null },
          { label: "名单 Worker", value: data.poolStale ? null : workers.length },
          { label: "Worker 合计算力", value: !data.poolStale && rates.length && rates.every((rate) => rate != null) ? rates.reduce<number>((sum, rate) => sum + rate!, 0) : null, unit: "MH/s" },
        ], fetchedAt, stale ? "来源暂时不可用，显示上次数据。" : undefined),
        workers: workers.slice(0, 40).map((worker) => ({
          name: worker.name,
          hashrate: formatMhs(worker.hashrate),
          reportedHashrate: formatMhs(worker.reportedHashrate),
          shares: worker.shares == null ? null : String(Math.round(worker.shares)),
          online: null,
          lastSeen: worker.lastSeen,
        })),
      };
    }
    case "flyai": {
      if (!/^0x[0-9a-fA-F]{40}$/.test(id)) return status("invalid");
      const { readFlyaiMonth } = await import("./flyai.server");
      const { data, fetchedAt, error, stale } = await readFlyaiMonth();
      if (!data) return unavailable(error);
      const wallet = flyaiWalletStats(data, id);
      if (!wallet) return status(stale ? "unavailable" : "not-found");
      return result("fly.ai", [
        { label: "本月积分", value: wallet.points },
        { label: "钱包排名", value: wallet.rank },
        { label: "积分月份", value: wallet.month },
      ], fetchedAt, stale ? "来源暂时不可用，显示上次数据。" : undefined);
    }
    case "nosana": {
      if (!validComputeId(project, id)) return status("invalid");
      const { readNosanaNode } = await import("./compute.server");
      const { data, fetchedAt, error, stale } = await readNosanaNode(id);
      return data ? result("Nosana", [
        { label: "运行中任务", value: data.running },
        { label: "完成任务", value: data.completed },
      ], fetchedAt, stale ? "来源暂时不可用，显示上次数据。" : undefined) : unavailable(error);
    }
    case "xds": {
      const keys = discreteAddressKeys(id);
      if (!keys) return status("invalid");
      const { readDiscreteSoloHistory } = await import("./discrete.server");
      const history = await readDiscreteSoloHistory(keys.spend, beforeHeight, opts.xdsPreview);
      const reward = history.blocks.reduce((sum, block) => sum + block.rewardUnits, 0) / 100;
      const hkt = (ms: number) => new Date(ms).toLocaleString("zh-CN", { timeZone: "Asia/Hong_Kong", hour12: false });
      return {
        ...result("Discrete 主网", [
          { label: "扫描范围内出块", value: history.blocks.length },
          { label: opts.xdsPreview ? "近 10 块奖励" : "区块奖励", value: reward, unit: "XDS" },
        ], Date.now(), `${opts.xdsPreview ? "快速预览 · " : ""}区块 ${history.fromHeight}–${history.toHeight}`),
        records: history.blocks.slice(0, 24).map((block) => ({
          title: `高度 ${block.height}`,
          detail: `${(block.rewardUnits / 100).toFixed(8).replace(/\.?0+$/, "")} XDS · ${hkt(block.timestamp * 1000)}`,
        })),
        scanBefore: history.fromHeight > 1 ? history.fromHeight : null,
      };
    }
    case "akash":
    case "golem":
    case "noid":
    case "acurast": {
      if (!validPlatformId(project, id)) return status("invalid");
      const { publicPlatform, mobileAcurast } = await import("./platforms.server");
      const { data, fetchedAt, error, stale } = project === "acurast"
        ? await mobileAcurast(id)
        : await publicPlatform(project, id);
      if (!data) return unavailable(error);
      const metrics: Metric[] = [];
      if (data.online != null) metrics.push({ label: "来源状态", value: data.online ? "在线" : "离线" });
      if (data.gpuCount != null) metrics.push({ label: "GPU 容量", value: data.gpuCount });
      if (data.acurast) metrics.push({ label: "关联处理器", value: data.acurast.processors.length });
      for (const manager of data.acurastRewards?.managers ?? []) {
        const suffix = data.acurastRewards!.managers.length > 1 ? ` · ${manager.id.slice(0, 6)}…${manager.id.slice(-4)}` : "";
        metrics.push({ label: `管理账户累计到账${suffix}`, value: manager.cumulative, unit: "ACU" });
        metrics.push({ label: `香港时间今日到账${suffix}`, value: manager.today, unit: "ACU" });
      }
      if (data.balanceExact != null || data.balance != null)
        metrics.push({ label: project === "noid" ? "矿池待付" : "余额", value: data.balanceExact ?? data.balance ?? null, unit: data.balanceUnit ?? PROJECTS[project].token });
      if (data.reward != null && data.period)
        metrics.push({ label: { rolling24h: "近 24 小时收益", utcDay: "UTC 今日收益", hkDay: "香港时间今日收益" }[data.period], value: data.reward, unit: data.rewardUnit ?? PROJECTS[project].token });
      if (data.lifetime != null) metrics.push({ label: "累计记录收益", value: data.lifetime, unit: data.rewardUnit ?? PROJECTS[project].token });
      return result(data.sourcePool ?? PROJECTS[project].name, metrics, fetchedAt, stale ? "来源暂时不可用，显示上次数据。" : data.partial ? "来源只提供部分数据。" : undefined);
    }
    default: return status("invalid");
  }
}

const metric = (label: string, value: string | number | null | undefined, unit?: string): Metric => ({ label, value: value ?? null, ...(unit ? { unit } : {}) });
type SeriesPoint = { height: number; value: number };
type BriefExtra = { series?: SeriesPoint[]; records?: { title: string; detail: string }[] };
const pack = (metrics: Metric[], fetchedAt: number | null, note?: string, extra?: BriefExtra) => ({
  status: "ok" as const,
  metrics,
  fetchedAt,
  note,
  ...(extra?.series?.length ? { series: extra.series } : {}),
  ...(extra?.records?.length ? { records: extra.records } : {}),
});

export async function projectBrief(project: ProjectId) {
  if (isPrivatePlatform(project)) return { ...status("connection-required"), metrics: [], note: "需网站连接" };
  try {
    if (project === "bnt") {
      const { bntNetworkSchema } = await import("./hardware-yield");
      const { upstreamJson } = await import("./upstream-json.server");
      const stats = bntNetworkSchema.parse(await upstreamJson("https://bntpool.com/api/stats"));
      return pack([
        metric("区块高度", stats.chain.current_job_height),
        metric("全网算力", stats.chain.network_hashrate, "H/s"),
      ], Date.now());
    }
    if (project === "xid" || project === "quantus") {
      const { readProjectNetwork } = await import("./projects-upstream.server");
      const { data, fetchedAt, stale, error } = await readProjectNetwork(project);
      if (!data) return { ...status(error === "not-found" ? "not-found" : "unavailable"), metrics: [] };
      const metrics = project === "xid"
        ? [metric("全网算力", formatMhs(finite(data.chainHashrate))), metric("矿池算力", formatMhs(finite(data.poolHashrate))), metric("名单 Worker", data.listedWorkers), metric("区块高度", data.height)]
        : [metric("历史矿工", data.minersEverRewarded), metric("账户", data.accounts), metric("出块间隔", data.blockSeconds, "秒"), metric("区块高度", data.height)];
      return pack(metrics, fetchedAt, stale ? "来源暂时不可用，显示上次数据。" : undefined, {
        series: data.series,
        ...(project === "quantus" ? { records: formatProjectBlockRecords(data.blocks, "QTC") } : {}),
      });
    }
    if (project === "nosana") {
      const { readComputeNetwork } = await import("./compute.server");
      const { data, fetchedAt, stale, error } = await readComputeNetwork(project);
      if (!data) return { ...status(error === "not-found" ? "not-found" : "unavailable"), metrics: [] };
      return pack([metric("运行中任务", data.active), metric("完成任务", data.completed)], fetchedAt, stale ? "来源暂时不可用，显示上次数据。" : undefined);
    }
    if (project === "flyai") {
      const { readFlyaiMonth } = await import("./flyai.server");
      const { data, fetchedAt, stale, error } = await readFlyaiMonth();
      if (!data) return { ...status(error === "not-found" ? "not-found" : "unavailable"), metrics: [] };
      return pack([metric("积分月份", data.month), metric("本月总积分", data.totalPoints), metric("参与钱包", data.wallets.length)], fetchedAt, stale ? "来源暂时不可用，显示上次数据。" : undefined);
    }
    if (project === "xds") {
      const { readDiscreteNetwork } = await import("./discrete.server");
      const { data, fetchedAt, stale, error } = await readDiscreteNetwork();
      if (!data) return { ...status(error === "not-found" ? "not-found" : "unavailable"), metrics: [] };
      return pack([metric("区块高度", data.height), metric("估计算力", Math.round(data.estimatedHashrate), "H/s"), metric("下一块奖励", data.nextReward, "XDS")], fetchedAt, stale ? "来源暂时不可用，显示上次数据。" : undefined);
    }
    return pack([], Date.now());
  } catch {
    return { ...status("unavailable"), metrics: [] };
  }
}

export async function mobileNetwork(request: Request) {
  const headers = { "cache-control": "no-store", "x-robots-tag": "noindex" };
  if (request.method !== "POST") return Response.json(status("invalid"), { status: 405, headers: { ...headers, allow: "POST" } });
  let project: unknown;
  try {
    const body = await request.text();
    if (body.length > 200) return Response.json(status("invalid"), { status: 400, headers });
    project = record(JSON.parse(body))["project"];
  } catch {
    return Response.json(status("invalid"), { status: 400, headers });
  }
  if (typeof project !== "string" || !isAvailableProject(project)) return Response.json(status("invalid"), { status: 400, headers });
  return Response.json(await projectBrief(project as ProjectId), { headers });
}

export async function mobileQuotes(request: Request) {
  const headers = { "cache-control": "no-store", "x-robots-tag": "noindex" };
  if (request.method !== "POST")
    return Response.json(status("invalid"), { status: 405, headers: { ...headers, allow: "POST" } });
  let projects: unknown;
  try {
    const body = await request.text();
    if (body.length > 1200) return Response.json(status("invalid"), { status: 400, headers });
    projects = record(JSON.parse(body)).projects;
  } catch {
    return Response.json(status("invalid"), { status: 400, headers });
  }
  if (!Array.isArray(projects) || !projects.length || projects.length > 30 ||
      !projects.every((project): project is string => typeof project === "string" && isAvailableProject(project))) {
    return Response.json(status("invalid"), { status: 400, headers });
  }
  try {
    const { marketPrices } = await import("./market-prices.server");
    const quote = await marketPrices(projects as ProjectId[]);
    const prices = { ...(quote.data ?? {}) } as Record<string, number>;
    if ((projects as ProjectId[]).includes("bnt") && prices.bnt == null) prices.bnt = BNT_REFERENCE_USD;
    return Response.json({ quotes: prices, stale: quote.stale, fetchedAt: quote.fetchedAt }, { headers });
  } catch {
    return Response.json({ ...status("unavailable"), quotes: {} }, { status: 200, headers });
  }
}

export async function mobileMonitor(request: Request) {
  const headers = { "cache-control": "no-store", "x-robots-tag": "noindex" };
  if (request.method !== "POST")
    return Response.json(status("invalid"), { status: 405, headers: { ...headers, allow: "POST" } });
  let input: Record<string, unknown>;
  try {
    const body = await request.text();
    if (body.length > 6000) return Response.json(status("invalid"), { status: 400, headers });
    input = record(JSON.parse(body));
  } catch {
    return Response.json(status("invalid"), { status: 400, headers });
  }
  const { project, id, provider, includeHistory, reconcilePools, beforeHeight, xdsPreview, nockId } = input;
  if (typeof project !== "string" || !isAvailableProject(project) ||
      typeof id !== "string" || !id || id.length > 5200 || id !== id.trim() ||
      (provider !== undefined && typeof provider !== "string") ||
      (includeHistory !== undefined && typeof includeHistory !== "boolean") ||
      (reconcilePools !== undefined && typeof reconcilePools !== "boolean") ||
      (xdsPreview !== undefined && typeof xdsPreview !== "boolean") ||
      (nockId !== undefined && (typeof nockId !== "string" || !validNockAddress(nockId))) ||
      (beforeHeight !== undefined && (typeof beforeHeight !== "number" || !Number.isSafeInteger(beforeHeight) || beforeHeight < 2))) {
    return Response.json(status("invalid"), { status: 400, headers });
  }
  try {
    const reply = await lookup(project as ProjectId, id, provider as PoolProvider | undefined, {
      xdsPreview: xdsPreview === true,
      includeHistory: includeHistory === true,
      reconcilePools: reconcilePools === true,
      beforeHeight: typeof beforeHeight === "number" ? beforeHeight : undefined,
      ...(typeof nockId === "string" ? { nockId } : {}),
    });
    return Response.json(reply, { status: reply.status === "invalid" ? 400 : 200, headers });
  } catch (error) {
    const invalid = error instanceof Error && ["invalid-address", "invalid-pool"].includes(error.message);
    return Response.json(status(invalid ? "invalid" : "unavailable"), { status: invalid ? 400 : 200, headers });
  }
}
