import {
  createSelectorState, reduceSelectorState, getPackageColumns, getPackageRowEnd, getNextTabIndex,
  type SelectorCategory,
} from '../lib/package-selector-state';

export function initPackageSelector(root: HTMLElement) {
  if (root.dataset.selectorReady) return;
  root.dataset.selectorReady = 'true';
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-package-tab]'));
  const categories = Array.from(root.querySelectorAll<HTMLElement>('[data-package-category]'));
  const config: SelectorCategory[] = categories.map((category) => ({
    id: category.dataset.packageCategory!,
    packageIds: Array.from(category.querySelectorAll<HTMLElement>('[data-package-card]')).map((card) => card.dataset.packageCard!),
    defaultPackageId: category.dataset.defaultPackage!,
  }));
  let state = createSelectorState(config);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const closeTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

  function setPanelExpanded(panel: HTMLElement, expanded: boolean, animate: boolean) {
    const pending = closeTimers.get(panel);
    if (pending !== undefined) clearTimeout(pending);
    closeTimers.delete(panel);
    const wasExpanded = !panel.hidden && panel.dataset.expanded === 'true';
    panel.inert = !expanded;
    panel.setAttribute('aria-hidden', String(!expanded));
    if (expanded) {
      const wasHidden = panel.hidden;
      panel.hidden = false;
      if (animate && wasHidden && !reducedMotion.matches) {
        panel.dataset.expanded = 'false';
        panel.getBoundingClientRect();
        requestAnimationFrame(() => {
          if (!panel.hidden && !panel.inert) panel.dataset.expanded = 'true';
        });
      } else panel.dataset.expanded = 'true';
    } else {
      panel.dataset.expanded = 'false';
      if (animate && wasExpanded && !reducedMotion.matches) {
        closeTimers.set(panel, setTimeout(() => {
          panel.hidden = true;
          closeTimers.delete(panel);
        }, 240));
      } else panel.hidden = true;
    }
  }

  function placePanel(category: HTMLElement) {
    const selection = state.selections[category.dataset.packageCategory!];
    const cards = Array.from(category.querySelectorAll<HTMLElement>('[data-package-card]'));
    const index = cards.findIndex((card) => card.dataset.packageCard === selection?.packageId);
    const panel = category.querySelector<HTMLElement>('[data-package-details="' + selection?.packageId + '"]');
    if (index < 0 || !panel) return;
    const end = getPackageRowEnd(index, cards.length, getPackageColumns(window.innerWidth));
    if (cards[end].nextElementSibling !== panel) {
      const focused = panel.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
      cards[end].after(panel);
      focused?.focus({ preventScroll: true });
    }
  }

  function renderCategory(category: HTMLElement, animate = false) {
    const selection = state.selections[category.dataset.packageCategory!];
    if (!selection) return;
    placePanel(category);
    category.querySelectorAll<HTMLButtonElement>('[data-package-open], [data-package-toggle], [data-package-collapse]').forEach((button) => {
      const id = button.dataset.packageOpen ?? button.dataset.packageToggle ?? button.dataset.packageCollapse;
      const expanded = id === selection.packageId && selection.expanded;
      button.setAttribute('aria-expanded', String(expanded));
      if (button.dataset.packageToggle) {
        const name = category.querySelector<HTMLElement>('[data-package-card="' + id + '"] h4')?.textContent ?? '';
        button.setAttribute('aria-label', (expanded ? 'Hide' : 'View') + ' full plan details for ' + name);
        const label = button.querySelector<HTMLElement>('[data-toggle-label]');
        const icon = button.querySelector<HTMLImageElement>('[data-toggle-icon]');
        if (label) label.textContent = expanded ? 'Hide full plan details' : 'View full plan details';
        const src = expanded ? icon?.dataset.openSrc : icon?.dataset.closedSrc;
        if (icon && src) icon.src = src;
      }
    });
    category.querySelectorAll<HTMLElement>('[data-package-details]').forEach((panel) => {
      const selected = panel.dataset.packageDetails === selection.packageId;
      const expanded = selected && selection.expanded;
      if (!expanded && panel.contains(document.activeElement)) {
        category.querySelector<HTMLButtonElement>('[data-package-toggle="' + panel.dataset.packageDetails + '"]')?.focus({ preventScroll: true });
      }
      setPanelExpanded(panel, expanded, animate && selected);
    });
  }

  function activateCategory(id: string, focus = false) {
    state = reduceSelectorState(state, { type: 'category', categoryId: id }, config);
    root.dataset.activeCategory = state.activeCategoryId;
    tabs.forEach((tab) => {
      const selected = tab.dataset.packageTab === state.activeCategoryId;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) {
        tab.focus({ preventScroll: true });
        tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    });
    categories.forEach((category) => {
      category.hidden = category.dataset.packageCategory !== state.activeCategoryId;
      category.inert = category.hidden;
      if (!category.hidden) renderCategory(category);
    });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateCategory(tab.dataset.packageTab!));
    tab.addEventListener('keydown', (event) => {
      const next = getNextTabIndex(index, event.key, tabs.length);
      if (next !== undefined) {
        event.preventDefault();
        activateCategory(tabs[next].dataset.packageTab!, true);
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activateCategory(tab.dataset.packageTab!);
      }
    });
  });

  root.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('[data-package-open], [data-package-toggle], [data-package-collapse]');
    const category = button?.closest<HTMLElement>('[data-package-category]');
    if (!button || !category) return;
    const id = button.dataset.packageOpen ?? button.dataset.packageToggle ?? button.dataset.packageCollapse;
    if (!id) return;
    const mode = button.dataset.packageOpen ? 'open' : button.dataset.packageToggle ? 'toggle' : 'collapse';
    state = reduceSelectorState(state, { type: 'package', categoryId: category.dataset.packageCategory!, packageId: id, mode }, config);
    renderCategory(category, true);
    if (state.selections[category.dataset.packageCategory!].expanded) {
      const panel = category.querySelector<HTMLElement>('[data-package-details="' + id + '"]');
      requestAnimationFrame(() => {
        if (!panel || panel.hidden || panel.inert) return;
        const bounds = panel.getBoundingClientRect();
        if (bounds.top < 0 || bounds.top > window.innerHeight * .75) {
          panel.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
        }
      });
    }
  });

  const rearrange = () => {
    const category = categories.find((item) => item.dataset.packageCategory === state.activeCategoryId);
    if (category) placePanel(category);
  };
  window.matchMedia('(max-width: 1100px)').addEventListener('change', rearrange);
  window.matchMedia('(max-width: 768px)').addEventListener('change', rearrange);
  activateCategory(state.activeCategoryId);
}
