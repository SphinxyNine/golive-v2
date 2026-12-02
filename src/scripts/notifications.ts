import { notificationStore, type Notification, type NotificationStore } from '../lib/notifications.ts';

export function initNotifications(root: HTMLElement, store: NotificationStore = notificationStore) {
  if (root.dataset.notificationsReady) return;
  root.dataset.notificationsReady = 'true';
  const document = root.ownerDocument;
  const window = document.defaultView!;
  const list = root.querySelector<HTMLOListElement>('[data-notification-list]')!;
  const template = document.querySelector<HTMLTemplateElement>('[data-notification-template]')!;
  const polite = document.querySelector<HTMLElement>('[data-notification-polite]')!;
  const assertive = document.querySelector<HTMLElement>('[data-notification-assertive]')!;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  type View = { node: HTMLElement; revision: number; remaining: number; started: number; timer?: number; leaving?: number; hovered: boolean };
  const views = new Map<string, View>();
  let previousFocus: HTMLElement | null = null;
  let announcementFrame = 0;
  let pendingAnnouncements: Notification[] = [];

  function stop(view: View) {
    if (view.timer !== undefined) {
      window.clearTimeout(view.timer);
      view.remaining = Math.max(1, view.remaining - (Date.now() - view.started));
      view.timer = undefined;
    }
  }
  function start(id: string, view: View) {
    if (view.timer !== undefined || view.leaving !== undefined || view.remaining <= 0 || view.hovered || view.node.contains(document.activeElement) || document.hidden) return;
    view.started = Date.now();
    view.timer = window.setTimeout(() => { view.timer = undefined; store.dismiss(id); }, view.remaining);
  }
  function announce(items: Notification[]) {
    pendingAnnouncements.push(...items);
    if (announcementFrame) return;
    polite.textContent = '';
    assertive.textContent = '';
    announcementFrame = window.requestAnimationFrame(() => {
      announcementFrame = 0;
      const latest = new Map(pendingAnnouncements.map(item => [item.id, item]));
      const visible = store.snapshot();
      const current = [...latest.values()].filter(item => visible.some(active => active.id === item.id && active.revision === item.revision));
      pendingAnnouncements = [];
      const text = (item: Notification) => [item.title, item.message].filter(Boolean).join('. ');
      polite.textContent = current.filter(item => item.type !== 'error').map(text).join(' ');
      assertive.textContent = current.filter(item => item.type === 'error').map(text).join(' ');
    });
  }
  function returnFocus() {
    const next = [...views.values()].find(view => view.leaving === undefined)?.node.querySelector<HTMLButtonElement>('[data-notification-dismiss]');
    if (next) next.focus({ preventScroll: true });
    else if (previousFocus?.isConnected && !previousFocus.matches(':disabled')) previousFocus.focus({ preventScroll: true });
  }
  function render(items: Notification[]) {
    views.forEach((view, id) => {
      if (items.some(item => item.id === id) || view.leaving !== undefined) return;
      stop(view);
      view.node.dataset.state = 'leaving';
      view.leaving = window.setTimeout(() => {
        const focused = view.node.contains(document.activeElement);
        view.node.remove();
        views.delete(id);
        render(store.snapshot());
        if (focused) returnFocus();
      }, reduced.matches ? 0 : 180);
    });
    const announcements: Notification[] = [];
    items.forEach(item => {
      let view = views.get(item.id);
      if (!view) {
        if (views.size >= 3) return;
        const node = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
        view = { node, revision: 0, remaining: 0, started: 0, hovered: false };
        views.set(item.id, view);
        const current = view;
        node.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') { current.hovered = true; stop(current); } });
        node.addEventListener('pointerleave', () => { current.hovered = false; start(item.id, current); });
        node.addEventListener('focusin', () => stop(current));
        node.addEventListener('focusout', () => queueMicrotask(() => start(item.id, current)));
        node.querySelector<HTMLButtonElement>('[data-notification-dismiss]')!.addEventListener('click', () => store.dismiss(item.id));
        list.append(node);
      }
      if (view.revision === item.revision && view.leaving === undefined) return;
      stop(view);
      if (view.leaving !== undefined) window.clearTimeout(view.leaving);
      view.leaving = undefined;
      view.node.dataset.state = 'visible';
      view.node.dataset.type = item.type;
      view.revision = item.revision;
      view.remaining = item.duration;
      view.node.querySelector<HTMLElement>('[data-notification-title]')!.textContent = item.title;
      const message = view.node.querySelector<HTMLElement>('[data-notification-message]')!;
      message.textContent = item.message ?? '';
      message.hidden = !item.message;
      const icon = document.querySelector<HTMLTemplateElement>(`[data-notification-icon-template="${item.type}"]`)!;
      view.node.querySelector('[data-notification-icon]')!.replaceChildren(icon.content.cloneNode(true));
      view.node.querySelector<HTMLButtonElement>('[data-notification-dismiss]')!.setAttribute('aria-label', `Dismiss notification: ${item.title}`);
      start(item.id, view);
      announcements.push(item);
    });
    root.hidden = views.size === 0;
    if (announcements.length) announce(announcements);
  }
  root.addEventListener('focusin', event => {
    const previous = (event as FocusEvent).relatedTarget as HTMLElement | null;
    if (previous && !root.contains(previous)) previousFocus = previous;
  });
  document.addEventListener('visibilitychange', () => views.forEach((view, id) => document.hidden ? stop(view) : start(id, view)));
  store.subscribe(render);
}
