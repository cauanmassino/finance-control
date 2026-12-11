import {setInvestmentPaused} from "@/app/[locale]/(app)/investments/actions";
import {InvestmentDeleteForm} from "@/components/investments/investment-delete-form";

type InvestmentManagementProps = {
  locale: string;
  investment: {
    id: string;
    name: string;
    status: "active" | "paused" | "closed";
  };
  eventCount: number;
  scheduleCount: number;
  linkedCount: number;
  variant?: "compact" | "full";
};

export function InvestmentManagement({
  locale,
  investment,
  eventCount,
  scheduleCount,
  linkedCount,
  variant = "compact",
}: InvestmentManagementProps) {
  const canPause = investment.status === "active";
  const canResume = investment.status === "paused";
  const hasPauseButton = canPause || canResume;

  return (
    <div className="space-y-3">
      {variant === "full" ? (
        <div className="space-y-2 text-xs leading-5 text-slate-400">
          <p>
            <strong className="text-slate-200">Pausar</strong> suspende os
            aportes automáticos. O saldo continua na carteira e você ainda pode
            registrar movimentos manuais. Ao retomar, nada é lançado
            retroativamente.
          </p>

          <p>
            <strong className="text-slate-200">Excluir</strong> remove o
            investimento e o histórico. Você escolhe se os lançamentos
            criados nas contas ficam ou saem junto.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        {hasPauseButton ? (
          <form action={setInvestmentPaused}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="investment_id" value={investment.id} />
            <input type="hidden" name="paused" value={canPause ? "true" : "false"} />

            <button
              type="submit"
              className={`flex min-h-10 w-full items-center justify-center rounded-xl border px-3 text-xs font-semibold transition ${
                canPause
                  ? "border-amber-300/25 text-amber-200 hover:bg-amber-300/10"
                  : "border-emerald-300/30 text-emerald-200 hover:bg-emerald-300/10"
              }`}
            >
              {canPause ? "Pausar" : "Retomar"}
            </button>
          </form>
        ) : null}

        <InvestmentDeleteForm
          locale={locale}
          investmentId={investment.id}
          investmentName={investment.name}
          eventCount={eventCount}
          scheduleCount={scheduleCount}
          linkedCount={linkedCount}
          fullWidth={!hasPauseButton}
        />
      </div>
    </div>
  );
}
