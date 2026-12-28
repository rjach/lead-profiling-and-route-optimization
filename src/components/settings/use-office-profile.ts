"use client";

import * as React from "react";
import { MAX_PRODUCT_LINES, findCategory, type OfficeType } from "@/lib/leads/catalog";
import { defaultTargets, type ProfileSuggestion } from "@/lib/leads/office-profile";
import type { OfficeProfileView } from "@/server/types";

export type ProfileDraft = {
  officeTypes: OfficeType[];
  /** Product line ids: catalog ids, or ids like "CUSTOM:school bags" for lines the admin typed. */
  categories: string[];
  targets: string[];
};

/** Which parts the admin has chosen by hand. A part that was only guessed can still be re-guessed. */
type Touched = { officeTypes: boolean; categories: boolean; targets: boolean };

type State = { draft: ProfileDraft; touched: Touched };

const NOTHING_TOUCHED: Touched = { officeTypes: false, categories: false, targets: false };
const EVERYTHING_TOUCHED: Touched = { officeTypes: true, categories: true, targets: true };

function initialState(saved: OfficeProfileView | null): State {
  return saved
    ? {
        draft: { officeTypes: [...saved.officeTypes], categories: [...saved.categories], targets: [...saved.targets] },
        touched: EVERYTHING_TOUCHED,
      }
    : { draft: { officeTypes: [], categories: [], targets: [] }, touched: NOTHING_TOUCHED };
}

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((each) => b.includes(each));

/** True when two drafts would save the same profile, whatever order things were picked in. */
export function sameProfile(a: ProfileDraft, b: ProfileDraft): boolean {
  return sameSet(a.officeTypes, b.officeTypes) && sameSet(a.categories, b.categories) && sameSet(a.targets, b.targets);
}

const ownLabels = (categoryId: string) => findCategory(categoryId)?.targets.map((target) => target.label) ?? [];

/** Every line's business types picked again for the office kinds, as when nothing was ticked by hand. */
function retick(categories: readonly string[], officeTypes: readonly OfficeType[]): string[] {
  return categories.flatMap((id) => defaultTargets(id, officeTypes));
}

/**
 * The office form's choice of office kinds, product lines and business types to find.
 *
 * Adding a product line ticks the business types of that line that usually fit the office, and the
 * admin can tick or untick any of them. Removing a line drops its business types. Anything the admin
 * chose by hand is kept when a new place is picked or the office kinds change; only what was guessed
 * is guessed again.
 *
 * @param saved - What the team has saved, or null for a team that has not chosen yet
 */
export function useOfficeProfile(saved: OfficeProfileView | null) {
  const [state, setState] = React.useState<State>(() => initialState(saved));

  const setOfficeTypes = React.useCallback((update: (current: OfficeType[]) => OfficeType[]) => {
    setState(({ draft, touched }) => {
      const officeTypes = update(draft.officeTypes);
      const targets = touched.targets ? draft.targets : retick(draft.categories, officeTypes);
      return { draft: { ...draft, officeTypes, targets }, touched: { ...touched, officeTypes: true } };
    });
  }, []);

  const addOfficeType = React.useCallback(
    (officeType: OfficeType) => setOfficeTypes((current) => (current.includes(officeType) ? current : [...current, officeType])),
    [setOfficeTypes],
  );

  const removeOfficeType = React.useCallback(
    (officeType: OfficeType) => setOfficeTypes((current) => current.filter((each) => each !== officeType)),
    [setOfficeTypes],
  );

  const addCategory = React.useCallback((category: string) => {
    setState(({ draft, touched }) => {
      if (draft.categories.includes(category) || draft.categories.length >= MAX_PRODUCT_LINES) return { draft, touched };
      return {
        draft: {
          ...draft,
          categories: [...draft.categories, category],
          targets: [...draft.targets, ...defaultTargets(category, draft.officeTypes)],
        },
        touched: { ...touched, categories: true },
      };
    });
  }, []);

  const removeCategory = React.useCallback((category: string) => {
    setState(({ draft, touched }) => {
      const dropped = new Set(ownLabels(category));
      return {
        draft: {
          ...draft,
          categories: draft.categories.filter((each) => each !== category),
          targets: draft.targets.filter((label) => !dropped.has(label)),
        },
        touched: { ...touched, categories: true },
      };
    });
  }, []);

  const toggleTarget = React.useCallback((label: string, checked: boolean) => {
    setState(({ draft, touched }) => ({
      draft: {
        ...draft,
        targets: checked ? [...new Set([...draft.targets, label])] : draft.targets.filter((each) => each !== label),
      },
      touched: { ...touched, targets: true },
    }));
  }, []);

  /** Fills in what Google's listing points to, leaving every part the admin chose alone. */
  const applySuggestion = React.useCallback((suggestion: ProfileSuggestion) => {
    setState(({ draft, touched }) => {
      const officeTypes = touched.officeTypes || !suggestion.officeType ? draft.officeTypes : [suggestion.officeType];
      // Only the best guess is filled in. The others are offered as "Suggested" when adding a line.
      const best = suggestion.categories[0];
      const categories = touched.categories || !best ? draft.categories : [best];
      const keepTargets = touched.targets && sameSet(categories, draft.categories);
      const targets = keepTargets ? draft.targets : retick(categories, officeTypes);
      return { draft: { officeTypes, categories, targets }, touched: { ...touched, targets: keepTargets } };
    });
  }, []);

  return {
    draft: state.draft,
    addOfficeType,
    removeOfficeType,
    addCategory,
    removeCategory,
    toggleTarget,
    applySuggestion,
  };
}
