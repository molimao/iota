import { formatIotaThroughput } from "@/lib/format";
import { poolCumulativeEarnings } from "@/lib/cumulative-earnings";
import { flyaiWalletStats } from "@/lib/flyai";
import { bntLabels } from "@/components/bnt-copy";
import { getPoolAccount } from "@/lib/pool-monitor.functions";
import {
  isPoolProject,
  isPoolBinding,
  poolName,
  poolProvider,
  poolAccountKey,
  POOL_PROJECTS,
} from "@/lib/pool-projects";
import { poolHashrate } from "@/lib/pool-monitor";
import { poolCopy } from "@/components/pool-copy";
import { additionalMetricCopy } from "@/components/additional-platform-copy";
import { readQuery, hongKongMonth } from "@/lib/read-query";
import { fleetIotaStatus } from "@/lib/fleet-iota-status";
import { officialRun } from "@/lib/iota-run";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "./use-auth";
import { getPublicPlatform, getPrivatePlatform } from "@/lib/platforms.functions";
import { isPlatform, isPrivatePlatform } from "@/lib/platforms";
import { platformCopy } from "@/components/platform-copy";
import { getComputeNetwork, getNosanaNode } from "@/lib/compute.functions";
import { editorialCopy } from "@/components/project-editorial";
import { useMemo } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useIotaDashboard } from "./use-iota-dashboard";
import { getProjectNetwork, getQuantusAccount } from "@/lib/projects.functions";
import { getFlyaiMonth } from "@/lib/flyai.functions";
import { formatIota, formatUsd, iotaUnitsToUsd, hongKongDayStartSeconds } from "@/lib/earnings";
import { LANGUAGE_TAG } from "@/lib/site";
import type { FleetBinding, FleetDevice } from "@/lib/fleet";
import { fleetCopy } from "@/components/fleet-copy";
import { useLocale } from "@/components/site/locale";
import type { ProjectReading } from "@/components/fleet-review-data";

