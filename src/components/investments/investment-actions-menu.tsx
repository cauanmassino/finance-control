"use client";

import {useEffect, useRef, useState, type ReactNode} from "react";

type InvestmentActionsMenuProps = {
  pauseItem: ReactNode;
  deleteForm: ReactNode;
};

export function InvestmentActionsMenu({
  pauseItem,
  deleteForm,
}: InvestmentActionsMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const deleteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function handleMouseDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!deleteOpen) return;
    const details = deleteRef.current?.querySelector("details");
    if (details) details.open = true;
  }, [deleteOpen]);

  return (
    <div className="space-y-3">
      <div ref={rootRef} className="relative flex justify-end">
        <button
          type="button"
          aria-label="Mais ações"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((current) => !current)}
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="currentColor"
          >
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>

        <div
          role="menu"
          className={`absolute bottom-full right-0 z-20 mb-2 w-44 rounded-xl border border-white/10 bg-slate-900 p-1 shadow-[0_16px_40px_rgba(0,0,0,0.45)] ${
            menuOpen ? "block" : "hidden"
          }`}
        >
          {pauseItem ? (
            <div onClick={() => setMenuOpen(false)}>{pauseItem}</div>
          ) : null}

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              setDeleteOpen(true);
            }}
            className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-semibold text-rose-200 transition hover:bg-rose-300/10"
          >
            Excluir
          </button>
        </div>
      </div>

      {deleteOpen ? (
        <div>
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={() => setDeleteOpen(false)}
              className="text-xs font-semibold text-slate-400 transition hover:text-white"
            >
              Fechar
            </button>
          </div>

          <div ref={deleteRef} className="[&_summary]:hidden">
            {deleteForm}
          </div>
        </div>
      ) : null}
    </div>
  );
}