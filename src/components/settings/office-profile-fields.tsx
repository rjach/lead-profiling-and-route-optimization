"use client";

import * as React from "react";
import { Info } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { TagPicker, type TagPickerCustom, type TagPickerOption } from "@/components/ui/tag-picker";
import {
  CUSTOM_LINE_MAX_LENGTH,
  CUSTOM_LINE_MIN_LENGTH,
  MAX_OFFICE_TYPES,
  MAX_PRODUCT_LINES,
  OFFICE_TYPES,
  customLineId,
  customOfficeTypeId,
  findCategory,
  isCustomLine,
  isCustomOfficeType,
  officeTypeLabel,
  selectableCategories,
  type CategoryDef,
  type OfficeType,
} from "@/lib/leads/catalog";
import type { AreaCount } from "@/lib/leads/area-check";
import type { ProfileSuggestion } from "@/lib/leads/office-profile";
import type { ProfileDraft } from "./use-office-profile";

export type ProfileErrors = Partial<Record<"officeTypes" | "categories" | "targets", string>>;

const SUGGESTED = "Suggested";
const YOUR_OWN = "Your own";

interface GroupFieldProps {
  label: string;
  helper?: React.ReactNode;
  error?: string;
  children: (ids: { labelId: string; describedBy: string | undefined }) => React.ReactNode;
}

/**
 * A labelled group of choices. A group has no single control for a label to point at, so the label
 * names the group and the helper or error describes it.
 */
function GroupField({ label, helper, error, children }: GroupFieldProps) {
  const id = React.useId();
  const labelId = `${id}-label`;
  const messageId = `${id}-message`;
  const hasMessage = Boolean(error || helper);
  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-small font-medium text-fg">
        {label}
      </span>
      {children({ labelId, describedBy: hasMessage ? messageId : undefined })}
      {error ? (
        <p id={messageId} role="alert" className="text-caption text-danger-text">
          {error}
        </p>
      ) : helper ? (
        <p id={messageId} className="text-caption text-fg-3">
          {helper}
        </p>
      ) : null}
    </div>
  );
}

/** What Google's listing told us, in one line, so the admin sees where the pre-filled choices came from. */
function SuggestionNote({ suggestion }: { suggestion: ProfileSuggestion }) {
  const guessed = suggestion.officeType !== null || suggestion.categories.length > 0;
  const listedAs = suggestion.googleLabel ? `Google Maps lists this place as ${suggestion.googleLabel.toLowerCase()}. ` : "";
  const message = guessed
    ? `${listedAs}We filled in what looks right. Remove anything that is off and add what is missing.`
    : `${listedAs}Google does not say what it sells, so add it below.`;
  return (
    <p role="status" className="flex items-start gap-2 text-small text-fg-2">
      <Info className="mt-0.5 size-4 shrink-0 text-fg-3" aria-hidden />
      {message}
    </p>
  );
}

/** What Google Maps said about one business type near the office, in the hint under its checkbox. */
function FoundNote({ count, checking, radiusKm }: { count: AreaCount | undefined; checking: boolean; radiusKm: number | null }) {
  if (count === undefined) {
    return checking ? <span className="block text-fg-3">Checking Google Maps...</span> : null;
  }
  const within = radiusKm ? ` within ${radiusKm} km` : " nearby";
  const text =
    count.count === 0
      ? `Google Maps lists none${within}`
      : `Google Maps lists ${count.count}${count.capped ? "+" : ""} ${count.count === 1 ? "business" : "businesses"}${within}`;
  return <span className={count.count === 0 ? "block text-warning-text" : "block text-success-text"}>{text}</span>;
}

interface LineTargetsProps {
  line: CategoryDef;
  draft: ProfileDraft;
  found: Record<string, AreaCount> | null;
  checking: boolean;
  radiusKm: number | null;
  invalid: boolean;
  disabled?: boolean;
  onTarget: (label: string, checked: boolean) => void;
}

