import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LANGUAGE_TAG } from "@/lib/site";
import type { boardSeries } from "@/lib/earnings-board";
import { useLocale } from "./site/locale";
import { boardCopy as c } from "./earnings-board-copy";

export function EarningsTrendChart({ series, format, gradient, tone, known }: {
  series: ReturnType<typeof boardSeries>;
  format: (value: number) => string;
  gradient: string;
  tone: string;
  known: number;
}) {
  const { locale } = useLocale();
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        accessibilityLayer
        data={series}
        margin={{ top: 22, right: 15, left: 0, bottom: 8 }}
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tone} stopOpacity={0.34} />
            <stop offset="100%" stopColor={tone} stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#ffffff12" strokeDasharray="3 5" />
        <XAxis
          dataKey="day"
          tickFormatter={(s) => String(s).slice(5)}
          tick={{ fill: "#8c9896", fontSize: 11 }}
          axisLine={false}
          tickLine={false}
          minTickGap={45}
        />
        <YAxis
          tick={{ fill: "#8c9896", fontSize: 11 }}
          width={50}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) =>
            new Intl.NumberFormat(LANGUAGE_TAG[locale], {
              notation: "compact",
              maximumFractionDigits: 1,
            }).format(Number(v))
          }
        />
        <Tooltip
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <div className="board-tooltip">
                <time>{String(label)} · UTC+8</time>
                <strong>{format(Number(payload[0]?.value))}</strong>
                {payload[0]?.payload.partial && <small>{c.partial[locale]}</small>}
              </div>
            ) : null
          }
          cursor={{ stroke: tone, strokeDasharray: "3 4" }}
        />
        <Area
          type="linear"
          dataKey="value"
          stroke={tone}
          strokeWidth={2.5}
          fill={`url(#${gradient})`}
          connectNulls={false}
          dot={{ r: known < 3 ? 4 : 1.8, fill: tone, strokeWidth: 0 }}
          activeDot={{ r: 5, stroke: "#12241c", strokeWidth: 3 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
