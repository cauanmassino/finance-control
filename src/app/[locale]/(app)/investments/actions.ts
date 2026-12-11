"use server";

import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {INVESTMENT_KINDS, todayInSaoPaulo} from "@/lib/finance/investment-ledger";

export type InvestmentState = {
  error?: string;
  success?: string;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EVENT_TYPES = ["contribution", "withdrawal", "valuation"] as const;

type EventType = (typeof EVENT_TYPES)[number];

function getText(formData: FormData, field: string) {
  const value = formData.get(field);

  return typeof value === "string" ? value.trim() : "";
}

function isValidLocale(locale: string) {
  return /^[a-z]{2}(?:-[A-Za-z]{2})?$/.test(locale);
}

function parseMoney(value: string) {
  const text = value.replace(/\s/g, "").replace(/^R\$/i, "");

  if (!text) {
    return Number.NaN;
  }

  if (text.includes(",")) {
    return Number(text.replace(/\./g, "").replace(",", "."));
  }

  if (/^\d{1,3}(\.\d{3})+$/.test(text)) {
    return Number(text.replace(/\./g, ""));
  }

  return Number(text);
}

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function mapRpcError(error: {code?: string; message: string}) {
  const message = error.message ?? "";

  if (message.includes("FINCO_INSUFFICIENT_BALANCE")) {
    return "O resgate é maior que o saldo registrado. Se o saldo estiver desatualizado, use “Atualizar saldo” primeiro.";
  }

  if (message.includes("FINCO_INVESTMENT_NOT_FOUND")) {
    return "Investimento não encontrado.";
  }

  if (message.includes("FINCO_ACCOUNT_NOT_FOUND")) {
    return "A conta selecionada não é válida.";
  }

  if (message.includes("FINCO_SCHEDULE_NOT_FOUND")) {
    return "Recorrência não encontrada.";
  }

  if (message.includes("FINCO_INVALID_STATUS")) {
    return "Esta ação não está disponível para o estado atual do investimento.";
  }

  if (message.includes("FINCO_INVALID_AMOUNT")) {
    return "Informe um valor válido.";
  }

  if (error.code === "23505") {
    return "Você já possui um investimento com esse nome.";
  }

  if (error.code === "23514") {
    return "Confira as datas e o valor: a data final não pode ser anterior à inicial.";
  }

  if (error.code === "42501") {
    return "Você não tem permissão para esta operação.";
  }

  if (error.code === "PGRST202" || error.code === "42883" || error.code === "42P01") {
    return "A estrutura de investimentos ainda não foi criada no banco. Aplique as migrações antes de usar esta tela.";
  }

  return "Não foi possível concluir a operação.";
}

function revalidateInvestmentPaths(locale: string) {
  revalidatePath(`/${locale}/investments`);
  revalidatePath(`/${locale}/accounts`);
  revalidatePath(`/${locale}/transactions`);
  revalidatePath(`/${locale}/dashboard`);
  revalidatePath(`/${locale}/reports`);
}

export async function createInvestment(
  _previousState: InvestmentState,
  formData: FormData,
): Promise<InvestmentState> {
  const locale = getText(formData, "locale");
  const name = getText(formData, "name");
  const kind = getText(formData, "kind");
  const institution = getText(formData, "institution");
  const openingAmount = parseMoney(getText(formData, "opening_amount") || "0");
  const occurredOn = getText(formData, "occurred_on");

  if (!locale || !isValidLocale(locale)) {
    return {error: "Idioma inválido."};
  }

  if (!name) {
    return {error: "Informe o nome do investimento."};
  }

  if (name.length > 80) {
    return {error: "O nome deve ter no máximo 80 caracteres."};
  }

  if (!INVESTMENT_KINDS.some((item) => item.value === kind)) {
    return {error: "Escolha um tipo de investimento."};
  }

  if (institution.length > 80) {
    return {error: "A instituição deve ter no máximo 80 caracteres."};
  }

  if (!Number.isFinite(openingAmount) || openingAmount < 0 || openingAmount > 1e11) {
    return {error: "Informe um saldo atual válido (pode ser zero)."};
  }

  if (!isValidDate(occurredOn) || occurredOn > todayInSaoPaulo()) {
    return {error: "Informe uma data válida, que não seja futura."};
  }

  const supabase = await createClient();

  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/login`);
  }

  const {data, error} = await supabase.rpc("create_investment", {
    p_name: name,
    p_kind: kind,
    p_institution: institution || null,
    p_opening_amount: Math.round(openingAmount * 100) / 100,
    p_occurred_on: occurredOn,
  });

  if (error || typeof data !== "string") {
    console.error("Erro detalhado ao criar investimento:", {
      code: error?.code,
      message: error?.message,
      details: error?.details,
      hint: error?.hint,
    });

    return {
      error: error
        ? mapRpcError(error)
        : "Não foi possível criar o investimento.",
    };
  }

  revalidateInvestmentPaths(locale);

  redirect(`/${locale}/investments/${data}`);
}

export async function addInvestmentEvent(
  _previousState: InvestmentState,
  formData: FormData,
): Promise<InvestmentState> {
  const locale = getText(formData, "locale");
  const investmentId = getText(formData, "investment_id");
  const type = getText(formData, "type") as EventType;
  const amount = parseMoney(getText(formData, "amount"));
  const occurredOn = getText(formData, "occurred_on");
  const accountId = getText(formData, "account_id");
  const notes = getText(formData, "notes");

  if (!locale || !isValidLocale(locale)) {
    return {error: "Idioma inválido."};
  }

  if (!UUID_PATTERN.test(investmentId)) {
    return {error: "Investimento inválido."};
  }

  if (!EVENT_TYPES.includes(type)) {
    return {error: "Escolha uma operação."};
  }

  if (
    !Number.isFinite(amount) ||
    amount > 1e11 ||
    (type === "valuation" ? amount < 0 : amount <= 0)
  ) {
    return {
      error:
        type === "valuation"
          ? "Informe o saldo atual (pode ser zero)."
          : "Informe um valor maior que zero.",
    };
  }

  if (!isValidDate(occurredOn) || occurredOn > todayInSaoPaulo()) {
    return {error: "Informe uma data válida, que não seja futura."};
  }

  if (accountId && !UUID_PATTERN.test(accountId)) {
    return {error: "Conta inválida."};
  }

  if (notes.length > 500) {
    return {error: "A observação deve ter no máximo 500 caracteres."};
  }

  const supabase = await createClient();

  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/login`);
  }

  const {error} = await supabase.rpc("add_investment_event", {
    p_investment_id: investmentId,
    p_type: type,
    p_amount: Math.round(amount * 100) / 100,
    p_occurred_on: occurredOn,
    p_account_id: type === "valuation" || !accountId ? null : accountId,
    p_notes: notes || null,
  });

  if (error) {
    console.error("Erro detalhado ao registrar movimento do investimento:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    return {error: mapRpcError(error)};
  }

  revalidateInvestmentPaths(locale);
  revalidatePath(`/${locale}/investments/${investmentId}`);

  return {
    success:
      type === "contribution"
        ? "Aporte registrado."
        : type === "withdrawal"
          ? "Resgate registrado."
          : "Saldo atualizado.",
  };
}

