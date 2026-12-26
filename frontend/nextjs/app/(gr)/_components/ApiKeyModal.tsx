'use client';

import { useEffect, useState } from 'react';
import { getUserKeys, hasLocalUserKey, saveUserKeys } from '@/lib/research/userKeys';
import { useBackend } from './backend';

const DISMISS_KEY = 'factbyte-api-modal-dismissed';

/**
 * First-open BYOK (Bring Your Own Key) popup.
 * Opens immediately on first visit when no browser key is saved —
 * even while a free-tier backend is waking up.
 */
export default function ApiKeyModal() {
  const backend = useBackend();
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState<'gemini' | 'openai'>('gemini');
  const [geminiKey, setGeminiKey] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [tavilyKey, setTavilyKey] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (localStorage.getItem(DISMISS_KEY) === '1') return;
    if (hasLocalUserKey(getUserKeys())) return;
    setOpen(true);
  }, []);

  // Auto-hide only if backend reports it already has a server-side key (local dev)
  useEffect(() => {
    if (!open || !backend.host || backend.status !== 'online') return;
    fetch(`${backend.host.replace(/\/+$/, '')}/api/config/keys`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { configured?: boolean } | null) => {
        if (d?.configured) setOpen(false);
      })
      .catch(() => {});
  }, [open, backend.host, backend.status]);

  if (!open) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
    setOpen(false);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (provider === 'openai' && !openaiKey.trim()) {
      setErr('Please enter your OpenAI API key to use OpenAI mode.');
      return;
    }
    if (provider === 'gemini' && !geminiKey.trim() && !openaiKey.trim()) {
      setErr('Please enter your free Gemini API key.');
      return;
    }
    saveUserKeys({
      provider,
      google_api_key: geminiKey,
      openai_api_key: openaiKey,
      tavily_api_key: tavilyKey,
    });
    dismiss();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-0 bg-ink/35 backdrop-blur-[2px]" onClick={dismiss} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Connect your own API key"
        className="gr-in relative w-full max-w-[460px] border border-rule bg-paper-hi p-6 shadow-[0_32px_70px_-30px_rgba(46,61,40,0.55)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-code text-[10.5px] uppercase tracking-[0.14em] text-ink-3">Welcome to FactByte</p>
            <h2 className="mt-1 font-display text-[24px] font-semibold leading-tight text-ink">
              Bring Your Own API Key
            </h2>
          </div>
          <button type="button" onClick={dismiss} aria-label="Close" className="grid h-8 w-8 place-items-center text-[20px] text-ink-2 hover:text-ink">
            ×
          </button>
        </div>

        <div className="mt-4 border border-sage/70 bg-sage/15 p-3 text-[12.5px] leading-relaxed text-ink-2">
          <p className="font-code text-[10px] font-semibold uppercase tracking-[0.12em] text-ink">
            Free Gemini Key (30 sec setup)
          </p>
          <p className="mt-1">
            Visit{' '}
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-ink underline decoration-sage-dark underline-offset-2"
            >
              aistudio.google.com/app/apikey
            </a>{' '}
            → click <strong>Create API key</strong> → paste below. Your key stays <strong>only in your browser</strong>.
          </p>
        </div>

        <form onSubmit={save} className="mt-4 space-y-3">
          <div className="inline-flex border border-rule bg-paper p-0.5">
            <button
              type="button"
              onClick={() => setProvider('gemini')}
              className={`px-3 py-1 font-code text-[10.5px] uppercase tracking-[0.08em] ${provider === 'gemini' ? 'bg-ink text-paper-hi' : 'text-ink-2'}`}
            >
              Gemini Free
            </button>
            <button
              type="button"
              onClick={() => setProvider('openai')}
              className={`px-3 py-1 font-code text-[10.5px] uppercase tracking-[0.08em] ${provider === 'openai' ? 'bg-ink text-paper-hi' : 'text-ink-2'}`}
            >
              OpenAI Premium
            </button>
          </div>

          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="Google Gemini API Key (AIza...)"
            className="gr-input h-10 w-full bg-paper px-3 font-code text-[12.5px] outline-none shadow-[inset_0_0_0_1px_rgba(46,61,40,0.24)] focus:shadow-[inset_0_0_0_1px_#2E3D28]"
          />

          <input
            type="password"
            value={openaiKey}
            onChange={(e) => setOpenaiKey(e.target.value)}
            placeholder="OpenAI API Key (optional: sk-...)"
            className="gr-input h-10 w-full bg-paper px-3 font-code text-[12.5px] outline-none shadow-[inset_0_0_0_1px_rgba(46,61,40,0.24)] focus:shadow-[inset_0_0_0_1px_#2E3D28]"
          />

          <input
            type="password"
            value={tavilyKey}
            onChange={(e) => setTavilyKey(e.target.value)}
            placeholder="Tavily Key (optional: tvly-...)"
            className="gr-input h-10 w-full bg-paper px-3 font-code text-[12.5px] outline-none shadow-[inset_0_0_0_1px_rgba(46,61,40,0.24)] focus:shadow-[inset_0_0_0_1px_#2E3D28]"
          />

          {err && <p className="text-[12.5px] text-alert">{err}</p>}

          <div className="flex items-center justify-between gap-3 pt-2">
            <button type="button" onClick={dismiss} className="text-[12.5px] font-medium text-ink-3 hover:text-ink">
              Skip for now
            </button>
            <button type="submit" disabled={!geminiKey.trim() && !openaiKey.trim()} className="gr-btn h-10">
              Save &amp; Start
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
