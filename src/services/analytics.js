const DEFAULT_GA_MEASUREMENT_ID = "G-2VCNP74RF3";
const GA_MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID || DEFAULT_GA_MEASUREMENT_ID;

function isAnalyticsEnabled() {
  return typeof window !== "undefined" && Boolean(GA_MEASUREMENT_ID);
}

function loadGtagScript() {
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(script);
}

function ensureGtag() {
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() {
    window.dataLayer.push(arguments);
  };
}

function trackPageView(route) {
  if (!window.gtag) {
    return;
  }

  window.gtag("event", "page_view", {
    page_path: route.fullPath,
    page_title: document.title,
    page_location: window.location.href
  });
}

export function trackAnalyticsEvent(eventName, params = {}) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }

  window.gtag("event", eventName, params);
}

export function setupGoogleAnalytics(router) {
  if (!isAnalyticsEnabled()) {
    return;
  }

  ensureGtag();
  loadGtagScript();

  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID, { send_page_view: false });

  router.afterEach((to) => {
    trackPageView(to);
  });

  router.isReady().then(() => {
    trackPageView(router.currentRoute.value);
  });
}
