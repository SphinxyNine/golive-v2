const destination = 'G-VFQZX78XFW';
type EventName = 'inquiry_start' | 'generate_lead' | 'catalogue_request' | 'portfolio_request'
  | 'liv_open' | 'liv_message_sent' | 'view_packages' | 'select_package' | 'portfolio_click' | 'email_click';
type TagWindow = Window & { dataLayer: IArguments[]; gtag: (...args: unknown[]) => void };

let frame: HTMLIFrameElement | undefined;
let queue: IArguments[] = [];
let pageViewed = false;
function gtag(..._args: unknown[]) {
  queue.push(arguments);
}

export function track(event: EventName, packageId?: string) {
  if (!frame) return;
  const params = packageId ? { package_id: packageId } : {};
  gtag('event', event, { send_to: destination, ...params });
}

export function setAnalytics(enabled: boolean) {
  if (location.origin !== 'https://golivedigital.co') return;
  if (!enabled) {
    if (frame?.contentWindow) Reflect.set(frame.contentWindow, 'ga-disable-' + destination, true);
    frame?.remove();
    frame = undefined;
    queue = [];
    for (const name of ['_ga', '_ga_' + destination.slice(2)]) {
      if (!document.cookie.includes(name + '=')) continue;
      document.cookie = name + '=; Max-Age=0; Path=/; Domain=golivedigital.co';
      document.cookie = name + '=; Max-Age=0; Path=/';
    }
    return;
  }
  const page = document.querySelector<HTMLLinkElement>('link[rel=canonical]');
  if (frame || !page) return;

  // The supplied container already configures GA4 and sends one page view.
  gtag('consent', 'default', {
    analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
  });
  gtag('consent', 'update', { analytics_storage: 'granted' });
  gtag('set', {
    page_location: page.href, page_title: document.title,
    page_referrer: document.referrer ? new URL(document.referrer).origin : '',
    send_page_view: !pageViewed,
    allow_google_signals: false, allow_ad_personalization_signals: false,
  });
  gtag('js', new Date());
  const host = document.createElement('iframe');
  host.title = 'GoLive analytics';
  host.referrerPolicy = 'no-referrer';
  host.tabIndex = -1;
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;inset:0;width:1px;height:1px;border:0;visibility:hidden';
  host.src = '/analytics/';
  host.onload = () => {
    if (frame !== host || !host.contentDocument) return;
    const win = host.contentWindow as TagWindow;
    win.dataLayer = queue;
    win.gtag = gtag;
    const script = host.contentDocument.createElement('script');
    script.async = true;
    script.onload = () => { pageViewed = true; };
    script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-PGRH6B4C';
    host.contentDocument.head.append(script);
  };
  frame = host;
  document.body.append(host);
}
