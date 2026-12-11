import type {Metadata} from "next";
import Link from "next/link";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {InvestmentForm} from "@/components/investments/investment-form";
import {todayInSaoPaulo} from "@/lib/finance/investment-ledger";

export const metadata: Metadata = {
  title: "Novo investimento",
};

type NewInvestmentPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function NewInvestmentPage({params}: NewInvestmentPageProps) {
  const {locale} = await params;

  const supabase = await createClient();

  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/login`);
  }

  return (
    <main className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="app-kicker">Carteira</p>

          <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-[-0.05em] text-white">
            Novo investimento
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Informe só o essencial. O resto você registra conforme usa.
          </p>
        </div>

        <Link
          href={`/${locale}/investments`}
          className="inline-flex h-11 items-center rounded-2xl border border-white/10 px-4 text-sm font-semibold text-slate-200 transition hover:bg-white/5"
        >
          Voltar
        </Link>
      </div>

      <InvestmentForm locale={locale} today={todayInSaoPaulo()} />
    </main>
  );
}
