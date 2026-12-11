"use client";

import {useActionState, useEffect, useRef, useState} from "react";
import {
  addInvestmentEvent,
  type InvestmentState,
} from "@/app/[locale]/(app)/investments/actions";

type AccountOption = {
  id: string;
  name: string;
};

type InvestmentEventFormProps = {
  locale: string;
  investmentId: string;
  accounts: AccountOption[];
  today: string;
};

type Mode = "contribution" | "withdrawal" | "valuation";

const inputClass =
  "h-12 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-emerald-300/50 focus:ring-2 focus:ring-emerald-300/20";

const modes: {value: Mode; label: string}[] = [
  {value: "contribution", label: "Aportar"},
  {value: "withdrawal", label: "Resgatar"},
  {value: "valuation", label: "Atualizar saldo"},
];

export function InvestmentEventForm({
  locale,
  investmentId,
  accounts,
  today,
}: InvestmentEventFormProps) {
  const [mode, setMode] = useState<Mode>("contribution");
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState<InvestmentState, FormData>(
    addInvestmentEvent,
    {},
  );

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  const amountLabel =
    mode === "contribution"
      ? "Valor do aporte"
      : mode === "withdrawal"
        ? "Valor do resgate"
        : "Saldo atual na corretora";

  const accountLabel =
    mode === "contribution" ? "Sair de qual conta?" : "Entrar em qual conta?";

  return (
    <form
      ref={formRef}
      action={formAction}
      className="app-surface space-y-5 rounded-[1.7rem] p-5 sm:p-6"
    >
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="investment_id" value={investmentId} />
      <input type="hidden" name="type" value={mode} />

      <div>
        <p className="app-kicker">Movimentar</p>
        <div
          role="group"
          aria-label="Tipo de movimento"
          className="mt-3 grid grid-cols-3 gap-1 rounded-2xl bg-slate-950/50 p-1"
        >
          {modes.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={mode === item.value}
              onClick={() => setMode(item.value)}
              className={`min-h-11 rounded-xl px-2 text-xs font-semibold transition sm:text-sm ${
                mode === item.value
                  ? "bg-emerald-300/15 text-emerald-100 ring-1 ring-emerald-300/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-200">{amountLabel}</span>
          <input
            name="amount"
            inputMode="decimal"
            required
            placeholder="0,00"
            className={inputClass}
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-200">Data</span>
          <input
            name="occurred_on"
            type="date"
            required
            defaultValue={today}
            max={today}
            className={inputClass}
          />
        </label>
      </div>

      {mode !== "valuation" ? (
        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-200">{accountLabel}</span>
          <select name="account_id" defaultValue="" className={inputClass}>
            <option value="">Não vincular a uma conta</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
          <span className="block text-xs leading-5 text-slate-500">
            Vinculando, o saldo da conta é atualizado junto, sem lançar duas vezes.
          </span>
        </label>
      ) : (
        <p className="rounded-2xl bg-white/[0.04] px-4 py-3 text-xs leading-5 text-slate-400">
          Informe o valor que aparece na corretora hoje. O FINCO calcula o
          rendimento pela diferença em relação ao saldo anterior.
        </p>
      )}

      <label className="block space-y-2">
        <span className="text-sm font-medium text-slate-200">
          Observação <span className="text-slate-500">(opcional)</span>
        </span>
        <input name="notes" maxLength={500} className={inputClass} />
      </label>

      {state.error ? (
        <p role="alert" className="rounded-2xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-200">
          {state.error}
        </p>
      ) : null}

      {state.success ? (
        <p role="status" className="rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-3 text-sm text-emerald-100">
          {state.success}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-emerald-400 px-5 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300 disabled:opacity-60"
      >
        {isPending ? "Salvando..." : "Registrar"}
      </button>
    </form>
  );
}