export async function createInvestmentSchedule(
  _previousState: InvestmentState,
  formData: FormData,
): Promise<InvestmentState> {
  const locale = getText(formData, "locale");
  const investmentId = getText(formData, "investment_id");
  const amount = parseMoney(getText(formData, "amount"));
  const dayOfMonth = Number(getText(formData, "day_of_month"));
  const accountId = getText(formData, "account_id");
  const startOn = getText(formData, "start_on");
  const endOn = getText(formData, "end_on");

  if (!locale || !isValidLocale(locale)) {
    return {error: "Idioma inválido."};
  }

  if (!UUID_PATTERN.test(investmentId)) {
    return {error: "Investimento inválido."};
  }

  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e11) {
    return {error: "Informe um valor de aporte maior que zero."};
  }

  if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
    return {error: "Escolha um dia do mês entre 1 e 31."};
  }

  if (accountId && !UUID_PATTERN.test(accountId)) {
    return {error: "Conta inválida."};
  }

  const today = todayInSaoPaulo();

  if (!isValidDate(startOn) || startOn < today) {
    return {
      error:
        "A data inicial não pode estar no passado. Aportes anteriores devem ser lançados manualmente.",
    };
  }

  if (endOn && (!isValidDate(endOn) || endOn < startOn)) {
    return {error: "A data final deve ser igual ou posterior à data inicial."};
  }

  const supabase = await createClient();

  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/login`);
  }

  const {error} = await supabase.from("investment_schedules").insert({
    user_id: user.id,
    investment_id: investmentId,
    account_id: accountId || null,
    amount: Math.round(amount * 100) / 100,
    day_of_month: dayOfMonth,
    start_on: startOn,
    end_on: endOn || null,
  });

  if (error) {
    console.error("Erro detalhado ao criar recorrência de investimento:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    return {error: mapRpcError(error)};
  }

  // Se o vencimento for hoje, gera o aporte agora (ignorado se o investimento estiver pausado).
  const {error: processError} = await supabase.rpc("process_investment_schedules");

  if (processError) {
    console.error("Erro ao processar recorrências após criar:", {
      code: processError.code,
      message: processError.message,
    });
  }

  revalidateInvestmentPaths(locale);
  revalidatePath(`/${locale}/investments/${investmentId}`);

  return {success: "Aporte recorrente criado."};
}

export async function toggleInvestmentSchedule(formData: FormData): Promise<void> {
  const locale = getText(formData, "locale");
  const scheduleId = getText(formData, "schedule_id");
  const investmentId = getText(formData, "investment_id");
  const active = getText(formData, "active") === "true";

  if (
    !locale ||
    !isValidLocale(locale) ||
    !UUID_PATTERN.test(scheduleId) ||
    !UUID_PATTERN.test(investmentId)
  ) {
    return;
  }

  const supabase = await createClient();

  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/login`);
  }

  const {error} = await supabase.rpc("set_investment_schedule_active", {
    p_schedule_id: scheduleId,
    p_active: active,
  });

  if (error) {
    console.error("Erro detalhado ao alterar recorrência:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
  } else if (active) {
    await supabase.rpc("process_investment_schedules");
  }

  revalidateInvestmentPaths(locale);
  revalidatePath(`/${locale}/investments/${investmentId}`);
}