export function useFleetReadings(devices: FleetDevice[], ready: boolean) {
  const { locale } = useLocale(),
    c = fleetCopy(locale);
  const client = useQueryClient();
  const auth = useAuth(),
    privateRead = useServerFn(getPrivatePlatform),
    pc = platformCopy(locale);
  const bindings = useMemo(() => devices.flatMap((d) => d.bindings), [devices]);
  const platformBindings = [
    ...new Map(
      bindings
        .filter((b) => isPlatform(b.project) && !isPoolProject(b.project))
        .map((b) => [`${b.project}:${b.identifier}`, b]),
    ).values(),
  ];
  const platformQueries = useQueries({
    queries: platformBindings.map((b) => ({
      ...readQuery(
        client,
        ["platform-node", auth.userId, b.project, b.identifier],
        () => {
          const project = b.project;
          if (!isPlatform(project)) throw new Error("invalid");
          return isPrivatePlatform(project)
            ? privateRead({ data: { project, id: b.identifier } })
            : getPublicPlatform({ data: { project, id: b.identifier } });
        },
        { private: isPrivatePlatform(b.project) },
      ),
      enabled: ready && isPlatform(b.project) && (!isPrivatePlatform(b.project) || !!auth.userId),
      staleTime: 300000,
      refetchInterval: 300000,
      retry: false,
    })),
  });
  const poolBindings = [
    ...new Map(
      bindings
        .filter(isPoolBinding)
        .map((b) => [`${b.project}:${b.pool ?? ""}:${b.identifier}`, b]),
    ).values(),
  ];
  const poolQueries = useQueries({
    queries: poolBindings.map((b) => ({
      queryKey: poolAccountKey(
        b.project as import("@/lib/pool-projects").PoolProject,
        b.identifier,
        b.pool,
      ),
      queryFn: () => {
        if (!isPoolProject(b.project)) throw new Error("invalid");
        return getPoolAccount({
          data: { project: b.project, address: b.identifier, pool: b.pool },
        });
      },
      enabled: ready,
      staleTime: 60000,
      refetchInterval: 120000,
      retry: 1,
    })),
  });
  const entries = useMemo(
    () =>
      devices.flatMap((d) =>
        d.bindings
          .filter((b) => b.project === "iota")
          .map((b) => ({ hotkey: b.identifier, label: d.name, addedAt: d.createdAt })),
      ),
    [devices],
  );
  const iota = useIotaDashboard(entries, ready && entries.length > 0);
  const xid = useQuery({
    ...readQuery(client, ["projects", "xid", "network"], () =>
      getProjectNetwork({ data: { project: "xid" } }),
    ),
    enabled: ready && bindings.some((b) => b.project === "xid"),
    staleTime: 45000,
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
    retry: 1,
  });
  const flyai = useQuery({
    ...readQuery(client, ["flyai", "month"], () => getFlyaiMonth()),
    enabled: ready && bindings.some((b) => b.project === "flyai"),
    staleTime: 45000,
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
    retry: 1,
  });
  const qtcAddresses = [
    ...new Set(bindings.filter((b) => b.project === "quantus" && !isPoolBinding(b)).map((b) => b.identifier)),
  ];
  const quantus = useQueries({
    queries: qtcAddresses.map((address) => ({
      ...readQuery(
        client,
        ["projects", "quantus", "account", address, hongKongDayStartSeconds()],
        () => getQuantusAccount({ data: { address } }),
      ),
      enabled: ready,
      staleTime: 45000,
      refetchInterval: 60000,
      refetchIntervalInBackground: false,
      retry: 1,
    })),
  });
  const nosanaIds = [
    ...new Set(bindings.filter((b) => b.project === "nosana").map((b) => b.identifier)),
  ];
  const nosana = useQueries({
    queries: nosanaIds.map((address) => ({
      ...readQuery(client, ["nosana", address], () => getNosanaNode({ data: { address } })),
      enabled: ready,
      staleTime: 45000,
      refetchInterval: 60000,
      retry: 1,
    })),
  });
  const gonka = useQuery({
    ...readQuery(client, ["compute", "gonka"], () =>
      getComputeNetwork({ data: { project: "gonka" } }),
    ),
    enabled: ready && bindings.some((b) => b.project === "gonka"),
    staleTime: 45000,
    refetchInterval: 60000,
    retry: 1,
  });
  const ec = editorialCopy(locale);
  const formatter = useMemo(() => new Intl.DateTimeFormat(LANGUAGE_TAG[locale], {
    timeZone: "Asia/Hong_Kong",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }), [locale]);
  const clock = (value: number | null | undefined) =>
    value ? formatter.format(value) + " UTC+8" : "—";
  const fresh = (fetched: number | null | undefined, stale: boolean | undefined) =>
    !!fetched && !stale && iota.now - fetched < 180000;
  const read = (binding: FleetBinding): ProjectReading => {
    const base: ProjectReading = {
      status: "unavailable",
      activity: "—",
      today: null,
      lifetime: null,
      unit: "",
      scope: binding.project === "iota" ? "device" : "wallet",
      source:
        binding.project === "iota"
          ? "Macrocosmos · IOTA"
          : binding.project === "xid"
            ? "Superknet · xCoin"
            : binding.project === "quantus"
              ? "Quantus Explorer"
              : "fly.ai",
      updated: "—",
    };
    if (isPoolBinding(binding)) {
      const q =
        poolQueries[
          poolBindings.findIndex(
            (b) =>
              b.project === binding.project &&
              b.identifier === binding.identifier &&
              (b.pool ??
                poolProvider(binding.project as import("@/lib/pool-projects").PoolProject)) ===
                (binding.pool ??
                  poolProvider(binding.project as import("@/lib/pool-projects").PoolProject)),
          )
        ];
      const r = q?.data,
        d = r?.data;
      const matches = binding.worker
        ? d?.workers.filter((w) => w.name === binding.worker)
        : undefined;
      const ambiguous = binding.project === "prl" && (matches?.length ?? 0) > 1;
      const worker = ambiguous ? undefined : matches?.[0];
      const current =
        !!r?.fetchedAt && iota.now - r.fetchedAt < 300000 && !r.error && !r.stale && !q?.isError;
      // Missing payout data does not invalidate a complete worker list.
      const completeWorkers = d && (!d.partial || (
        (binding.project === "vrsc" || binding.project === "xtm" || binding.project === "neb") &&
        d.workerCount > 0 && d.workerCount === d.workers.length
      ));
      const online = binding.worker
        ? worker?.online
        : d?.workers.some((w) => w.online === true)
          ? true
          : completeWorkers && d.workers.every((w) => w.online === false)
            ? false
            : null;
      return {
        ...base,
        source: poolName(binding.project, binding.pool),
        ...(d && !binding.worker
          ? {
              poolWorkers: {
                rateUnit: d.rateUnit,
                count: d.workerCount,
                workers: d.workers.map((w) => (current ? w : { ...w, online: null })),
              },
            }
          : {}),
        health: current && d ? "fresh" : d ? "stale" : q?.isFetching ? "loading" : "unavailable",
        unit: POOL_PROJECTS[binding.project].token,
        status:
          d?.chainBalanceExact != null && current
            ? "wallet"
            : q?.isPending
              ? "loading"
              : !current
                ? "unavailable"
                : binding.worker && !worker && !ambiguous && completeWorkers
                  ? "notFound"
                  : online === true
                    ? "online"
                    : online === false
                      ? "offline"
                      : "unavailable",
        compute: {
          value: binding.worker ? (worker?.hashrate ?? null) : (d?.hashrate ?? null),
          unit:
            d?.rateUnit ??
            (binding.pool === "peryn"
              ? "MAC/s"
              : binding.project === "tsc"
                ? "PoI/s"
                : binding.project === "zec"
                  ? "S/s"
                  : binding.project === "mds"
                    ? "nonces/s"
                    : "H/s"),
          scope: binding.worker ? "worker" : "account",
          fresh: current,
          fetchedAt: r?.fetchedAt ?? null,
        },
        activity: poolHashrate(
          binding.project,
          binding.worker ? (worker?.hashrate ?? null) : (d?.hashrate ?? null),
          d?.rateUnit,
        ),
        scope: "wallet",
        today: d?.reward == null ? null : String(d.reward),
        rewardAmount: d?.reward ?? null,
        earningsWindow: d?.period ?? "unknown",
        ...(d
          ? {
              todayLabel:
                binding.project === "bnt" ? bntLabels.paid24h[locale] : poolCopy[d.period][locale],
            }
          : {}),
        todayUsable: false,
        todaySameDay: false,
        cumulativeReward: d ? poolCumulativeEarnings(d) : null,
        lifetime: d?.paid == null ? null : String(d.paid),
        totalLabel: poolCopy.paid[locale],
        ...(d?.chainBalanceExact != null
          ? {
              accountSummary: {
                kind: "balance" as const,
                amount: d.chainBalanceExact,
                unit: "TSC",
              },
            }
          : {}),
        ...(d?.balance == null
          ? {}
          : {
              accountSummary: {
                kind: "balance" as const,
                amount: String(d.balance),
                unit: POOL_PROJECTS[binding.project].token,
                ...(binding.project === "bnt" ||
                (binding.project === "prl" && d.pendingEstimate !== undefined)
                  ? {
                      poolBalance: { queued: d.queued ?? null, pending: d.pendingEstimate ?? null },
                    }
                  : {}),
              },
            }),
        updated: clock(r?.fetchedAt),
        note:
          r?.error === "not-found"
            ? poolCopy.notFound[locale]
            : !current
              ? c.unavailable
              : binding.project === "btc"
                ? poolCopy.ckpoolEarnings[locale]
                : d?.partial
                  ? poolCopy.partial[locale]
                  : poolCopy.scope[locale],
      };
    }
    if (isPlatform(binding.project)) {
      const q =
          platformQueries[
            platformBindings.findIndex(
              (b) => b.project === binding.project && b.identifier === binding.identifier,
            )
          ],
        r = q?.data,
        d = r?.data;
      const current = !!r?.fetchedAt && iota.now - r.fetchedAt < 600000 && !r.error && !q?.isError;
      const sourceFresh =
        binding.project === "noid" || binding.project === "acurast"
          ? current && d?.sourceUpdatedAt != null
          : !!d?.sourceUpdatedAt && iota.now - d.sourceUpdatedAt < 900000;
      const daily =
        current &&
        d?.period === "hkDay" &&
        d?.periodStart === hongKongDayStartSeconds(iota.now) * 1000 &&
        d?.reward !== null;
      return {
        ...base,
        source:
          binding.project === "ionet"
            ? "io.net"
            : binding.project === "vast"
              ? "Vast.ai"
              : binding.project === "akash"
                ? "Akash"
                : binding.project === "noid"
                  ? (d?.sourcePool ?? "NOID pool")
                  : binding.project === "acurast"
                    ? "Acurast Mainnet"
                    : "Golem Stats",
        scope: d?.scope === "provider" ? "wallet" : "device",
        ...(d?.acurastQuote ? { acurastQuote: d.acurastQuote } : {}),
        ...(d?.acurastBalances ? { acurastBalances: d.acurastBalances } : {}),
        ...(d?.acurast ? { acurast: d.acurast } : {}),
        ...(d?.acurastRewards ? { acurastRewards: d.acurastRewards } : {}),
        ...(binding.project === "noid" && d?.balance != null
          ? {
              accountSummary: { kind: "balance" as const, amount: String(d.balance), unit: "NOID" },
            }
          : {}),
        status:
          current && sourceFresh && d?.online === true
            ? "online"
            : current && sourceFresh && d?.online === false
              ? "offline"
              : "unavailable",
        activity:
          d?.acurast?.role === "manager"
            ? `${d.acurast.processors.length} ${additionalMetricCopy.processors[locale]}`
            : (d?.activity ?? d?.hardware ?? "—"),
        today: d?.reward === null || d?.reward === undefined ? null : String(d.reward),
        rewardAmount: d?.reward ?? null,
        earningsWindow: d?.period === "hkDay" ? "today" : (d?.period ?? "unknown"),
        ...(d?.period
          ? {
              todayLabel:
                binding.project === "noid" ? additionalMetricCopy.payouts24[locale] : pc[d.period],
            }
          : {}),
        unit: d?.rewardUnit ?? "",
        cumulativeReward: d?.lifetime ?? null,
        lifetime: d?.lifetime === null || d?.lifetime === undefined ? null : String(d.lifetime),
        todayUsable: !!daily,
        todaySameDay:
          d?.period === "hkDay" && d.periodStart === hongKongDayStartSeconds(iota.now) * 1000,
        todayUsdValue: daily && d?.rewardUnit === "USD" ? d.reward : null,
        updated: clock(r?.fetchedAt),
        note:
          (isPrivatePlatform(binding.project) && !auth.userId) || r?.error === "connect-required"
            ? pc.needConnection
            : r?.error === "expired"
              ? pc.expired
              : r?.error === "not-configured"
                ? pc.notConfigured
                : r?.error || q?.isError
                  ? c.unavailable
                  : d?.partial
                    ? pc.partial
                    : d &&
                        (!current ||
                          (d.sourceUpdatedAt !== null && !sourceFresh) ||
                          (d.period === "hkDay" && !daily))
                      ? c.stale
                      : undefined,
      };
    }
    if (binding.project === "iota") {
      const view = iota.views.find((v) => v.entry.hotkey === binding.identifier);
      if (!view) return base;
      const today = view.earnings?.todayUnits ?? null,
        total = view.earnings?.totalEarnedUnits ?? null;
      return {
        ...base,
        status: fleetIotaStatus(view.status, view.statusStale),
        officialRun: officialRun(view),
        rewardAmount: today === null ? null : today / 1e8,
        earningsWindow: "yesterday",
        rolling24hReward:
          view.todayUsable && view.earnings?.rolling24hUnits != null
            ? view.earnings.rolling24hUnits / 1e8
            : null,
        rolling24hUsdValue:
          view.todayUsable && !iota.priceRefreshFailed
            ? iotaUnitsToUsd(view.earnings?.rolling24hUnits ?? null, iota.usdPerIota)
            : null,
        officialTraining: {
          status: view.statusStale ? "refresh_interrupted" : view.status,
          fetchedAt: view.statusFetchedAt,
        },
        activity: formatIotaThroughput(view.miner?.throughput, locale),
        compute: {
          value: view.miner?.throughput ?? null,
          unit: "tokens/s",
          scope: "device",
          fresh: !view.statusStale && view.status !== "refresh_interrupted",
          fetchedAt: view.statusFetchedAt,
        },
        today: today === null ? null : formatIota(today, 8, locale),
        lifetime: total === null ? null : formatIota(total, 8, locale),
        lifetimeUnits: view.lifetimeUsable ? total : null,
        cumulativeReward: view.lifetimeUsable && total !== null ? total / 1e8 : null,
        cumulativeUsdValue:
          view.lifetimeUsable && !iota.priceRefreshFailed
            ? iotaUnitsToUsd(total, iota.usdPerIota)
            : null,
        unit: "IOTA",
        todayLabel: c.yesterday,
        todayUnits: view.todayUsable ? today : null,
        yesterdayUnits: view.todayUsable ? (view.earnings?.yesterdayUnits ?? null) : null,
        iotaUsdPerUnit: !iota.priceRefreshFailed ? iota.usdPerIota : null,
        todayUsable: view.todayUsable,
        todaySameDay: today !== null,
        todayUsdValue:
          view.todayUsable && !iota.priceRefreshFailed
            ? iotaUnitsToUsd(today, iota.usdPerIota)
            : null,
        priceStale: iota.priceStale,
        ...(today !== null && !iota.priceRefreshFailed && iota.usdPerIota
          ? { todayUsd: formatUsd(iotaUnitsToUsd(today, iota.usdPerIota)).replace("$", "") }
          : {}),
        updated: clock(view.earnings?.fetchedAt),
        note: view.statusStale || (view.earnings && (!view.todayUsable || !view.lifetimeUsable))
          ? c.stale : undefined,
      };
    }
    if (binding.project === "xid") {
      const result = xid.data,
        n = result?.data,
        workers =
          n?.workers.filter(
            (w) =>
              w.address === binding.identifier && (!binding.worker || w.name === binding.worker),
          ) ?? [];
      // Wallet hashrate is not evidence that this particular machine is mining.
      const worker = binding.worker && workers.length === 1 ? workers[0] : undefined;
      const speed = worker?.reportedHashrate ?? worker?.hashrate;
      const computeFresh =
        fresh(result?.fetchedAt, result?.stale) &&
        !n?.poolStale &&
        !xid.isError &&
        !!worker?.lastSeen &&
        iota.now - worker.lastSeen < 600000;
      const mining =
        worker &&
        speed != null &&
        speed > 0 &&
        worker.lastSeen &&
        iota.now - worker.lastSeen < 600000 &&
        fresh(result?.fetchedAt, result?.stale) &&
        !n?.poolStale &&
        !xid.isError;
      return {
        ...base,
        status: mining
          ? "mining"
          : !binding.worker &&
              fresh(result?.fetchedAt, result?.stale) &&
              !xid.isError &&
              n?.balances[binding.identifier] != null
            ? "wallet"
            : "unavailable",
        ...(!binding.worker && n?.balances[binding.identifier] != null
          ? {
              accountSummary: {
                kind: "balance" as const,
                amount: String(n.balances[binding.identifier]),
                unit: "XID",
              },
            }
          : {}),
        ...(binding.worker
          ? {
              compute: {
                value: speed == null ? null : speed * 1e6,
                unit: "H/s" as const,
                scope: "worker" as const,
                fresh: computeFresh,
                fetchedAt: result?.fetchedAt ?? null,
              },
            }
          : {}),
        activity:
          worker && speed != null
            ? String(speed) + " MH/s"
            : !binding.worker && n
              ? `${workers.length} Worker`
              : "—",
        unit: "XID",
        lifetime:
          n?.balances[binding.identifier] != null ? String(n.balances[binding.identifier]) : null,
        totalLabel: c.balance,
        updated: clock(result?.fetchedAt),
        note:
          !fresh(result?.fetchedAt, result?.stale) || xid.isError
            ? c.stale
            : binding.worker
              ? undefined
              : c.apiLimited,
      };
    }
    if (binding.project === "quantus") {
      const query = quantus[qtcAddresses.indexOf(binding.identifier)],
        result = query?.data;
      return {
        ...base,
        status:
          fresh(result?.fetchedAt, result?.stale) && result?.data
            ? result.data.found
              ? "wallet"
              : "notFound"
            : "unavailable",
        today: result?.data?.today ?? null,
        rewardAmount: result?.data?.today != null ? Number(result.data.today) : null,
        earningsWindow: "today",
        lifetime: result?.data?.lifetime ?? null,
        unit: "QTC",
        updated: clock(result?.fetchedAt),
        note:
          result?.data && (!fresh(result.fetchedAt, result.stale) || query?.isError)
            ? c.stale
            : c.apiLimited,
      };
    }
    if (binding.project === "nosana") {
      const query = nosana[nosanaIds.indexOf(binding.identifier)],
        r = query?.data,
        d = r?.data;
      const current = fresh(r?.fetchedAt, r?.stale) && !query?.isError;
      return {
        ...base,
        source: "Nosana",
        scope: "device",
        status: current && d ? (d.running > 0 ? "computing" : "waiting") : "unavailable",
        activity: d ? `${d.running} · ${ec.running}` : "—",
        lifetime: d ? String(d.completed) : null,
        totalLabel: ec.completed,
        updated: clock(r?.fetchedAt),
        note: !current ? c.stale : ec.noDaily,
      };
    }
    if (binding.project === "gonka") {
      const r = gonka.data,
        h = r?.data?.participants.find((p) => p.address === binding.identifier),
        current = fresh(r?.fetchedAt, r?.stale) && !gonka.isError;
      return {
        ...base,
        source: "Gonka",
        status: current && r?.data ? (h ? "participating" : "notFound") : "unavailable",
        activity: r?.data ? `${ec.epoch} ${r.data.epoch}` : "—",
        lifetime: h?.weight ?? null,
        totalLabel: ec.weight,
        updated: clock(r?.fetchedAt),
        note: !current ? c.stale : ec.noDaily,
      };
    }
    const result = flyai.data,
      month = result?.data,
      wallet = month?.wallets.find((w) => w.wallet === binding.identifier.toLowerCase());
    const sameMonth = month?.month === hongKongMonth(iota.now);
    const stats = sameMonth && month ? flyaiWalletStats(month, binding.identifier) : undefined;
    return {
      ...base,
      ...(stats ? { flyai: stats } : {}),
      status:
        sameMonth && wallet && fresh(result?.fetchedAt, result?.stale) && !flyai.isError
          ? "wallet"
          : "unavailable",
      activity:
        sameMonth && wallet
          ? `${new Intl.NumberFormat(LANGUAGE_TAG[locale]).format(wallet.points)} · ${c.monthPoints}`
          : "—",
      ...(sameMonth && wallet
        ? {
            accountSummary: {
              kind: "month" as const,
              amount: new Intl.NumberFormat(LANGUAGE_TAG[locale]).format(wallet.points),
              unit: "",
            },
          }
        : {}),
      today: sameMonth && wallet ? String(wallet.points) : null,
      lifetime: sameMonth && wallet ? String((wallet.share * 100).toFixed(2)) + "%" : null,
      todayLabel: c.monthPoints,
      earningsPeriod: "month",
      totalLabel: c.monthShare,
      updated: clock(result?.fetchedAt),
      note:
        month && (!sameMonth || !fresh(result?.fetchedAt, result?.stale) || flyai.isError)
          ? c.stale
          : c.apiLimited,
    };
  };
  const readWithHealth = (binding: FleetBinding): ProjectReading => {
    const value = read(binding);
    const query =
      binding.project === "xid"
        ? xid
        : binding.project === "flyai"
          ? flyai
          : binding.project === "gonka"
            ? gonka
            : binding.project === "nosana"
              ? nosana[nosanaIds.indexOf(binding.identifier)]
              : binding.project === "quantus"
                ? quantus[qtcAddresses.indexOf(binding.identifier)]
                : isPlatform(binding.project)
                  ? platformQueries[
                      platformBindings.findIndex(
                        (b) => b.project === binding.project && b.identifier === binding.identifier,
                      )
                    ]
                  : undefined;
    if (!query) {
      if (binding.project === "iota") {
        const statusStale = value.officialTraining?.status === "refresh_interrupted";
        return {
          ...value,
          health: iota.statusLoading ? "loading" : statusStale ? "stale" : "fresh",
          status:
            iota.statusLoading
              ? "loading"
              : statusStale
                ? "staleData"
                : value.status,
        };
      }
      return value;
    }
    const result = query.data;
    const hardError =
      result?.error && ["expired", "connect-required", "not-configured"].includes(result.error);
    if (hardError) return { ...value, health: "unavailable" };
    const hasData = result?.data != null;
    const old =
      hasData &&
      (result?.stale ||
        result?.error ||
        query.isError ||
        !result?.fetchedAt ||
        iota.now - result.fetchedAt > (isPlatform(binding.project) ? 600000 : 180000));
    const health = old ? "stale" : hasData ? "fresh" : query.isFetching ? "loading" : "unavailable";
    const status =
      health === "loading"
        ? "loading"
        : old
          ? result?.error || query.isError
            ? "refreshFailed"
            : "staleData"
          : value.status === "unavailable" && hasData
            ? "notReported"
            : value.status;
    return { ...value, status, health, note: old ? c.stale : value.note };
  };
  // A card and its totals read the same binding repeatedly within a single render.
  const readings = new Map<FleetBinding, ProjectReading>();
  const reading = (binding: FleetBinding) => {
    const previous = readings.get(binding);
    if (previous) return previous;
    const result = readWithHealth(binding);
    readings.set(binding, result);
    return result;
  };
  const queries = [xid, flyai, gonka, ...quantus, ...nosana, ...platformQueries, ...poolQueries];
  const activeProjects = new Set(bindings.map((b) => b.project));
  const refresh = async () => {
    await Promise.allSettled([
      client.invalidateQueries({ queryKey: ["market-usd"] }),
      ...(activeProjects.has("iota") ? [iota.refresh()] : []),
      ...(activeProjects.has("xid") ? [xid.refetch()] : []),
      ...(activeProjects.has("flyai") ? [flyai.refetch()] : []),
      ...(activeProjects.has("gonka") ? [gonka.refetch()] : []),
      ...quantus.map((q) => q.refetch()),
      ...nosana.map((q) => q.refetch()),
      ...poolQueries.map((q) => q.refetch()),
      ...platformQueries
        .filter((_, i) => !isPrivatePlatform(platformBindings[i]!.project) || !!auth.userId)
        .map((q) => q.refetch()),
    ]);
  };
  return Object.assign(reading, {
    refresh,
    refreshing: iota.manual.running || queries.some((q) => q.isFetching),
  });
}
