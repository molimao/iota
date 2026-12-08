import { BntBalanceDetails } from "./bnt-balance-details";
import { FlyaiWalletStats } from "./flyai-wallet-stats";
import { bntLabels } from "./bnt-copy";
import { lazy, Suspense, useId, useState } from "react";
import { IotaPublicRunLabels as IotaRunLabels } from "./iota-public-run-labels";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { getEarningsHistory } from "@/lib/pro-tools.functions";
import { filterReportProject, earningsTrendValue } from "@/lib/pro-tools";
import type { DailyReport } from "@/lib/daily-report";
import { boardSeries, type earningsBoard } from "@/lib/earnings-board";
import { computeSummary, formatCompute, type ComputeEntry } from "@/lib/compute-summary";
import { FLEET_NAMES, FLEET_PROJECTS, type FleetProject } from "@/lib/fleet";
import { LANGUAGE_TAG } from "@/lib/site";
import { shortId } from "@/lib/ss58";
import { formatUsd } from "@/lib/earnings";
import { useLocale } from "./site/locale";
import { boardCopy as c } from "./earnings-board-copy";
const EarningsTrendChart = lazy(() => import("./earnings-trend-chart").then((m) => ({ default: m.EarningsTrendChart })));
const BntHashrateTrend = lazy(() => import("./bnt-hashrate-trend").then((m) => ({ default: m.BntHashrateTrend })));
const palette = ["#6de3b2", "#79aaff", "#c59bff", "#ffc27a", "#ff8eb0", "#74d9ed"];
const color = (p: FleetProject) => palette[FLEET_PROJECTS.indexOf(p) % palette.length]!;
type Board = ReturnType<typeof earningsBoard>;
export function EarningsBoardCharts({
  board,
  entries,
  previewHistory,
  preview = false,
  xdsCard,
}: {
  board: Board;
  entries: Array<
    ComputeEntry & { officialRun?: import("@/lib/iota-run").OfficialRun | null | undefined }
  >;
  previewHistory?: DailyReport[] | undefined;
  preview?: boolean | undefined;
  xdsCard?: React.ReactNode;
}) {
  const { locale } = useLocale();
  const auth = useAuth(),
    read = useServerFn(getEarningsHistory);
  const query = useQuery({
    queryKey: ["earnings-history", auth.userId],
    queryFn: () => read(),
    enabled: !!auth.userId && !preview,
    staleTime: 60000,
    refetchInterval: 300000,
    retry: 1,
  });
  const history = previewHistory ?? query.data ?? [];
  const [days, setDays] = useState(30);
  const [showBntHistory, setShowBntHistory] = useState(false);
  const empty = query.isError
    ? c.loadFailed[locale]
    : query.isFetching
      ? c.loading[locale]
      : !auth.userId && !preview
        ? c.signinHistory[locale]
        : c.noProjectHistory[locale];
  const compute = computeSummary(entries);
  const range = (
    <div className="board-range" aria-label={c.range[locale]}>
      {[7, 30, 90].map((d) => (
        <button key={d} aria-pressed={days === d} onClick={() => setDays(d)}>
          {d}
          {c.days[locale]}
        </button>
      ))}
    </div>
  );
  return (
    <>
      <section className="board-chart-panel board-total-history" aria-label={c.totalTrend[locale]}>
        <TrendPanel
          history={history}
          days={days}
          title={c.totalTrend[locale]}
          unit="USD"
          tone="#6de3b2"
          empty={
            query.isError ? empty : query.isFetching ? c.loading[locale] : c.noComparable[locale]
          }
          controls={range}
        />
        <p className="board-chart-caption">{c.aggregateNote[locale]}</p>
        {query.isError && (
          <button className="fleet-outline" onClick={() => void query.refetch()}>
            {c.retry[locale]}
          </button>
        )}
      </section>
      <section className="board-all-projects" aria-label={c.projectCards[locale]}>
        <header className="board-projects-heading">
          <h2>{c.projectCards[locale]}</h2>
          <span>
            {board.projects.length + (xdsCard ? 1 : 0)} {c.projects[locale]}
          </span>
        </header>
        <div className="board-project-grid">
          {board.projects.map((row) => {
            const filtered = filterReportProject(history, row.project);
            const recentMetrics = [...row.metrics.values()].filter(
              (m) => m.window === "rolling24h" || m.window === "cumulative",
            );
            const workers = [
              ...new Set(
                entries
                  .filter((entry) => entry.binding.project === row.project && entry.binding.worker)
                  .map((entry) => entry.binding.worker!),
              ),
            ];
            const unit =
              filtered.flatMap((r) => r.projects).find((p) => p.currency)?.currency ??
              [...row.metrics.values()][0]?.unit ??
              [...row.accounts.values()][0]?.unit ??
              "";
            const nf = new Intl.NumberFormat(LANGUAGE_TAG[locale], { maximumFractionDigits: 8 });
            return (
              <article
                className="board-chart-panel board-project-panel"
                key={row.project}
                data-project={row.project}
                style={{ borderTopColor: color(row.project) }}
              >
                <header className="board-project-heading">
                  <div>
                    <a href={`/${locale}/projects/${row.project}`}>
                      <i style={{ background: color(row.project) }} />
                      {FLEET_NAMES[row.project]}
                      <ArrowUpRight size={16} />
                    </a>
                    {workers.length > 0 && (
                      <small className="board-project-worker">
                        {workers.length === 1
                          ? `Worker ${workers[0]}`
                          : `${workers.length} ${c.workers[locale]}`}
                      </small>
                    )}
                    <span>
                      {row.devices.size}
                      {c.countSuffix[locale]} {c.devices[locale]}
                    </span>
                  </div>
                </header>
                {row.project === "iota" && (
                  <IotaRunLabels
                    layout="row"
                    runs={entries
                      .filter((e) => e.binding.project === "iota")
                      .map((e) => e.officialRun)}
                  />
                )}
                <div className="board-project-metrics">
                  {compute.filter((g) => g.project === row.project).length
                    ? compute
                        .filter((g) => g.project === row.project)
                        .map((g) => {
                          const amount = formatCompute(g.total, g.unit, LANGUAGE_TAG[locale]);
                          return (
                            <div key={g.unit}>
                              <span>{c.compute[locale]}</span>
                              <strong>
                                {g.known ? amount.value : "—"} <small>{amount.unit}</small>
                              </strong>
                              <small>
                                {g.known}/{g.count} {c.computeCoverage[locale]}
                              </small>
                            </div>
                          );
                        })
                    : null}
                  {recentMetrics.map((m) => (
                    <div key={m.window + m.unit}>
                      <span>
                        {row.project === "bnt" && m.window === "rolling24h"
                          ? bntLabels.paid24h[locale]
                          : c.windows[m.window][locale]}
                      </span>
                      <strong>
                        {nf.format(m.amount)} <small>{m.unit}</small>
                      </strong>
                      {row.project === "prl" &&
                        m.window === "rolling24h" &&
                        m.count < row.total && (
                          <small>
                            {c.rollingPoolCoverage[locale]
                              .replace("{known}", String(m.count))
                              .replace("{total}", String(row.total))}
                          </small>
                        )}
                      {m.window === "cumulative" && m.count < row.total && (
                        <small>
                          {m.count}/{row.total} {c.computeCoverage[locale]}
                        </small>
                      )}
                      <small>
                        {m.usd === null ? c.usd[locale] + " · —" : formatUsd(m.usd)}
                        {m.stale ? ` · ${c.older[locale]}` : ""}
                      </small>
                    </div>
                  ))}
                  {!recentMetrics.some((m) => m.window === "cumulative") && (
                    <div>
                      <span>{c.windows.cumulative[locale]}</span>
                      <strong>—</strong>
                      <small>{c.missing[locale]}</small>
                    </div>
                  )}
                  {row.accounts.size > 0 && (
                    <details className="board-project-accounts">
                      <summary>
                        {c.accountValue[locale]}
                        {row.accounts.size > 1
                          ? ` · ${c.accountsSummary[locale].replace("{count}", String(row.accounts.size))}`
                          : ""}
                      </summary>
                      {[...row.accounts.values()].map((a) => (
                        <div key={`${a.source}:${a.identifier}`}>
                          <>
                            {a.flyai ? (
                              <FlyaiWalletStats data={a.flyai} stale={a.stale} compact />
                            ) : (
                              <strong>
                                {a.kind === "month" ? a.amount : nf.format(Number(a.amount))}{" "}
                                <small>{a.unit}</small>
                              </strong>
                            )}
                          </>
                          {a.usd !== undefined && <small>{formatUsd(a.usd)} USD</small>}
                          {a.poolBalance && (
                            <BntBalanceDetails balance={a.poolBalance} unit={a.unit} />
                          )}
                          <small>
                            {a.source} · {shortId(a.identifier)} ·{" "}
                            {a.poolBalance ? bntLabels.confirmed[locale] : c[a.kind][locale]}
                          </small>
                        </div>
                      ))}
                    </details>
                  )}
                </div>
                {filtered.some((r) => earningsTrendValue(r, true) !== null) && (
                  <details className="board-project-trend">
                    <summary>{c.trend[locale]}</summary>
                    <TrendPanel
                      history={filtered}
                      days={days}
                      title={c.trend[locale]}
                      unit={unit}
                      tone={color(row.project)}
                      native
                      empty={empty}
                    />
                  </details>
                )}
                {(row.project === "bnt" || row.accounts.size > 0) && (
                  <details className="board-project-sources board-project-footer"
                    onToggle={row.project === "bnt" ? (event) => setShowBntHistory(event.currentTarget.open) : undefined}>
                    <summary>{c.showSources[locale]}</summary>
                    {row.project === "bnt" && (
                      <div className="board-hashrate-history">
                        <p>{bntLabels.paidBasis[locale]}</p>
                        {[
                          ...new Set(
                            entries
                              .filter((e) => e.binding.project === "bnt")
                              .map((e) => e.binding.identifier),
                          ),
                        ].map((address) => (
                          <section key={address}>
                            <code title={address}>{shortId(address)}</code>
                            {showBntHistory && (
                              <Suspense fallback={null}><BntHashrateTrend address={address} preview={preview} /></Suspense>
                            )}
                          </section>
                        ))}
                      </div>
                    )}
                    {[...row.accounts.values()].map((account) => (
                      <p key={`${account.source ?? ""}:${account.identifier}:${account.kind}`}>
                        {account.source || "—"} · {shortId(account.identifier)}
                      </p>
                    ))}
                  </details>
                )}
              </article>
            );
          })}
          {xdsCard}
        </div>
      </section>
    </>
  );
}
function TrendPanel({
  history,
  days,
  title,
  unit,
  tone,
  native = false,
  empty,
  controls,
}: {
  history: DailyReport[];
  days: number;
  title: string;
  unit: string;
  tone: string;
  native?: boolean;
  empty: string;
  controls?: React.ReactNode;
}) {
  const { locale } = useLocale();
  const series = boardSeries(
    history.map((r) => ({ day: r.day, value: earningsTrendValue(r, native), partial: r.partial })),
    days,
  );
  const known = series.filter((r) => r.value !== null),
    sum = known.reduce((n, r) => n + r.value!, 0);
  const number = new Intl.NumberFormat(LANGUAGE_TAG[locale], {
    maximumFractionDigits: native ? 5 : 2,
  });
  const fmt = (v: number) => (native ? `${number.format(v)} ${unit}` : formatUsd(v));
  const gradient = useId().replaceAll(":", "");
  return (
    <div className="board-trend-content">
      <header>
        <div>
          <span className="board-eyebrow">{title}</span>
          <h3>{known.length ? fmt(sum) : "—"}</h3>
          <p>
            {c.periodTotal[locale]} · {known.length}/{days} {c.recorded[locale]}
          </p>
        </div>
        {controls}
      </header>
      {known.length ? (
        <div
          className="board-area-chart"
          role="img"
          aria-label={`${title} · ${days}${c.days[locale]} · ${fmt(sum)}`}
        >
          <Suspense fallback={null}>
            <EarningsTrendChart series={series} format={fmt} gradient={gradient} tone={tone} known={known.length} />
          </Suspense>
        </div>
      ) : (
        <div className="board-project-empty">
          <span>{empty}</span>
        </div>
      )}
      {known.length > 1 && !native && controls === undefined && (
        <details className="board-chart-caption board-history-note">
          <summary>{c.scope[locale]}</summary>
          {c.historyNote[locale]}
          {known.length === 1 ? ` ${c.onePoint[locale]}` : ""}
        </details>
      )}
    </div>
  );
}
