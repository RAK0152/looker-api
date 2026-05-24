import { useEffect, useRef } from 'react';

declare global {
  interface Window { vegaEmbed?: any }
}

let vegaPromise: Promise<any> | null = null;
function loadVega(): Promise<any> {
  if (window.vegaEmbed) return Promise.resolve(window.vegaEmbed);
  if (vegaPromise) return vegaPromise;
  vegaPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/vega-embed@6';
    script.onload = () => resolve(window.vegaEmbed);
    script.onerror = () => reject(new Error('Failed to load vega-embed from CDN'));
    document.head.appendChild(script);
  });
  return vegaPromise;
}

export default function VegaChart({ spec }: { spec: any }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!spec || !ref.current) return;
    let cancelled = false;
    loadVega()
      .then((vegaEmbed) => {
        if (cancelled || !ref.current) return;
        vegaEmbed(ref.current, spec, { actions: false, theme: undefined }).catch((e: any) => {
          if (ref.current) ref.current.innerText = `Chart render error: ${e.message}`;
        });
      })
      .catch((e) => {
        if (ref.current) ref.current.innerText = `Could not load Vega: ${e.message}`;
      });
    return () => { cancelled = true; };
  }, [spec]);

  return <div ref={ref} className="vega-chart" />;
}
