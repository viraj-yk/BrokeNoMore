import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AddExpenseModal } from "./AddExpenseModal";
import { ScanReceiptModal } from "./ScanReceiptModal";
import { MoneyCoach } from "./MoneyCoach";
import type { Expense } from "@/lib/types";

interface ModalsValue {
  openAddExpense: (expense?: Expense | null) => void;
  openScan: () => void;
  openCoach: () => void;
}

const ModalsContext = createContext<ModalsValue | null>(null);

export function AppModalsProvider({ children }: { children: ReactNode }) {
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);

  const openAddExpense = useCallback((expense?: Expense | null) => {
    setEditing(expense ?? null);
    setExpenseOpen(true);
  }, []);
  const openScan = useCallback(() => setScanOpen(true), []);
  const openCoach = useCallback(() => setCoachOpen(true), []);

  const value = useMemo(
    () => ({ openAddExpense, openScan, openCoach }),
    [openAddExpense, openScan, openCoach],
  );

  return (
    <ModalsContext.Provider value={value}>
      {children}
      <AddExpenseModal
        open={expenseOpen}
        editing={editing}
        onClose={() => {
          setExpenseOpen(false);
          setEditing(null);
        }}
      />
      <ScanReceiptModal open={scanOpen} onClose={() => setScanOpen(false)} />
      <MoneyCoach open={coachOpen} onClose={() => setCoachOpen(false)} />
    </ModalsContext.Provider>
  );
}

export function useAppModals() {
  const ctx = useContext(ModalsContext);
  if (!ctx) throw new Error("useAppModals must be used inside AppModalsProvider");
  return ctx;
}
