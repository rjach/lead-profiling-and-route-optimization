"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { OFFICE_CURRENCY } from "@/lib/config";
import type { SaleInput, SaleOutcome, SaleView } from "@/server/types";
import { describeSale, SALE_OUTCOMES } from "./outcomes";

const BUTTON_SIZE = "h-11 sm:h-9";
const SMALL_BUTTON_SIZE = "h-11 sm:h-7";
const CONTACT_NAME_MAX_LENGTH = 80;
/** Matches the server's cap, so a stray extra digit is caught before sending. */
const ORDER_VALUE_MAX = 100_000_000;

const CHIP_OPTIONS = SALE_OUTCOMES.map(({ outcome, label }) => ({ value: outcome, label }));

/**
 * Reads a typed amount. Reps type "12,500" or "12500.50"; separators are allowed, letters are not.
 *
 * @returns The amount, null when left empty, or an error to show under the field
 */
export function parseOrderValue(text: string): { value: number | null } | { error: string } {
  const clean = text.replace(/[,\s]/g, "");
  if (clean === "") return { value: null };
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return { error: "Enter the amount in numbers, such as 12500." };
  const value = Number(clean);
  if (value <= 0) return { error: "Enter an amount above zero, or leave it empty." };
  if (value > ORDER_VALUE_MAX) return { error: "That amount looks too large. Check the number." };
  return { value };
}

interface SaleFormProps {
  leadName: string;
  initial: { outcome: SaleOutcome; orderValue: number | null; contactName: string | null };
  canClear: boolean;
  onSave: (sale: SaleInput | null) => void;
  onCancel: () => void;
}

function SaleForm({ leadName, initial, canClear, onSave, onCancel }: SaleFormProps) {
  const [outcome, setOutcome] = React.useState<SaleOutcome>(initial.outcome);
  const [valueError, setValueError] = React.useState<string | null>(null);
  const labelId = React.useId();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const contactName = String(form.get("contactName") ?? "").trim() || null;
    if (outcome !== "ORDER_PLACED") return onSave({ outcome, contactName });
    const parsed = parseOrderValue(String(form.get("orderValue") ?? ""));
    if ("error" in parsed) return setValueError(parsed.error);
    onSave({ outcome, orderValue: parsed.value, contactName });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 pt-2" noValidate>
      <div className="flex flex-col gap-1.5">
        <span id={labelId} className="text-small font-medium text-fg">
          How did {leadName} go?
        </span>
        <ChoiceChips aria-labelledby={labelId} value={outcome} onValueChange={setOutcome} options={CHIP_OPTIONS} />
      </div>
      {outcome === "ORDER_PLACED" ? (
        <Field label="Order value" optional error={valueError}>
          <Input
            name="orderValue"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={initial.orderValue ?? ""}
            placeholder="12500"
            leading={<span className="font-mono text-small">{OFFICE_CURRENCY}</span>}
            className="pl-12 font-mono tabular"
            onChange={() => setValueError(null)}
          />
        </Field>
      ) : null}
      <Field label="Spoke to" optional>
        <Input
          name="contactName"
          autoComplete="off"
          maxLength={CONTACT_NAME_MAX_LENGTH}
          defaultValue={initial.contactName ?? ""}
          placeholder="Ram Shrestha, owner"
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" className={BUTTON_SIZE}>
          Save result
        </Button>
        <Button variant="ghost" className={BUTTON_SIZE} onClick={onCancel}>
          Cancel
        </Button>
        {canClear ? (
          <Button variant="danger-ghost" className={`${BUTTON_SIZE} ml-auto`} onClick={() => onSave(null)}>
            Remove result
          </Button>
        ) : null}
      </div>
    </form>
  );
}

interface SaleResultProps {
  leadName: string;
  sale: SaleView | null;
  /** True while a rep has notifications off: the result is a visit record too. */
  disabled: boolean;
  onSave: (sale: SaleInput | null) => void;
}

/**
 * How far a visit got toward a sale. Picking a chip opens the form on that choice, so an order
 * goes straight to its value; a saved result reads as one line with a way to edit it.
 */
export function SaleResult({ leadName, sale, disabled, onSave }: SaleResultProps) {
  const [draft, setDraft] = React.useState<SaleOutcome | null>(null);
  const [isEditing, setIsEditing] = React.useState(false);
  const promptId = React.useId();

  const close = () => {
    setDraft(null);
    setIsEditing(false);
  };
  const save = (next: SaleInput | null) => {
    onSave(next);
    close();
  };

  if (draft !== null || isEditing) {
    const initial = sale ?? { outcome: draft ?? "INTERESTED", orderValue: null, contactName: null };
    return (
      <SaleForm
        leadName={leadName}
        initial={draft !== null ? { ...initial, outcome: draft } : initial}
        canClear={sale !== null}
        onSave={save}
        onCancel={close}
      />
    );
  }

  if (sale) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 pt-1">
        <p className="text-body font-medium text-fg">{describeSale(sale)}</p>
        <Button
          size="sm"
          variant="ghost"
          className={SMALL_BUTTON_SIZE}
          disabled={disabled}
          onClick={() => setIsEditing(true)}
        >
          Edit result
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 pt-2">
      <span id={promptId} className="text-small text-fg-2">
        How did it go?
      </span>
      <ChoiceChips
        aria-labelledby={promptId}
        value={null}
        disabled={disabled}
        onValueChange={setDraft}
        options={CHIP_OPTIONS}
      />
    </div>
  );
}
