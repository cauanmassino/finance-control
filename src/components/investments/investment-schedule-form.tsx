"use client";

import {useActionState, useEffect, useRef} from "react";
import {
  createInvestmentSchedule,
  type InvestmentState,
} from "@/app/[locale]/(app)/investments/actions";

type AccountOption = {
  id: string;
  name: string;
};

type InvestmentScheduleFormProps = {
  locale: string;
  investmentId: string;
  accounts: AccountOption[];
  today: string;
  defaultDay: number;
};

const inputClass =
  "h-12 w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-emerald-300/50 focus:ring-2 focus:ring-emerald-300/20";

export function InvestmentScheduleForm({
  locale,
  investmentId,
  accounts,
  today,
  defaultDay,
}: InvestmentScheduleFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState<InvestmentState, FormData>(
    createInvestmentSchedule,
    {},
  );

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4 border-t border-white/[0.08] pt-5">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="investment_id" value={investmentId} />

      <p className="text-sm font-medium text-slate-200">Novo aporte automático</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-2">
          <span className="text-sm text-slate-300">Valor</span>
          <input
            name="amount"
            inputMode="decimal"
            required
            placeholder="0,00"
            className={inputClass}
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm text-slate-300">Todo dia</span>
          <select name="day_of_month" defaultValue={String(defaultDay)} className={inputClass}>
            {Array.from({length: 31}, (_, index) => index + 1).map((day) => (
              <option key={day} value={day}>
                {day}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="block space-y-2">
        <span className="text-sm text-slate-300">Sair de qual conta?</span>
        <select name="account_id" defaultValue="" className={inputClass}>
          <option value="">Não vincular a uma conta</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-2">
          <span className="text-sm text-slate-300">Começa em</span>
          <input
            name="start_on"
            type="date"
            required
            defaultValue={today}
            min={today}
            className={inputClass}
          />
        </label>

        <label className="block space-y-2">
          <span className="text-sm text-slate-300">
            Termina em <span className="text-slate-500">(opcional)</span>
          </span>
          <input name="end_on" type="date" min={today} className={inputClass} />
        </label>
      </div>

      <p className="text-xs leading-5 text-slate-500">
        Se o dia escolhido for hoje, o primeiro aporte é registrado agora. Nos
        meses sem esse dia (29 a 31), o aporte cai no último dia do mês. Não
        há lançamento retroativo.
      </p>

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
        className="inline-flex h-11 w-full items-center justify-center rounded-2xl border border-emerald-300/30 bg-emerald-300/10 px-5 text-sm font-bold text-emerald-100 transition hover:bg-emerald-300/20 disabled:opacity-60"
      >
        {isPending ? "Salvando..." : "Criar aporte automático"}
      </button>
    </form>
  );
}