// Microsoft Clarity (posnetki sej, toplotni zemljevidi) – naloži se samo, če je nastavljen VITE_CLARITY_ID
export const initClarity = () => {
  const id = import.meta.env.VITE_CLARITY_ID;
  if (!id || typeof window === 'undefined') return;

  const w = window as any;
  w.clarity =
    w.clarity ||
    function (...args: unknown[]) {
      (w.clarity.q = w.clarity.q || []).push(args);
    };

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.clarity.ms/tag/${id}`;
  document.head.appendChild(script);
};