export async function deleteInvestmentSchedule(formData: FormData): Promise<void> {
  const locale = getText(formData, "locale");
  const scheduleId = getText(formData, "schedule_id");
  const investmentId = getText(formData, "investment_id");

  if (
    !locale ||
    !isValidLocale(locale) ||
    !UUID_PATTERN.test(scheduleId) ||
    !UUID_PATTERN.test(investmentId)
  ) {
    return;
  }

  const supabase = await createClient();

  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/login`);
  }

  // Aportes já gerados continuam no histórico; só a regra automática é removida.
  const {error} = await supabase
    .from("investment_schedules")
    .delete()
    .eq("id", scheduleId)
    .eq("user_id", user.id);

  if (error) {
    console.error("Erro detalhado ao excluir recorrência:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
  }

  revalidateInvestmentPaths(locale);
  revalidatePath(`/${locale}/investments/${investmentId}`);
}

export async function setInvestmentPaused(formData: FormData): Promise<void> {
  const locale = getText(formData, "locale");
  const investmentId = getText(formData, "investment_id");
  const paused = getText(formData, "paused") === "true";

  if (!locale || !isValidLocale(locale) || !UUID_PATTERN.test(investmentId)) {
    return;
  }

  const supabase = await createClient();

  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/login`);
  }

  const {error} = await supabase.rpc("set_investment_paused", {
    p_investment_id: investmentId,
    p_paused: paused,
  });

  if (error) {
    console.error("Erro detalhado ao pausar/retomar investimento:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
  }

  revalidateInvestmentPaths(locale);
  revalidatePath(`/${locale}/investments/${investmentId}`);
}

export async function deleteInvestment(
  _previousState: InvestmentState,
  formData: FormData,
): Promise<InvestmentState> {
  const locale = getText(formData, "locale");
  const investmentId = getText(formData, "investment_id");
  const confirmName = getText(formData, "confirm_name");
  const deleteLinked = getText(formData, "delete_linked") === "delete";

  if (!locale || !isValidLocale(locale)) {
    return {error: "Idioma inválido."};
  }

  if (!UUID_PATTERN.test(investmentId)) {
    return {error: "Investimento inválido."};
  }

  const supabase = await createClient();

  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/login`);
  }

  const {data: investment, error: lookupError} = await supabase
    .from("investments")
    .select("id, name")
    .eq("id", investmentId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (lookupError) {
    console.error("Erro detalhado ao localizar investimento para exclusão:", {
      code: lookupError.code,
      message: lookupError.message,
    });

    return {error: "Não foi possível localizar o investimento."};
  }

  if (!investment) {
    return {error: "Investimento não encontrado."};
  }

  if (
    confirmName.trim().toLowerCase() !==
    String(investment.name).trim().toLowerCase()
  ) {
    return {
      error: "O nome digitado não confere. Digite exatamente o nome do investimento.",
    };
  }

  const {error} = await supabase.rpc("delete_investment", {
    p_investment_id: investmentId,
    p_delete_linked: deleteLinked,
  });

  if (error) {
    console.error("Erro detalhado ao excluir investimento:", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    return {error: mapRpcError(error)};
  }

  revalidateInvestmentPaths(locale);

  redirect(`/${locale}/investments`);
}
