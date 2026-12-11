"use client";

import {useActionState} from "react";
import Link from "next/link";
import {
  createInvestment,
  type InvestmentState,
} from "@/app/[locale]/(app)/investments/actions";
import {INVESTMENT_KINDS} from "@/lib/finance/investment-ledger";

type InvestmentFormProps = {
  locale: string;
  today: string;
};

const inputClass =
  "h-12 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-emerald-300/50 focus:ring-2 focus:ring-emerald-300/20";

export function InvestmentForm({locale, today}: InvestmentFormProps) {
  const [state, formAction, isPending] = useActionState<InvestmentState, FormData>(
    createInvestment,
    {},
  );

  return (
    <form action={formAction} className="app-surface space-y-5 rounded-[1.7rem] p-5 sm:p-6">
      <input type="hidden" name="locale" value={locale} />

      <label className="block space-y-2">
        <span className="text-sm font-medium text-slate-200">Nome</span>
        <input
          name="name"
          required
          maxLength={80}
          placeholder="Ex.: CDB Banco Inter 110% CDI"
          className={inputClass}
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-200">Tipo</span>
          <select name="kind" required defaultValue="fixed_income" className={inputClass}>
            {INVESTMENT_KINDS.map((kind) => (
              <option key={kind.value} value={kind.value}>
                {kind.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-200">
            Corretora ou banco <span className="text-slate-500">(opcional)</span>
          </span>
          <input
            name="institution"
            maxLength={80}
            placeholder="Ex.: Mercado Pago"
            className={inputClass}
          />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-200">Saldo atual</span>
          <input
            name="opening_amount"
            inputMode="decimal"
            defaultValue="0,00"
            placeholder="0,00"
            className={inputClass}
          />
          <span className="block text-xs leading-5 text-slate-500">
            Quanto já está investido hoje. Isso não altera o saldo das suas contas.
          </span>
        </label>

        <label className="block space-y-2">
          <span className="text-sm font-medium text-slate-200">Data deste saldo</span>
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

      {state.error ? (
        <p role="alert" className="rounded-2xl border border-rose-300/20 bg-rose-300/10 px-4 py-3 text-sm text-rose-200">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap justify-end gap-3">
        <Link
          href={`/${locale}/investments`}
          className="inline-flex h-11 items-center rounded-2xl border border-white/10 px-5 text-sm font-semibold text-slate-200 transition hover:bg-white/5"
        >
          Cancelar
        </Link>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex h-11 items-center rounded-2xl bg-emerald-400 px-5 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300 disabled:opacity-60"
        >
          {isPending ? "Criando..." : "Criar investimento"}
        </button>
      </div>
    </form>
  );
}
