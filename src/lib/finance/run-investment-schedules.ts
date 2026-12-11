import type {createClient} from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Gera os aportes recorrentes vencidos do usuário logado.
 * É idempotente: chamar várias vezes não duplica lançamentos.
 * Nunca lança erro: se falhar, a página continua carregando.
 */
export async function runInvestmentSchedules(supabase: ServerClient) {
  const {data, error} = await supabase.rpc("process_investment_schedules");

  if (error) {
    console.error("Erro ao processar aportes recorrentes:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    return 0;
  }

  return typeof data === "number" ? data : 0;
}