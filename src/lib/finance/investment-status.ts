export type InvestmentStatus = "active" | "paused" | "closed";

export const STATUS_META: Record<
  InvestmentStatus,
  {label: string; className: string}
> = {
  active: {
    label: "Ativo",
    className: "bg-emerald-300/10 text-emerald-200",
  },
  paused: {
    label: "Pausado",
    className: "bg-amber-300/10 text-amber-200",
  },
  closed: {
    label: "Encerrado",
    className: "bg-white/10 text-slate-400",
  },
};

export function getStatusMeta(status: string) {
  return STATUS_META[status as InvestmentStatus] ?? STATUS_META.active;
}

export function statusOrder(status: string) {
  return status === "active" ? 0 : status === "paused" ? 1 : 2;
}
