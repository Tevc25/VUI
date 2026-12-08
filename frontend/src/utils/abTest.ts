// A/B test: assigns the user to variant A or B and reports it to Microsoft Clarity.
// The variant comes from the link (?v=a / ?v=b), otherwise it is assigned randomly; it is then kept for the browser.
export type Variant = 'A' | 'B';

const STORAGE_KEY = 'omr_ab_variant';

const clarity = (...args: unknown[]) => {
  const w = window as any;
  if (typeof w.clarity === 'function') w.clarity(...args);
};

export const getVariant = (): Variant => {
  const fromUrl = new URLSearchParams(window.location.search).get('v')?.toUpperCase();
  if (fromUrl === 'A' || fromUrl === 'B') {
    try { localStorage.setItem(STORAGE_KEY, fromUrl); } catch {}
    return fromUrl;
  }
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'A' || stored === 'B') return stored;
    const assigned: Variant = Math.random() < 0.5 ? 'A' : 'B';
    localStorage.setItem(STORAGE_KEY, assigned);
    return assigned;
  } catch {
    return 'A';
  }
};

// called once on startup: tags the Clarity session so recordings, heatmaps and events can be filtered per variant
export const initAbTest = () => {
  const variant = getVariant();
  clarity('set', 'razlicica', variant);
  clarity('upgrade', 'ab-test');
  return variant;
};

// custom Clarity event, e.g. when the user reaches the goal of a test task
export const trackEvent = (name: string) => {
  clarity('event', name);
};

export const susUrl = (variant: Variant = getVariant()): string | undefined =>
  (variant === 'B' ? import.meta.env.VITE_SUS_URL_B : import.meta.env.VITE_SUS_URL_A) || undefined;
