import { YieldRanking } from "./yield-ranking";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CALCULATOR_PROJECTS,
  hardwareLabel,
  estimateHardware,
  hardwareReferenceUsable,
  type HardwareModel,
  type CalculatorProject,
} from "@/lib/hardware-yield";
import {
  HARDWARE_CATALOG as snapshots,
  calculatorModels,
  calculatorModelForProject,
} from "@/lib/hardware-catalog";
import { calculatorDescription } from "@/lib/calculator-discovery";
import { getHardwareYield } from "@/lib/hardware-yield.functions";
import { PROJECTS } from "@/lib/projects";
import { LANGUAGE_TAG } from "@/lib/site";
import { useLocale } from "./site/locale";
import { calculatorCopy as c } from "./hardware-calculator-copy";
import "./hardware-calculator.css";
export function HardwareCalculator({
  project,
  initialModel = "4090",
  initialProject,
  initialHours = 24,
  initialCost = 0.1,
}: {
  project?: CalculatorProject | undefined;
  initialModel?: HardwareModel;
  initialProject?: CalculatorProject | undefined;
  initialHours?: number;
  initialCost?: number;
}) {
  const { locale } = useLocale();
  const [activeProject, setActiveProject] = useState<CalculatorProject | undefined>(
    project ?? initialProject,
  );
  const availableModels = calculatorModels(activeProject);
  const [model, setModel] = useState<HardwareModel>(
      calculatorModelForProject(initialModel, activeProject),
    ),
    [hours, setHours] = useState(initialHours),
    [electricity, setElectricity] = useState(initialCost),
    [choice, setChoice] = useState<CalculatorProject | undefined>(project ?? initialProject);
  function selectProject(next?: CalculatorProject) {
    setActiveProject(next);
    setChoice(next);
    setModel((current) => calculatorModelForProject(current, next));
  }
  const query = useQuery({
    queryKey: ["hardware-yield", model],
    queryFn: () => getHardwareYield({ data: { model } }),
    initialData: () => ({ data: snapshots.find((s) => s.model === model)!, snapshot: true }),
    initialDataUpdatedAt: 0,
    staleTime: 1800000,
    retry: 1,
    refetchInterval: 5 * 60 * 1000,
    refetchOnWindowFocus: true,
  });
  const data = query.data.data;
  const ranked = data.rows
    .map((row) => ({
      row,
      usable:
        row.usdPerDay !== null &&
        row.project !== "bnt" &&
        !query.isError &&
        hardwareReferenceUsable(row),
      nativeUsable: !query.isError && hardwareReferenceUsable(row),
      ...estimateHardware(row, hours, electricity),
    }))
    .sort(
      (a, b) =>
        Number(b.usable) - Number(a.usable) ||
        (a.usable && b.usable ? (b.gross ?? 0) - (a.gross ?? 0) : 0),
    );
  const comparableNet = ranked.every(
    (r) => r.usable && r.row.basis !== "observed" && r.net !== null,
  );
  if (comparableNet) ranked.sort((a, b) => b.net! - a.net!);
  const hasElectricity = ranked.some((r) => r.cost !== null);
  const deviceGroups = [
    { label: "NVIDIA RTX", models: availableModels.filter((m) => !m.startsWith("m")) },
    ...["m1", "m2", "m3", "m4"].map((generation) => ({
      label: "Apple " + generation.toUpperCase(),
      models: availableModels.filter((m) => m.startsWith(generation + "-")),
    })),
  ].filter((group) => group.models.length > 0);
  const selected = ranked.find((r) => r.row.project === choice) ?? ranked[0]!;
  const money = (n: number | null) =>
    n === null
      ? "—"
      : new Intl.NumberFormat(LANGUAGE_TAG[locale], {
          style: "currency",
          currency: "USD",
          currencyDisplay: "narrowSymbol",
          maximumFractionDigits: 2,
        }).format(n);
  const t = (k: keyof typeof c) => c[k][locale];
  const utcTime = (at?: number) =>
    at === undefined ? "—" : new Date(at).toISOString().slice(0, 16).replace("T", " ") + " UTC";
  return (
    <main className="hardware-calculator">
      <header className="calc-intro">
        <span>IOTA Watch · {t("entry")}</span>
        <h1>{project ? `${PROJECTS[project].name} · ${t("entry")}` : t("title")}</h1>
        <p>{project ? calculatorDescription(locale, project) : t("intro")}</p>
      </header>
      <nav className="calc-projects" aria-label={t("chooseProject")}>
        <a
          href={`/${locale}/calculator`}
          aria-current={!activeProject ? "page" : undefined}
          onClick={(event) => {
            if (!project && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
              event.preventDefault();
              selectProject();
            }
          }}
        >
          {t("allProjects")}
        </a>
        {CALCULATOR_PROJECTS.map((id) => (
          <a
            key={id}
            href={`/${locale}/calculator/${id}`}
            aria-current={activeProject === id ? "page" : undefined}
            onClick={(event) => {
              if (!project && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
                event.preventDefault();
                selectProject(id);
              }
            }}
          >
            {PROJECTS[id].name}
          </a>
        ))}
      </nav>
      {(!activeProject || activeProject === "iota") && <YieldRanking />}
      <section className="calc-workspace" aria-label={t("entry")}>
        <div className="calc-inputs">
          <label>
            {t("hardware")}
            <select value={model} onChange={(e) => setModel(e.target.value as HardwareModel)}>
              {deviceGroups.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.models.map((g) => (
                    <option key={g} value={g}>
                      {hardwareLabel(g)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>{t("hours")}</legend>
            <div>
              {[8, 12, 24].map((h) => (
                <button key={h} aria-pressed={hours === h} onClick={() => setHours(h)}>
                  {h} {t("hourly")}
                </button>
              ))}
            </div>
          </fieldset>
          {hasElectricity && (
            <details className="calc-power">
              <summary>
                {t("cost")} · ${electricity.toFixed(2)}/kWh
              </summary>
              <label>
                USD / kWh
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.01"
                  value={electricity}
                  onChange={(e) =>
                    setElectricity(Math.min(10, Math.max(0, Number(e.target.value))))
                  }
                />
              </label>
            </details>
          )}
        </div>
        <div className="calc-result" data-testid="hardware-result">
          <div className="calc-result-project">
            <b>{PROJECTS[selected.row.project].name}</b>
            {comparableNet && selected === ranked[0] && <small>{t("best")}</small>}
          </div>
          {selected.row.project === "bnt" && <small>{t("bntMarketUnknown")}</small>}
          <span>
            {selected.row.basis === "observed"
              ? t("historicalDaily")
              : selected.net === null
                ? t("dailyGross")
                : t("net")}
          </span>
          <strong>
            {selected.row.project === "bnt"
              ? selected.nativeUsable
                ? selected.coins.toFixed(4)
                : "—"
              : selected.usable
                ? money(selected.net ?? selected.gross)
                : "—"}{" "}
            <small>{selected.row.project === "bnt" ? "BNT" : "USD"}</small>
          </strong>
          <p>
            {t("monthly")} ·{" "}
            {selected.row.project === "bnt"
              ? selected.nativeUsable
                ? (selected.coins * 30).toFixed(4) + " BNT"
                : "—"
              : selected.usable
                ? money(selected.monthlyNet ?? selected.monthlyGross)
                : "—"}
          </p>
          {!selected.usable && selected.row.project !== "bnt" && (
            <p className="calc-evidence-note">
              {t("unavailable")} · {t("old")} ·{" "}
              {utcTime(selected.row.valuationAt ?? selected.row.fetchedAt)}
              {" · "}
              {t("snapshotGross")}: {money(selected.gross)}
            </p>
          )}
          {selected.row.project === "bnt" && (
            <p className="calc-evidence-note">
              {t("bntUnknownUsd")} · {selected.nativeUsable ? t("live") : t("old")} ·{" "}
              {utcTime(selected.row.fetchedAt)}
              {!selected.nativeUsable && (
                <>
                  {" "}
                  · {t("snapshotNative")}: {selected.coins.toFixed(4)} BNT
                </>
              )}
            </p>
          )}
          {selected.row.basis === "observed" && (
            <>
              <p className="calc-evidence-note">
                {t("sampleNote")} {t("actualUnknown")}
              </p>
              {selected.row.sample && (
                <p className="calc-evidence-note">
                  {t("sample")} · {selected.row.sample.start} – {selected.row.sample.end} UTC
                </p>
              )}
              {selected.usable && (
                <p className="calc-evidence-note">
                  {t("valuation")} · {utcTime(selected.row.valuationAt)}
                  {selected.row.valuationSource ? " · " + selected.row.valuationSource : ""}
                </p>
              )}
            </>
          )}
          {selected.row.basis !== "observed" && selected.usable && (
            <p className="calc-evidence-note">
              {t("observed")} · {utcTime(selected.row.fetchedAt)}
            </p>
          )}
          {selected.net === null && (
            <p className="calc-evidence-note">
              {t("unknownNet")}{" "}
              {selected.row.basis === "observed" ? t("noElectricity") : t("noPower")}
            </p>
          )}
          {selected.cost !== null && (
            <div className="calc-breakdown">
              <div>
                <span>{t("gross")}</span>
                <b>{selected.usable ? money(selected.gross) : "—"}</b>
              </div>
              <div>
                <span>{t("cost")}</span>
                <b>{selected.cost === null ? t("excluded") : `−${money(selected.cost)}`}</b>
              </div>
            </div>
          )}
          <a href={`/${locale}/projects/${selected.row.project}`}>{t("monitor")} ↗</a>
        </div>
      </section>
      {ranked.length > 1 && (
        <section className="calc-comparison">
          <h2>{t("compare")}</h2>
          <p>{t("exclusive")}</p>
          <div className="calc-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t("project")}</th>
                  <th>{t("gross")}</th>
                  {hasElectricity && (
                    <>
                      <th>{t("cost")}</th>
                      <th>{t("netColumn")}</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {ranked.map((result) => (
                  <tr
                    key={result.row.project}
                    data-selected={selected.row.project === result.row.project}
                  >
                    <th>
                      <button
                        onClick={() => {
                          if (project)
                            window.location.href = `/${locale}/calculator/${result.row.project}?gpu=${model}&hours=${hours}&cost=${electricity}`;
                          else selectProject(result.row.project);
                        }}
                        aria-pressed={selected.row.project === result.row.project}
                      >
                        {PROJECTS[result.row.project].name}
                      </button>
                      {result.row.basis === "observed" && (
                        <small className="calc-row-basis">{t("historicalDaily")}</small>
                      )}
                    </th>
                    <td>
                      {result.usable ? money(result.gross) : "—"}
                      {result.row.project === "bnt" ? (
                        <small className="calc-row-basis">
                          {result.nativeUsable ? t("live") : t("snapshotNative")}:{" "}
                          {result.coins.toFixed(4)} BNT · {t("bntMarketUnknown")} ·{" "}
                          {utcTime(result.row.fetchedAt)}
                        </small>
                      ) : (
                        !result.usable && (
                          <small className="calc-row-basis">
                            {t("snapshotGross")}: {money(result.gross)} ·{" "}
                            {utcTime(result.row.valuationAt ?? result.row.fetchedAt)}
                          </small>
                        )
                      )}
                    </td>
                    {hasElectricity && (
                      <>
                        <td>{result.cost === null ? t("excluded") : money(result.cost)}</td>
                        <td>{!result.usable || result.net === null ? "—" : money(result.net)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <a
        className="calc-share"
        href={
          project
            ? `/${locale}/calculator/${project}?gpu=${model}&hours=${hours}&cost=${electricity}`
            : `/${locale}/calculator?project=${selected.row.project}&gpu=${model}&hours=${hours}&cost=${electricity}`
        }
      >
        {t("share")} ↗
      </a>
      <details className="calc-assumptions">
        <summary>{t("basis")}</summary>
        <p>
          {selected.row.basis === "observed"
            ? t("iotaBasis")
            : selected.row.project === "bnt"
              ? t("bntAssumption")
              : selected.row.project === "xmr"
                ? t("xmrBasis")
                : t("assumption")}
        </p>
        {selected.row.project === "bnt" && <p>{t("bntBasis")}</p>}
        {selected.row.network && (
          <p>
            {t("network")} ·{" "}
            {selected.row.network.hashrate.toLocaleString(LANGUAGE_TAG[locale], {
              maximumFractionDigits: 2,
            })}{" "}
            H/s · #{selected.row.network.height} · {selected.row.network.blockReward.toFixed(8)}{" "}
            {selected.row.unit}/block · {selected.row.network.blocksPerDay} blocks/day
            {selected.row.project === "bnt" ? (
              <> · {t("bntMarketUnknown")}</>
            ) : (
              <>
                {" "}
                · {money(selected.row.network.referenceUsd)}/{selected.row.unit}
              </>
            )}
          </p>
        )}
        {selected.row.benchmark && (
          <p>
            {t("publicBenchmark")} · {selected.row.benchmark.cores} CPU cores /{" "}
            {selected.row.benchmark.threads} threads · XMRig {selected.row.benchmark.version} ·{" "}
            {new Date(selected.row.benchmark.measuredAt).toISOString().slice(0, 10)} ·{" "}
            {selected.row.benchmark.durationSeconds.toFixed(1)} s ·{" "}
            {selected.row.benchmark.submissions} {t("benchmarkRecords")}
          </p>
        )}
        {selected.row.sample && (
          <p>
            {t("sample")} · {selected.row.sample.devices} · {selected.row.sample.start} —{" "}
            {selected.row.sample.end} UTC · {selected.row.sample.days} {t("days")} · {t("zeroDays")}{" "}
            {selected.row.sample.zeroDays} · {t("dailyRange")} {selected.row.sample.min.toFixed(4)}–
            {selected.row.sample.max.toFixed(4)} IOTA
          </p>
        )}
        <p>
          {hardwareLabel(data.model)} · {selected.row.algorithm}
          {selected.row.hashrate !== null &&
            ` · ${selected.row.hashrate.toLocaleString(LANGUAGE_TAG[locale])} H/s`}
          {selected.row.watts !== null && ` · ${selected.row.watts} W`}·{" "}
          {selected.coins.toFixed(selected.row.unit === "XMR" ? 8 : 4)} {selected.row.unit}
        </p>
        <p>
          {selected.row.basis === "observed"
            ? t("sample")
            : (selected.row.project === "bnt" ? selected.nativeUsable : selected.usable)
              ? t("live")
              : t("old")}{" "}
          · {t("observed")}: {utcTime(selected.row.fetchedAt ?? data.fetchedAt)}
          {selected.row.valuationAt !== undefined && (
            <>
              {" "}
              · {t("valuation")}: {utcTime(selected.row.valuationAt)}
              {selected.row.quoteAt !== undefined && (
                <>
                  {" "}
                  · {t("quoteTime")}: {utcTime(selected.row.quoteAt)}
                </>
              )}
            </>
          )}
        </p>
        <a href={selected.row.source ?? data.source} target="_blank" rel="noreferrer">
          {t("reference")} ↗
        </a>
        {selected.row.project === "xmr" && (
          <>
            {" "}
            ·{" "}
            <a href="https://api.xmrig.com/1/network/XMR" target="_blank" rel="noreferrer">
              XMR · {t("network")} ↗
            </a>
          </>
        )}
        {selected.row.project === "bnt" && (
          <>
            {" "}
            ·{" "}
            <a
              href="https://bntpool.com/blog/estimate-blocknet-mining-rewards/"
              target="_blank"
              rel="noreferrer"
            >
              BNT · {t("basis")} ↗
            </a>
          </>
        )}
      </details>
    </main>
  );
}
