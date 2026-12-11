import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {InvestmentManagement} from "@/components/investments/investment-management";
import {runInvestmentSchedules} from "@/lib/finance/run-investment-schedules";
import {
  getStatusMeta,
  statusOrder,
  type InvestmentStatus,
} from "@/lib/finance/investment-status";
import {
  buildLedger,
  formatMoney,
  getKindLabel,
  type InvestmentEventRow,
} from "@/lib/finance/investment-ledger";

export const metadata: Metadata = {
  title: "Investimentos",
  description: "Acompanhe sua carteira e a evolução de cada investimento.",
};

type InvestmentsPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

type InvestmentRow = {
  id: string;
  name: string;
  kind: string;
  institution: string | null;
  status: InvestmentStatus;
};

export default async function InvestmentsPage({params}: InvestmentsPageProps) {
  const {locale} = await params;

  const supabase = await createClient();

  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/login`);
  }

  await runInvestmentSchedules(supabase);

  const [
    {data: investments, error: investmentsError},
    {data: events, error: eventsError},
    {data: schedules, error: schedulesError},
  ] = await Promise.all([
    supabase
      .from("investments")
      .select("id, name, kind, institution, status")
      .eq("user_id", user.id)
      .order("created_at", {ascending: true}),

    supabase
      .from("investment_events")
      .select(
        "id, investment_id, type, amount, occurred_on, created_at, linked_transaction_id",
      )
      .eq("user_id", user.id),

    supabase
      .from("investment_schedules")
      .select("id, investment_id")
      .eq("user_id", user.id),
  ]);

  const failure = investmentsError ?? eventsError ?? schedulesError;

  if (failure) {
    console.error("Erro detalhado ao carregar investimentos:", {
      code: failure.code,
      message: failure.message,
      details: failure.details,
      hint: failure.hint,
    });

    throw new Error("Não foi possível carregar os investimentos.");
  }

  const typedInvestments = (investments ?? []) as InvestmentRow[];
  const typedEvents = (events ?? []) as InvestmentEventRow[];

  const eventsByInvestment = new Map<string, InvestmentEventRow[]>();

  typedEvents.forEach((event) => {
    const list = eventsByInvestment.get(event.investment_id) ?? [];
    list.push(event);
    eventsByInvestment.set(event.investment_id, list);
  });

  const scheduleCounts = new Map<string, number>();

  (schedules ?? []).forEach((schedule) => {
    const investmentId = String(schedule.investment_id);
    scheduleCounts.set(investmentId, (scheduleCounts.get(investmentId) ?? 0) + 1);
  });

  const summaries = typedInvestments
    .map((investment) => {
      const investmentEvents = eventsByInvestment.get(investment.id) ?? [];

      return {
        investment,
        ledger: buildLedger(investmentEvents),
        eventCount: investmentEvents.length,
        linkedCount: investmentEvents.filter((event) => event.linked_transaction_id)
          .length,
        scheduleCount: scheduleCounts.get(investment.id) ?? 0,
      };
    })
    .sort((a, b) => {
      const byStatus =
        statusOrder(a.investment.status) - statusOrder(b.investment.status);

      return byStatus || b.ledger.balance - a.ledger.balance;
    });

  const pausedCount = summaries.filter(
    (item) => item.investment.status === "paused",
  ).length;
  const totalBalance = summaries.reduce((sum, item) => sum + item.ledger.balance, 0);
  const totalResult = summaries.reduce((sum, item) => sum + item.ledger.result, 0);
  const totalContributed = summaries.reduce((sum, item) => sum + item.ledger.contributed, 0);

  return (
    <main className="space-y-6 lg:space-y-8">
      <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-slate-900/90 via-slate-900/74 to-emerald-950/30 px-5 py-6 sm:px-7 sm:py-8 lg:px-9">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl">
            <p className="app-kicker">Sua carteira</p>

            <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.055em] text-white sm:text-4xl">
              Investimentos
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
              Acompanhe cada investimento ao longo do tempo: aportes, resgates e
              o que ele rendeu. A carteira é separada do saldo das contas.
            </p>

            {pausedCount > 0 ? (
              <p className="mt-3 inline-block rounded-full bg-amber-300/10 px-3 py-1 text-xs font-semibold text-amber-200">
                {pausedCount} {pausedCount === 1 ? "pausado" : "pausados"} · aportes
                automáticos suspensos
              </p>
            ) : null}
          </div>

          <Link
            href={`/${locale}/investments/new`}
            className="inline-flex h-12 items-center justify-center rounded-2xl bg-emerald-400 px-5 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
          >
            <span className="mr-2 text-lg leading-none">+</span>
            Novo investimento
          </Link>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
              Patrimônio investido
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-white">
              {formatMoney(totalBalance, locale)}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
              Total aportado
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-100">
              {formatMoney(totalContributed, locale)}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
              Resultado
            </p>
            <p
              className={`mt-2 text-2xl font-semibold tabular-nums ${
                totalResult >= 0 ? "text-emerald-200" : "text-rose-300"
              }`}
            >
              {totalResult >= 0 ? "+" : ""}
              {formatMoney(totalResult, locale)}
            </p>
          </div>
        </div>
      </section>

      {summaries.length === 0 ? (
        <section className="app-surface rounded-[1.7rem] p-8 text-center sm:p-12">
          <h2 className="text-xl font-semibold text-white">
            Nenhum investimento ainda
          </h2>

          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-400">
            Crie o primeiro com o saldo de hoje. Depois, registre aportes,
            resgates e atualizações para ver a evolução.
          </p>

          <Link
            href={`/${locale}/investments/new`}
            className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-emerald-400 px-4 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
          >
            Criar primeiro investimento
          </Link>
        </section>
      ) : (
        <section className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {summaries.map(
            ({investment, ledger, eventCount, linkedCount, scheduleCount}) => {
              const status = getStatusMeta(investment.status);

              return (
                <article
                  key={investment.id}
                  className={`app-surface app-surface-hover rounded-[1.7rem] p-5 sm:p-6 ${
                    investment.status === "closed" ? "opacity-80" : ""
                  }`}
                >
                  <Link
                    href={`/${locale}/investments/${investment.id}`}
                    className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold text-slate-100">
                          {investment.name}
                        </h2>

                        <p className="mt-1 truncate text-xs text-slate-400">
                          {getKindLabel(investment.kind)}
                          {investment.institution ? ` · ${investment.institution}` : ""}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${status.className}`}
                      >
                        {status.label}
                      </span>
                    </div>

                    <p className="mt-6 text-xs font-semibold uppercase tracking-[0.13em] text-slate-500">
                      Saldo atual
                    </p>

                    <p className="mt-2 text-3xl font-semibold tabular-nums tracking-[-0.05em] text-slate-100">
                      {formatMoney(ledger.balance, locale)}
                    </p>

                    <div className="mt-5 flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Aportado {formatMoney(ledger.contributed, locale)}
                      </span>

                      <span
                        className={`font-semibold tabular-nums ${
                          ledger.result >= 0 ? "text-emerald-200" : "text-rose-300"
                        }`}
                      >
                        {ledger.result >= 0 ? "+" : ""}
                        {formatMoney(ledger.result, locale)}
                        {ledger.resultPercent !== null
                          ? ` (${ledger.resultPercent.toFixed(1)}%)`
                          : ""}
                      </span>
                    </div>

                    {investment.status === "paused" && scheduleCount > 0 ? (
                      <p className="mt-3 text-xs text-amber-200/80">
                        Aportes automáticos suspensos
                      </p>
                    ) : null}
                  </Link>

                  <div className="mt-5 border-t border-white/[0.08] pt-4">
                    <InvestmentManagement
                      locale={locale}
                      investment={{
                        id: investment.id,
                        name: investment.name,
                        status: investment.status,
                      }}
                      eventCount={eventCount}
                      scheduleCount={scheduleCount}
                      linkedCount={linkedCount}
                    />
                  </div>
                </article>
              );
            },
          )}
        </section>
      )}
    </main>
  );
}
