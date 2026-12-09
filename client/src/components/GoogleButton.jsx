import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

const GIS_SRC = 'https://accounts.google.com/gsi/client';
let gisLoader = null;

function loadGisScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!gisLoader) {
    gisLoader = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisLoader = null; // allow a retry on next mount
        reject(new Error('Failed to load Google sign-in.'));
      };
      document.head.appendChild(script);
    });
  }
  return gisLoader;
}

export default function GoogleButton({ onCredential, disabled = false }) {
  const holder = useRef(null);
  const credentialHandler = useRef(onCredential);
  const [state, setState] = useState('loading');

  useEffect(() => {
    credentialHandler.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const config = await api.authConfig();
        if (cancelled) return;

        // Not configured on the server: show nothing rather than a dead button.
        if (!config?.google?.enabled || !config.google.clientId) {
          setState('unconfigured');
          return;
        }

        await loadGisScript();
        if (cancelled || !window.google?.accounts?.id || !holder.current) {
          if (!cancelled) setState('error');
          return;
        }

        window.google.accounts.id.initialize({
          client_id: config.google.clientId,
          callback: (response) => {
            if (response?.credential) credentialHandler.current(response.credential);
          },
        });

        window.google.accounts.id.renderButton(holder.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'left',
          width: Math.min(Math.round(holder.current.offsetWidth) || 336, 400),
        });

        setState('ready');
      } catch {
        if (!cancelled) setState('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (state === 'unconfigured') return null;

  return (
    <div className="google-block">
      <div className="divider">
        <span>or</span>
      </div>

      <div
        ref={holder}
        className={`google-slot${disabled ? ' is-disabled' : ''}`}
        aria-busy={state === 'loading'}
      />

      {state === 'loading' ? <p className="google-note">Loading Google sign-in...</p> : null}
      {state === 'error' ? (
        <p className="google-note">Google sign-in could not be loaded. Use email instead.</p>
      ) : null}
    </div>
  );
}
