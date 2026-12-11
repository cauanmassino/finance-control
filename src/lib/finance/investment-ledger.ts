export const INVESTMENT_KINDS = [
  {value: "fixed_income", label: "Renda fixa"},
  {value: "stock", label: "Ações"},
  {value: "reit", label: "Fundos imobiliários"},
  {value: "fund", label: "Fundos"},
  {value: "crypto", label: "Criptomoedas"},
  {value: "other", label: "Outro"},
] as const;

export type InvestmentKind = (typeof INVESTMENT_KINDS)[number]["value"];

export function getKindLabel(kind: string) {
  return INVESTMENT_KINDS.find((item) => item.value === kind)?.label ?? "Outro";
}

export type InvestmentEventType =
  | "opening"
  | "contribution"
  | "withdrawal"
  | "valuation"
  | "yield"
  | "fee"
  | "tax";

export const EVENT_LABELS: Record<InvestmentEventType, string> = {
  opening: "Saldo inicial",
  contribution: "Aporte",
  withdrawal: "Resgate",
  valuation: "Atualização de saldo",
  yield: "Rendimento",
  fee: "Taxa",
  tax: "Imposto",
};

export type InvestmentEventRow = {
  id: string;
  investment_id: string;
  type: InvestmentEventType;
  amount: number | string;
  occurred_on: string;
  created_at: string;
  notes?: string | null;
  linked_transaction_id?: string | null;
  schedule_id?: string | null;
};

export type LedgerPoint = {
  date: string;
  timestamp: number;
  balance: number;
  contributed: number;
  withdrawn: number;
  result: number;
};

export type LedgerEntry = {
  event: InvestmentEventRow;
  amount: number;
  balanceAfter: number;
  delta: number;
};

export type LedgerSummary = {
  balance: number;
  contributed: number;
  withdrawn: number;
  result: number;
  resultPercent: number | null;
  points: LedgerPoint[];
  entries: LedgerEntry[];
};

const KNOWN_TYPES = new Set<string>([
  "opening",
  "contribution",
  "withdrawal",
  "valuation",
  "yield",
  "fee",
  "tax",
]);

/**
 * Regras (devem espelhar public.investment_balance no banco):
 * - opening / contribution: somam ao saldo e ao total aportado;
 * - withdrawal: subtrai do saldo e soma ao total resgatado;
 * - yield: soma ao saldo; fee / tax: subtraem do saldo;
 * - valuation: define o saldo (a diferença é o rendimento apurado).
 * Resultado total = saldo + resgatado - aportado.
 */
export function buildLedger(events: InvestmentEventRow[]): LedgerSummary {
  const sorted = events
    .filter(
      (event) =>
        KNOWN_TYPES.has(event.type) &&
        /^\d{4}-\d{2}-\d{2}/.test(event.occurred_on),
    )
    .map((event) => ({
      ...event,
      occurred_on: event.occurred_on.slice(0, 10),
    }))
    .sort(
      (a, b) =>
        a.occurred_on.localeCompare(b.occurred_on) ||
        a.created_at.localeCompare(b.created_at),
    );

  let balance = 0;
  let contributed = 0;
  let withdrawn = 0;

  const entries: LedgerEntry[] = [];
  const byDate = new Map<string, LedgerPoint>();

  for (const event of sorted) {
    const cents = Math.round(Number(event.amount) * 100);

    if (!Number.isFinite(cents) || cents < 0) {
      continue;
    }

    const before = balance;

    switch (event.type) {
      case "opening":
      case "contribution":
        balance += cents;
        contributed += cents;
        break;
      case "withdrawal":
        balance -= cents;
        withdrawn += cents;
        break;
      case "yield":
        balance += cents;
        break;
      case "fee":
      case "tax":
        balance -= cents;
        break;
      case "valuation":
        balance = cents;
        break;
    }

    entries.push({
      event,
      amount: cents / 100,
      balanceAfter: balance / 100,
      delta: (balance - before) / 100,
    });

    byDate.set(event.occurred_on, {
      date: event.occurred_on,
      timestamp: Date.parse(`${event.occurred_on}T00:00:00Z`),
      balance: balance / 100,
      contributed: contributed / 100,
      withdrawn: withdrawn / 100,
      result: (balance + withdrawn - contributed) / 100,
    });
  }

  const result = balance + withdrawn - contributed;

  return {
    balance: balance / 100,
    contributed: contributed / 100,
    withdrawn: withdrawn / 100,
    result: result / 100,
    resultPercent: contributed > 0 ? (result / contributed) * 100 : null,
    points: Array.from(byDate.values()),
    entries,
  };
}

export function formatMoney(value: number, locale: string) {
  return new Intl.NumberFormat(locale === "en" ? "en-US" : "pt-BR", {
    style: "currency",
    currency: locale === "en" ? "USD" : "BRL",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDate(value: string, locale: string) {
  const timestamp = Date.parse(`${value.slice(0, 10)}T00:00:00Z`);

  if (Number.isNaN(timestamp)) {
    return value;
  }

  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(timestamp);
}

export function todayInSaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
/**
 * Próximo vencimento de uma recorrência mensal (estritamente depois de hoje).
 * O vencimento de hoje, se existir, já foi gerado antes da página carregar.
 * Dia 29–31 em meses curtos cai no último dia do mês, como no banco.
 */
export function nextScheduleDate(
  startOn: string,
  dayOfMonth: number,
  endOn: string | null,
  today: string,
): string | null {
  const base = startOn > today ? startOn : today;
  const year = Number(base.slice(0, 4));
  const month = Number(base.slice(5, 7)) - 1;

  for (let offset = 0; offset < 26; offset += 1) {
    const reference = new Date(Date.UTC(year, month + offset, 1));
    const lastDay = new Date(
      Date.UTC(reference.getUTCFullYear(), reference.getUTCMonth() + 1, 0),
    ).getUTCDate();
    const day = Math.min(dayOfMonth, lastDay);
    const due = `${reference.getUTCFullYear()}-${String(
      reference.getUTCMonth() + 1,
    ).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    if (due > today && due >= startOn) {
      return endOn && due > endOn ? null : due;
    }
  }

  return null;
}