/** The business types of one product line, under the line's name. */
function LineTargets({ line, draft, found, checking, radiusKm, invalid, disabled, onTarget }: LineTargetsProps) {
  const headingId = React.useId();
  const ticked = line.targets.filter((target) => draft.targets.includes(target.label)).length;
  return (
    <div role="group" aria-labelledby={headingId} className="flex flex-col gap-2.5">
      <p id={headingId} className="flex items-baseline gap-2 text-small font-medium text-fg-2">
        {line.label}
        {ticked === 0 ? <span className="text-caption font-normal text-warning-text">Tick at least one</span> : null}
      </p>
      {line.targets.map((target) => (
        <Checkbox
          key={target.label}
          label={target.title}
          description={
            <>
              {target.hint}
              <FoundNote count={found?.[target.label]} checking={checking} radiusKm={radiusKm} />
            </>
          }
          checked={draft.targets.includes(target.label)}
          onCheckedChange={(checked) => onTarget(target.label, checked)}
          disabled={disabled}
          invalid={invalid && ticked === 0}
        />
      ))}
    </div>
  );
}

interface OfficeProfileFieldsProps {
  draft: ProfileDraft;
  /** Null until a place has been picked, or when the office came from this device's position. */
  suggestion: ProfileSuggestion | null;
  errors: ProfileErrors;
  disabled?: boolean;
  /** What Google Maps lists near the office for each business type. Null while checking or unchecked. */
  found: Record<string, AreaCount> | null;
  checking: boolean;
  radiusKm: number | null;
  onAddOfficeType: (officeType: OfficeType) => void;
  onRemoveOfficeType: (officeType: OfficeType) => void;
  onAddCategory: (category: string) => void;
  onRemoveCategory: (category: string) => void;
  onTarget: (label: string, checked: boolean) => void;
}

const tagFor = (id: string, suggested: readonly string[]) => (suggested.includes(id) ? SUGGESTED : undefined);

/** A typed name that matches a built-in kind, like "wholesale", picks that kind instead. */
function officeTypeNamed(text: string): OfficeType | null {
  const wanted = text.trim().toLowerCase();
  return OFFICE_TYPES.find((type) => type.label.toLowerCase() === wanted)?.id ?? customOfficeTypeId(text);
}

/** A typed name that matches a catalog line, like "shoes and footwear", picks that line instead. */
function catalogLineNamed(text: string): string | null {
  const wanted = text.trim().toLowerCase();
  return selectableCategories().find((line) => line.label.toLowerCase() === wanted)?.id ?? null;
}

/**
 * What the office does, in the order an admin thinks of it: the kinds of office, what it sells, and
 * which businesses to look for. Each list of business types belongs to a product line, so a shoe office
 * is only ever offered shoe-related business types, and those lists are all the lead search runs.
 */
