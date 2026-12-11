"use client";

import {useActionState, useState} from "react";
import {
  deleteInvestment,
  type InvestmentState,
} from "@/app/[locale]/(app)/investments/actions";

type InvestmentDeleteFormProps = {
  locale: string;
  investmentId: string;
  investmentName: string;
  eventCount: number;
  scheduleCount: number;
  linkedCount: number;
  fullWidth?: boolean;
};

export function InvestmentDeleteForm({
  locale,
  investmentId,
  investmentName,
  eventCount,
  scheduleCount,
  linkedCount,
  fullWidth = false,
}: InvestmentDeleteFormProps) {
  const [state, formAction, isPending] = useActionState<InvestmentState, FormData>(
    deleteInvestment,
    {},
  );
  const [confirmName, setConfirmName] = useState("");

  const matches =
    confirmName.trim().toLowerCase() === investmentName.trim().toLowerCase();

  return (
    <details className={`group ${fullWidth ? "col-span-2" : "open:col-span-2"}`}>
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-center rounded-xl border border-rose-300/20 px-3 text-xs font-semibold text-rose-200 transition hover:bg-rose-300/10">
        Excluir
      </summary>

      <form
        action={formAction}
        className="mt-3 space-y-4 rounded-2xl border border-rose-300/20 bg-rose-300/[0.05] p-4"
      >
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="investment_id" value={investmentId} />

        <div>
          <p className="text-sm font-semibold text-rose-100">
            Excluir “{investmentName}” para sempre?
          </p>

          <p className="mt-1 text-xs leading-5 text-slate-300">
            Isto apaga o investimento, {eventCount}{" "}
            {eventCount === 1 ? "movimento" : "movimentos"} do histórico e{" "}
            {scheduleCount}{" "}
            {scheduleCount === 1 ? "aporte automático" : "aportes automáticos"}.
            Não dá para desfazer. Se só quer parar os aportes, use{" "}
            <strong className="font-semibold text-slate-100">Pausar</strong>.
          </p>
        </div>

        {linkedCount > 0 ? (
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold text-slate-200">
              {linkedCount}{" "}
              {linkedCount === 1
                ? "lançamento foi criado nas suas contas"
                : "lançamentos foram criados nas suas contas"}{" "}
              por este investimento. O que fazer com eles?
            </legend>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-slate-950/40 p-3 text-xs leading-5 text-slate-300">
              <input
                type="radio"
                name="delete_linked"
                value="keep"
                defaultChecked
                className="mt-1"
              />
              <span>
                <strong className="text-slate-100">Manter nas contas.</strong>{" "}
                O dinheiro continua como saída ou entrada nas contas; só some
                da carteira.
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-slate-950/40 p-3 text-xs leading-5 text-slate-300">
              <input
                type="radio"
                name="delete_linked"
                value="delete"
                className="mt-1"
              />
              <span>
                <strong className="text-slate-100">Apagar também.</strong>{" "}
                Remove esses lançamentos e o saldo das contas volta ao que era
                antes do investimento.
              </span>
            </label>
          </fieldset>
        ) : (
          <input type="hidden" name="delete_linked" value="keep" />
        )}

        <label className="block space-y-2">
          <span className="text-xs font-semibold text-slate-200">
            Para confirmar, digite o nome do investimento
          </span>

          <input
            name="confirm_name"
            value={confirmName}
            onChange={(event) => setConfirmName(event.target.value)}
            autoComplete="off"
            placeholder={investmentName}
            className="h-12 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-emerald-300/50 focus:ring-2 focus:ring-emerald-300/20"
          />
        </label>

        {state.error ? (
          <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/10 px-3 py-2 text-xs text-rose-200">
            {state.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={!matches || isPending}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-rose-400 px-4 text-sm font-bold text-rose-950 transition hover:bg-rose-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isPending ? "Excluindo..." : "Excluir definitivamente"}
        </button>
      </form>
    </details>
  );
}
