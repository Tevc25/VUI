// Link to the SUS questionnaire (1ka) – each A/B variant has its own survey so the answers are collected separately.
import { susUrl, trackEvent } from 'src/utils/abTest';

const SusButton = () => {
  const url = susUrl();
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackEvent('sus_odprt')}
      className="fixed bottom-5 left-5 z-30 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-primaryemphasis focus:outline-none focus:ring-4 focus:ring-primary/40"
    >
      Ocenite uporabnost aplikacije
    </a>
  );
};

export default SusButton;
