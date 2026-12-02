export type NotificationType = 'success' | 'error' | 'warning' | 'info' | 'loading';
export interface NotificationOptions {
  id?: string;
  type: NotificationType;
  title: string;
  message?: string;
  /** Milliseconds; zero keeps the notification until dismissed. */
  duration?: number;
}
export interface Notification extends Omit<NotificationOptions, 'id' | 'duration'> {
  id: string;
  duration: number;
  revision: number;
}

const defaultDuration: Record<NotificationType, number> = { success: 7000, info: 7000, error: 0, warning: 0, loading: 0 };

/** One shared store; three visible notifications, with additional messages queued. */
export function createNotificationStore() {
  let sequence = 0;
  let records: Notification[] = [];
  const listeners = new Set<(items: Notification[]) => void>();
  const snapshot = () => records.slice(0, 3);
  const emit = () => listeners.forEach(listener => listener(snapshot()));
  return {
    snapshot,
    subscribe(listener: (items: Notification[]) => void) {
      listeners.add(listener);
      listener(snapshot());
      return () => { listeners.delete(listener); };
    },
    show(options: NotificationOptions) {
      let id = options.id;
      if (!id) {
        do { id = `notification-${++sequence}`; } while (records.some(item => item.id === id));
      }
      const previous = records.find(item => item.id === id);
      const duration = options.type === 'loading' ? 0 : Math.max(0, options.duration ?? defaultDuration[options.type]);
      const item: Notification = { ...options, id, duration, revision: (previous?.revision ?? 0) + 1 };
      if (previous) records = records.map(record => record.id === id ? item : record);
      else {
        records = [...records, item];
        // Bound an accidental burst without removing any visible or focused item.
        if (records.length > 20) records.splice(3, records.length - 20);
      }
      emit();
      return id;
    },
    dismiss(id: string) {
      records = records.filter(item => item.id !== id);
      emit();
    },
    clear() { records = []; emit(); },
  };
}

export type NotificationStore = ReturnType<typeof createNotificationStore>;
export const notificationStore = createNotificationStore();
type MessageOptions = Omit<NotificationOptions, 'type' | 'title'>;

/** Import from any browser-side module. Reusing an ID replaces its loading state. */
export const notify = {
  show: notificationStore.show,
  success: (title: string, options: MessageOptions = {}) => notificationStore.show({ ...options, type: 'success', title }),
  error: (title: string, options: MessageOptions = {}) => notificationStore.show({ ...options, type: 'error', title }),
  warning: (title: string, options: MessageOptions = {}) => notificationStore.show({ ...options, type: 'warning', title }),
  info: (title: string, options: MessageOptions = {}) => notificationStore.show({ ...options, type: 'info', title }),
  loading: (title: string, options: MessageOptions = {}) => notificationStore.show({ ...options, type: 'loading', title }),
  dismiss: notificationStore.dismiss,
};
