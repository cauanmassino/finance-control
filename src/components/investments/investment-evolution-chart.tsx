"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {formatMoney, type LedgerPoint} from "@/lib/finance/investment-ledger";

type InvestmentEvolutionChartProps = {
  points: LedgerPoint[];
  locale: string;
};

const DAY = 86_400_000;

export function InvestmentEvolutionChart({
  points,
  locale,
}: InvestmentEvolutionChartProps) {
  const intl = locale === "en" ? "en-US" : "pt-BR";
  const money = (value: number) => formatMoney(value, locale);

  const shortDate = (value: number) =>
    new Intl.DateTimeFormat(intl, {
      day: "2-digit",
      month: "short",
      timeZone: "UTC",
    }).format(value);

  const fullDate = (value: number) =>
    new Intl.DateTimeFormat(intl, {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(value);

  const compact = (value: number) =>
    new Intl.NumberFormat(intl, {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);

  if (points.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-400">
        Ainda não há movimentos para desenhar a evolução.
      </div>
    );
  }

  const single = points.length === 1;
  const first = points[0];
  const last = points[points.length - 1];
  const margin = single ? DAY * 3 : Math.max((last.timestamp - first.timestamp) * 0.04, DAY * 0.5);
  const domain: [number, number] = [first.timestamp - margin, last.timestamp + margin];

  return (
    <div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-400">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="h-2 w-5 rounded-full bg-emerald-300" />
          Saldo
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="h-0 w-5 border-t-2 border-dashed border-slate-400" />
          Total aportado
        </span>
      </div>

      <div className={`mt-3 w-full ${single ? "h-[180px]" : "h-[260px] sm:h-[300px]"}`}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart data={points} margin={{top: 12, right: 16, bottom: 4, left: 0}}>
            <defs>
              <linearGradient id="investment-balance-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6ee7b7" stopOpacity={0.32} />
                <stop offset="100%" stopColor="#6ee7b7" stopOpacity={0.03} />
              </linearGradient>
            </defs>

            <CartesianGrid vertical={false} stroke="rgba(148,163,184,0.10)" strokeDasharray="3 7" />

            <XAxis
              dataKey="timestamp"
              type="number"
              scale="time"
              domain={domain}
              ticks={single ? [first.timestamp] : undefined}
              tickFormatter={(value) => shortDate(Number(value))}
              axisLine={false}
              tickLine={false}
              minTickGap={48}
              tickMargin={10}
              tick={{fill: "#94a3b8", fontSize: 10}}
            />

            <YAxis
              width={48}
              domain={[0, (max: number) => (max > 0 ? max * 1.12 : 1)]}
              tickFormatter={(value) => compact(Number(value))}
              tickCount={4}
              axisLine={false}
              tickLine={false}
              tick={{fill: "#64748b", fontSize: 10}}
            />

            <Tooltip
              isAnimationActive={false}
              cursor={{stroke: "rgba(110,231,183,0.25)", strokeDasharray: "4 4"}}
              content={({active, payload}) => {
                const point = payload?.[0]?.payload as LedgerPoint | undefined;

                if (!active || !point) {
                  return null;
                }

                return (
                  <div className="rounded-2xl border border-white/10 bg-slate-950/95 px-4 py-3 text-xs shadow-xl">
                    <p className="text-slate-400">{fullDate(point.timestamp)}</p>
                    <p className="mt-2 text-lg font-semibold tabular-nums text-emerald-200">
                      {money(point.balance)}
                    </p>
                    <p className="mt-1 text-slate-400">
                      Aportado: <span className="tabular-nums text-slate-200">{money(point.contributed)}</span>
                    </p>
                    <p className={`mt-1 ${point.result >= 0 ? "text-emerald-200" : "text-rose-200"}`}>
                      Resultado: {point.result >= 0 ? "+" : ""}
                      {money(point.result)}
                    </p>
                  </div>
                );
              }}
            />

            <Area
              type="stepAfter"
              dataKey="contributed"
              stroke="#94a3b8"
              strokeWidth={2}
              strokeDasharray="5 5"
              fill="none"
              dot={false}
              isAnimationActive={false}
            />

            <Area
              type="monotone"
              dataKey="balance"
              stroke="#6ee7b7"
              strokeWidth={3}
              fill="url(#investment-balance-fill)"
              dot={points.length <= 24 ? {r: 3.5, fill: "#6ee7b7", stroke: "#0f172a", strokeWidth: 1.5} : false}
              activeDot={{r: 6, fill: "#6ee7b7", stroke: "#ecfdf5", strokeWidth: 2}}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <p className="mt-2 text-[11px] leading-5 text-slate-500">
        {single
          ? "Há registros em apenas um dia. A linha se forma conforme você aporta, resgata ou atualiza o saldo."
          : "Os pontos são datas com registro. Entre eles, o gráfico liga os saldos informados; não é uma previsão."}
      </p>
    </div>
  );
}
