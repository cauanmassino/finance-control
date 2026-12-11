import type {Metadata} from "next";
import Link from "next/link";
import {notFound, redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {InvestmentEvolutionChart} from "@/components/investments/investment-evolution-chart";
import {InvestmentEventForm} from "@/components/investments/investment-event-form";
import {InvestmentManagement} from "@/components/investments/investment-management";
import {InvestmentScheduleForm} from "@/components/investments/investment-schedule-form";
import {
  deleteInvestmentSchedule,
  toggleInvestmentSchedule,
} from "@/app/[locale]/(app)/investments/actions";
import {runInvestmentSchedules} from "@/lib/finance/run-investment-schedules";
import {
  getStatusMeta,
  type InvestmentStatus,
} from "@/lib/finance/investment-status";
import {
  EVENT_LABELS,
  buildLedger,
  formatDate,
  formatMoney,
  getKindLabel,
  nextScheduleDate,
  todayInSaoPaulo,
  type InvestmentEventRow,
} from "@/lib/finance/investment-ledger";

export const metadata: Metadata = {
  title: "Investimento",
};

type InvestmentDetailPageProps = {
  params: Promise<{
    locale: string;
    id: string;
  }>;
};

type InvestmentRow = {
  id: string;
  name: string;
  kind: string;
  institution: string | null;
  status: InvestmentStatus;
};

type AccountOption = {
  id: string;
  name: string;
  type: string;
};

type ScheduleRow = {
  id: string;
  amount: number | string;
  day_of_month: number;
  start_on: string;
  end_on: string | null;
  active: boolean;
  account_id: string | null;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InvestmentDetailPage({
  params,
}: InvestmentDetailPageProps) {
  const {locale, id} = await params;

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const supabase = await createClient();

  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/login`);
  }

  await runInvestmentSchedules(supabase);

  const [
    {data: investment, error: investmentError},
    {data: events, error: eventsError},
    {data: accounts, error: accountsError},
    {data: schedules, error: schedulesError},
  ] = await Promise.all([
    supabase
      .from("investments")
      .select("id, name, kind, institution, status")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),

    supabase
      .from("investment_events")
      .select(
        "id, investment_id, type, amount, occurred_on, created_at, notes, linked_transaction_id, schedule_id",
      )
      .eq("investment_id", id)
      .eq("user_id", user.id),

    supabase
      .from("accounts")
      .select("id, name, type")
      .eq("user_id", user.id)
      .neq("type", "credit_card")
      .order("name", {ascending: true}),

    supabase
      .from("investment_schedules")
      .select("id, amount, day_of_month, start_on, end_on, active, account_id")
      .eq("investment_id", id)
      .eq("user_id", user.id)
      .order("created_at", {ascending: true}),
  ]);

  const failure = investmentError ?? eventsError ?? accountsError ?? schedulesError;

  if (failure) {
    console.error("Erro detalhado ao carregar investimento:", {
      code: failure.code,
      message: failure.message,
      details: failure.details,
      hint: failure.hint,
    });

    throw new Error("Não foi possível carregar o investimento.");
  }

  if (!investment) {
    notFound();
  }

  const today = todayInSaoPaulo();
  const typedInvestment = investment as InvestmentRow;
  const typedEvents = (events ?? []) as InvestmentEventRow[];
  const ledger = buildLedger(typedEvents);
  const status = getStatusMeta(typedInvestment.status);
  const isPaused = typedInvestment.status === "paused";
  const accountOptions = ((accounts ?? []) as AccountOption[]).map((account) => ({
    id: account.id,
    name: account.name,
  }));
  const accountNames = new Map(accountOptions.map((account) => [account.id, account.name]));
  const typedSchedules = (schedules ?? []) as ScheduleRow[];
  const defaultDay = Math.min(Math.max(Number(today.slice(8, 10)), 1), 31);
  const linkedCount = typedEvents.filter((event) => event.linked_transaction_id).length;

  const timeline = [...ledger.entries].reverse();

  return (
    <main className="space-y-6 lg:space-y-8">
      <section className="rounded-[2rem] border border-white/10 bg-gradient-to-br from-slate-900/90 via-slate-900/74 to-emerald-950/30 px-5 py-6 sm:px-7 sm:py-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="app-kicker">
              {getKindLabel(typedInvestment.kind)}
              {typedInvestment.institution ? ` · ${typedInvestment.institution}` : ""}
            </p>

            <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.05em] text-white">
              {typedInvestment.name}
            </h1>

            <span
              className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
            >
              {status.label}
            </span>
          </div>

          <Link
            href={`/${locale}/investments`}
            className="inline-flex h-11 items-center rounded-2xl border border-white/10 px-4 text-sm font-semibold text-slate-200 transition hover:bg-white/5"
          >
            Voltar
          </Link>
        </div>

        {isPaused ? (
          <p className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm leading-6 text-amber-100">
            Este investimento está pausado: os aportes automáticos estão
            suspensos. O saldo segue na carteira e você pode registrar
            movimentos manuais. Ao retomar, nada é lançado retroativamente.
          </p>
        ) : null}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
              Saldo atual
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-white">
              {formatMoney(ledger.balance, locale)}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
              Total aportado
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-100">
              {formatMoney(ledger.contributed, locale)}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
              Total resgatado
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-100">
              {formatMoney(ledger.withdrawn, locale)}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
              Resultado
            </p>
            <p
              className={`mt-2 text-2xl font-semibold tabular-nums ${
                ledger.result >= 0 ? "text-emerald-200" : "text-rose-300"
              }`}
            >
              {ledger.result >= 0 ? "+" : ""}
              {formatMoney(ledger.result, locale)}
            </p>
            {ledger.resultPercent !== null ? (
              <p className="mt-1 text-xs text-slate-400">
                {ledger.resultPercent.toFixed(2)}% sobre o aportado
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="app-surface rounded-[1.7rem] p-5 sm:p-6">
        <p className="app-kicker">Evolução</p>

        <h2 className="mt-2 text-xl font-semibold text-white">
          Como este investimento se comportou
        </h2>

        <div className="mt-4">
          <InvestmentEvolutionChart points={ledger.points} locale={locale} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="space-y-6">
          <InvestmentEventForm
            locale={locale}
            investmentId={typedInvestment.id}
            accounts={accountOptions}
            today={today}
          />

          <section className="app-surface rounded-[1.7rem] p-5 sm:p-6">
            <p className="app-kicker">Automático</p>

            <h2 className="mt-2 text-xl font-semibold text-white">
              Aportes recorrentes
            </h2>

            {typedSchedules.length === 0 ? (
              <p className="mt-3 text-sm leading-6 text-slate-400">
                Nenhum aporte automático. Crie um e o FINCO registra o aporte
                todo mês, sem você lançar de novo.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-white/[0.06]">
                {typedSchedules.map((schedule) => {
                  const ended = Boolean(schedule.end_on && schedule.end_on < today);
                  const next =
                    schedule.active && !ended && !isPaused
                      ? nextScheduleDate(
                          schedule.start_on,
                          schedule.day_of_month,
                          schedule.end_on,
                          today,
                        )
                      : null;
                  const accountName = schedule.account_id
                    ? (accountNames.get(schedule.account_id) ?? "Conta vinculada")
                    : null;

                  return (
                    <li key={schedule.id} className="py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold tabular-nums text-slate-100">
                            {formatMoney(Number(schedule.amount), locale)}
                            <span className="font-normal text-slate-400">
                              {" "}
                              todo dia {schedule.day_of_month}
                            </span>
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {accountName
                              ? `Sai de ${accountName}`
                              : "Sem conta vinculada"}
                            {schedule.end_on
                              ? ` · até ${formatDate(schedule.end_on, locale)}`
                              : ""}
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            {next
                              ? `Próximo aporte: ${formatDate(next, locale)}`
                              : ended
                                ? "Recorrência encerrada"
                                : isPaused
                                  ? "Suspensa: investimento pausado"
                                  : !schedule.active
                                    ? "Pausada: nenhum aporte será gerado"
                                    : "Sem próximo vencimento"}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            schedule.active && !ended && !isPaused
                              ? "bg-emerald-300/10 text-emerald-200"
                              : "bg-white/10 text-slate-400"
                          }`}
                        >
                          {ended
                            ? "Encerrada"
                            : isPaused
                              ? "Suspensa"
                              : schedule.active
                                ? "Ativa"
                                : "Pausada"}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {!ended ? (
                          <form action={toggleInvestmentSchedule}>
                            <input type="hidden" name="locale" value={locale} />
                            <input type="hidden" name="schedule_id" value={schedule.id} />
                            <input type="hidden" name="investment_id" value={typedInvestment.id} />
                            <input
                              type="hidden"
                              name="active"
                              value={schedule.active ? "false" : "true"}
                            />
                            <button
                              type="submit"
                              className="min-h-10 rounded-xl border border-white/10 px-3 text-xs font-semibold text-slate-200 transition hover:bg-white/5"
                            >
                              {schedule.active ? "Pausar" : "Retomar"}
                            </button>
                          </form>
                        ) : null}

                        <details className="group">
                          <summary className="flex min-h-10 cursor-pointer list-none items-center rounded-xl border border-rose-300/20 px-3 text-xs font-semibold text-rose-200 transition hover:bg-rose-300/10">
                            Excluir
                          </summary>

                          <form
                            action={deleteInvestmentSchedule}
                            className="mt-2 rounded-xl border border-rose-300/20 bg-rose-300/5 p-3"
                          >
                            <input type="hidden" name="locale" value={locale} />
                            <input type="hidden" name="schedule_id" value={schedule.id} />
                            <input type="hidden" name="investment_id" value={typedInvestment.id} />
                            <p className="text-xs leading-5 text-slate-300">
                              Os aportes já registrados permanecem no histórico.
                              Só a regra automática é removida.
                            </p>
                            <button
                              type="submit"
                              className="mt-2 min-h-10 rounded-xl bg-rose-400 px-3 text-xs font-bold text-rose-950 transition hover:bg-rose-300"
                            >
                              Confirmar exclusão
                            </button>
                          </form>
                        </details>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="mt-5">
              <InvestmentScheduleForm
                locale={locale}
                investmentId={typedInvestment.id}
                accounts={accountOptions}
                today={today}
                defaultDay={defaultDay}
              />
            </div>
          </section>
        </div>

        <section className="app-surface self-start rounded-[1.7rem] p-5 sm:p-6">
          <p className="app-kicker">Ciclo de vida</p>

          <h2 className="mt-2 text-xl font-semibold text-white">Histórico</h2>

          {timeline.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">Sem movimentos ainda.</p>
          ) : (
            <ol className="mt-4 divide-y divide-white/[0.06]">
              {timeline.map(({event, amount, delta, balanceAfter}) => {
                const isOut =
                  event.type === "withdrawal" ||
                  event.type === "fee" ||
                  event.type === "tax";

                return (
                  <li key={event.id} className="flex items-start justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100">
                        {EVENT_LABELS[event.type]}
                        {event.schedule_id ? (
                          <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                            Automático
                          </span>
                        ) : null}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {formatDate(event.occurred_on, locale)}
                        {event.linked_transaction_id ? " · vinculado a uma conta" : ""}
                      </p>

                      {event.type === "valuation" ? (
                        <p
                          className={`mt-1 text-xs ${
                            delta >= 0 ? "text-emerald-200" : "text-rose-300"
                          }`}
                        >
                          Rendimento apurado: {delta >= 0 ? "+" : ""}
                          {formatMoney(delta, locale)}
                        </p>
                      ) : null}

                      {event.notes ? (
                        <p className="mt-1 text-xs text-slate-400">{event.notes}</p>
                      ) : null}
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          event.type === "valuation"
                            ? "text-slate-100"
                            : isOut
                              ? "text-rose-300"
                              : "text-emerald-200"
                        }`}
                      >
                        {event.type === "valuation" ? "" : isOut ? "− " : "+ "}
                        {formatMoney(amount, locale)}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Saldo {formatMoney(balanceAfter, locale)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      <section id="gerenciar" className="app-surface rounded-[1.7rem] p-5 sm:p-6">
        <p className="app-kicker">Gerenciar</p>

        <h2 className="mt-2 text-xl font-semibold text-white">
          Pausar ou excluir
        </h2>

        <div className="mt-4 max-w-xl">
          <InvestmentManagement
            locale={locale}
            investment={{
              id: typedInvestment.id,
              name: typedInvestment.name,
              status: typedInvestment.status,
            }}
            eventCount={typedEvents.length}
            scheduleCount={typedSchedules.length}
            linkedCount={linkedCount}
            variant="full"
          />
        </div>
      </section>
    </main>
  );
}