export function OfficeProfileFields({
  draft,
  suggestion,
  errors,
  disabled,
  found,
  checking,
  radiusKm,
  onAddOfficeType,
  onRemoveOfficeType,
  onAddCategory,
  onRemoveCategory,
  onTarget,
}: OfficeProfileFieldsProps) {
  const suggestedType = suggestion?.officeType ? [suggestion.officeType] : [];
  const suggestedLines = suggestion?.categories ?? [];

  const typeSelected: TagPickerOption<OfficeType>[] = draft.officeTypes.map((id) => ({
    value: id,
    label: officeTypeLabel(id),
    tag: isCustomOfficeType(id) ? YOUR_OWN : undefined,
  }));
  const typeOptions: TagPickerOption<OfficeType>[] = OFFICE_TYPES.filter((type) => !draft.officeTypes.includes(type.id)).map(
    (type) => ({ value: type.id, label: type.label, tag: tagFor(type.id, suggestedType) }),
  );

  const lines = draft.categories.map(findCategory).filter((line): line is CategoryDef => line !== undefined);
  const lineSelected: TagPickerOption[] = lines.map((line) => ({
    value: line.id,
    label: line.label,
    tag: isCustomLine(line.id) ? YOUR_OWN : undefined,
  }));
  // Suggested lines first, so the likely ones are at the top of the list.
  const lineOptions: TagPickerOption[] = selectableCategories()
    .filter((line) => !draft.categories.includes(line.id))
    .map((line) => ({ value: line.id, label: line.label, tag: tagFor(line.id, suggestedLines) }))
    .sort((a, b) => Number(Boolean(b.tag)) - Number(Boolean(a.tag)));

  const customType: TagPickerCustom = {
    label: "Or type your own",
    placeholder: "Franchise",
    validate: (text) => {
      const id = officeTypeNamed(text);
      if (!id) return `Use ${CUSTOM_LINE_MIN_LENGTH} to ${CUSTOM_LINE_MAX_LENGTH} letters or numbers, like Franchise.`;
      if (draft.officeTypes.includes(id)) return "That kind of office is already added.";
      return null;
    },
    onCreate: (text) => {
      const id = officeTypeNamed(text);
      if (id) onAddOfficeType(id);
    },
  };

  const customLine: TagPickerCustom = {
    label: "Or type your own",
    placeholder: "School bags",
    validate: (text) => {
      const id = catalogLineNamed(text) ?? customLineId(text);
      if (!id) return `Use ${CUSTOM_LINE_MIN_LENGTH} to ${CUSTOM_LINE_MAX_LENGTH} letters or numbers, like School bags.`;
      if (draft.categories.includes(id)) return "That product line is already added.";
      return null;
    },
    onCreate: (text) => {
      const id = catalogLineNamed(text) ?? customLineId(text);
      if (id) onAddCategory(id);
    },
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h3 className="text-title font-semibold text-fg">What you sell</h3>
        <p className="max-w-prose text-small text-fg-2">
          Rounds searches Google Maps only for businesses that buy these, and scores every lead by them, so your
          leads stay relevant.
        </p>
      </div>
      {suggestion ? <SuggestionNote suggestion={suggestion} /> : null}
      <GroupField
        label="Kind of office"
        error={errors.officeTypes}
        helper={`Add every kind that fits, up to ${MAX_OFFICE_TYPES}. Type your own when the list does not have it.`}
      >
        {({ labelId, describedBy }) => (
          <TagPicker
            aria-labelledby={labelId}
            aria-describedby={describedBy}
            selected={typeSelected}
            options={typeOptions}
            onAdd={onAddOfficeType}
            onRemove={onRemoveOfficeType}
            addLabel="Add kind"
            custom={customType}
            max={MAX_OFFICE_TYPES}
            emptyText="None added yet."
            invalid={Boolean(errors.officeTypes)}
            disabled={disabled}
          />
        )}
      </GroupField>
      <GroupField
        label="Product lines"
        error={errors.categories}
        helper={`Add up to ${MAX_PRODUCT_LINES}. Type your own when the list does not have it.`}
      >
        {({ labelId, describedBy }) => (
          <TagPicker
            aria-labelledby={labelId}
            aria-describedby={describedBy}
            selected={lineSelected}
            options={lineOptions}
            onAdd={onAddCategory}
            onRemove={onRemoveCategory}
            addLabel="Add product line"
            custom={customLine}
            max={MAX_PRODUCT_LINES}
            emptyText="None added yet."
            invalid={Boolean(errors.categories)}
            disabled={disabled}
          />
        )}
      </GroupField>
      <GroupField
        label="Businesses to find"
        error={errors.targets}
        helper={lines.length > 0 ? "Tick the ones that buy what you sell. Leads come only from these." : undefined}
      >
        {() =>
          lines.length > 0 ? (
            <div className="flex flex-col gap-6">
              {lines.map((line) => (
                <LineTargets
                  key={line.id}
                  line={line}
                  draft={draft}
                  found={found}
                  checking={checking}
                  radiusKm={radiusKm}
                  invalid={Boolean(errors.targets)}
                  disabled={disabled}
                  onTarget={onTarget}
                />
              ))}
            </div>
          ) : (
            <p className="text-small text-fg-3">Add a product line to see the businesses Rounds can find for it.</p>
          )
        }
      </GroupField>
    </div>
  );
}
