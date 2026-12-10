import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Camera, ImageUp, ScanLine, Sparkles, Trash2, Wand2 } from "lucide-react";
import { CATEGORIES } from "@/lib/config";
import { useSpendly } from "@/lib/store";
import type { CategoryId } from "@/lib/types";
import { cn, formatINR, todayISO } from "@/lib/utils";
import { currencySymbol, fromDisplayAmount } from "@/lib/currency";
import { CategoryIcon } from "@/components/icons";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { ErrorText, Input, Label, Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

export function ScanReceiptModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, addExpense } = useSpendly();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [category, setCategory] = useState<CategoryId>("food");
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) {
      if (preview) URL.revokeObjectURL(preview);
      setPreview(null);
      setFileName("");
      setAmount("");
      setMerchant("");
      setCategory("food");
      setDate(todayISO());
      setError(null);
      setSaving(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleFile = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file (JPG, PNG or HEIC).");
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(file));
    setFileName(file.name);
    setError(null);
  };

  const fillSample = () => {
    setAmount("648");
    setMerchant("Third Wave Coffee");
    setCategory("food");
    setDate(todayISO());
  };

  const save = () => {
    if (saving) return;
    const value = Number(amount.replace(/,/g, ""));
    if (!fileName) {
      setError("Add a receipt image first, or use manual entry from the Add expense modal.");
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      setError("Confirm the receipt total before saving.");
      return;
    }
    if (date > todayISO()) {
      setError("Receipts can't be dated in the future.");
      return;
    }
    setSaving(true);
    const result = addExpense({
      // Entered in the display currency, stored in INR.
      amount: Math.round(fromDisplayAmount(value) * 100) / 100,
      currency: state.displayCurrency,
      originalAmount: Math.round(value * 100) / 100,
      category,
      description: merchant.trim() || "Receipt expense",
      date,
      source: "receipt",
    });
    if (!result.ok) {
      setSaving(false);
      setError(result.message ?? "Could not save this receipt.");
      return;
    }
    toast({
      title: "Receipt expense saved",
      description: `${merchant.trim() || "Receipt"} · ${formatINR(Math.round(fromDisplayAmount(value) * 100) / 100)} reviewed and confirmed.`,
      variant: "success",
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Scan a receipt"
      description="Upload a receipt, then review the details before anything is saved."
      size="lg"
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="hidden text-[10px] text-muted sm:block">Nothing is saved until you confirm.</p>
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" onClick={save} loading={saving} disabled={!fileName} icon={<ScanLine className="h-3.5 w-3.5" />}>
              Confirm & save
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[1.05fr_1fr]">
        <div>
          <Label>Receipt image</Label>
          {preview ? (
            <div className="relative overflow-hidden rounded-xl border border-line bg-base/50">
              <img src={preview} alt="Uploaded receipt preview" className="max-h-[260px] w-full object-contain" />
              <button
                onClick={() => {
                  URL.revokeObjectURL(preview);
                  setPreview(null);
                  setFileName("");
                }}
                className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg border border-line bg-base/85 px-2 py-1 text-[10px] font-semibold text-muted backdrop-blur transition hover:text-coral"
              >
                <Trash2 className="h-3 w-3" /> Remove
              </button>
              <p className="truncate border-t border-line/60 px-3 py-2 text-[10px] text-muted">{fileName}</p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFile(e.dataTransfer.files?.[0]);
              }}
              className="flex h-[210px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-base/40 px-4 text-center transition hover:border-primary/50 hover:bg-primary/[0.03]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white/[0.04] text-primary">
                <ImageUp className="h-5 w-5" />
              </span>
              <span className="text-xs font-semibold text-ink">Drop a receipt or click to upload</span>
              <span className="text-[10px] text-muted">JPG or PNG · image stays in your browser</span>
            </button>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          {!preview ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted transition hover:text-ink sm:hidden"
            >
              <Camera className="h-3.5 w-3.5" /> Use camera / gallery
            </button>
          ) : null}

          <div className="mt-3 flex items-start gap-2 rounded-lg border border-gold/25 bg-gold/[0.06] px-3 py-2.5">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
            <div>
              <p className="text-[11px] font-semibold text-gold">No OCR service configured</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted">
                Automatic extraction is unavailable in this build, so nothing is guessed for you. Enter the
                total and merchant manually below — the preview is yours to verify.
              </p>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <Label>Review details</Label>
            <button
              type="button"
              onClick={fillSample}
              className="mb-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-primary transition hover:underline"
            >
              <Wand2 className="h-3 w-3" /> Fill sample values
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <Label htmlFor="receipt-amount">Total amount</Label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-muted">
                  {currencySymbol(state.displayCurrency)}
                </span>
                <Input
                  id="receipt-amount"
                  inputMode="decimal"
                  className="pl-7 text-base font-bold"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value.replace(/[^\d.,]/g, ""));
                    setError(null);
                  }}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="receipt-merchant">Merchant</Label>
              <Input
                id="receipt-merchant"
                placeholder="e.g. Third Wave Coffee"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                maxLength={48}
              />
            </div>
            <div>
              <Label htmlFor="receipt-category">Category</Label>
              <Select
                id="receipt-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryId)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="receipt-date">Date</Label>
              <Input
                id="receipt-date"
                type="date"
                value={date}
                max={todayISO()}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(["food", "shopping", "transport"] as CategoryId[]).map((id) => (
                <button
                  key={id}
                  onClick={() => setCategory(id)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold transition",
                    category === id ? "border-primary/50 bg-primary/10 text-primary" : "border-line text-muted hover:text-ink",
                  )}
                >
                  <CategoryIcon category={id} className="h-3 w-3" />
                  {CATEGORIES.find((c) => c.id === id)?.label}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-muted">
            <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
            On save this becomes a normal expense: +10 XP and budget updates.
          </p>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      {preview ? <motion.div layout className="sm:hidden" /> : null}
    </Modal>
  );
}
