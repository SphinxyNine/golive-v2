export interface SelectorCategory {
  id: string;
  packageIds: readonly string[];
  defaultPackageId: string;
}
export interface SelectorState {
  activeCategoryId: string;
  selections: Record<string, { packageId: string; expanded: boolean }>;
}
export type SelectorAction =
  | { type: 'category'; categoryId: string }
  | { type: 'package'; categoryId: string; packageId: string; mode: 'open' | 'toggle' | 'collapse' };

export function createSelectorState(categories: readonly SelectorCategory[]): SelectorState {
  return {
    activeCategoryId: categories[0]?.id ?? '',
    selections: Object.fromEntries(categories.map((category) => [category.id, { packageId: category.defaultPackageId, expanded: false }])),
  };
}

export function reduceSelectorState(state: SelectorState, action: SelectorAction, categories: readonly SelectorCategory[]): SelectorState {
  const category = categories.find((item) => item.id === action.categoryId);
  if (!category) return state;
  if (action.type === 'category') return { ...state, activeCategoryId: category.id };
  if (!category.packageIds.includes(action.packageId)) return state;
  const current = state.selections[category.id];
  const alreadyOpen = current?.packageId === action.packageId && current.expanded;
  const expanded = action.mode === 'open' || (action.mode === 'toggle' && !alreadyOpen);
  return { ...state, selections: { ...state.selections, [category.id]: { packageId: action.packageId, expanded } } };
}

export function getPackageColumns(width: number): number {
  return width <= 768 ? 1 : width <= 1100 ? 2 : 3;
}

export function getPackageRowEnd(index: number, count: number, columns: number): number {
  return Math.min(Math.floor(index / columns) * columns + columns - 1, count - 1);
}

export function getNextTabIndex(index: number, key: string, count: number): number | undefined {
  if (key === 'ArrowRight') return (index + 1) % count;
  if (key === 'ArrowLeft') return (index - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return undefined;
}
