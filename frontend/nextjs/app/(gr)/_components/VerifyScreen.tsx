'use client';

import { useEffect, useRef, useState } from 'react';
import { useBackend } from './backend';
import { Arrow, Connection, Eye } from './ui';

interface SignalItem {
  category: string;
  severity: 'high' | 'medium' | 'low' | 'info' | string;
  detail: string;
}

interface FrameScore {
  frame_index: number;
  timestamp_sec: number;
  ai_score: number;
  real_score: number;
  noise_sigma: number | null;
  ela_std: number | null;
}

interface DetectionResult {
  filename: string;
  media_type: 'image' | 'video';
  dimensions?: { width: number; height: number };
  duration_sec?: number;
  fps?: number;
  file_size_bytes?: number;
  verdict: 'likely_ai_generated' | 'likely_real' | 'uncertain' | string;
  confidence: 'high' | 'medium' | 'low' | string;
  ai_score: number;
  real_score: number;
  active_layers: string[];
  metrics?: {
    ela_mean: number | null;
    ela_std: number | null;
    noise_sigma: number | null;
    camera_exif_count: number;
  };
  ml_model?: {
    model: string;
    ai_probability: number;
  } | null;
  signals: SignalItem[];
  frames: FrameScore[];
  disclaimer: string;
}

interface TextDetectionResult {
  verdict: 'likely_ai_written' | 'likely_human_written' | 'mixed_or_uncertain' | string;
  confidence: 'high' | 'medium' | 'low' | string;
  ai_score: number;
  human_score: number;
  stats: {
    characters: number;
    words: number;
    sentences: number;
    avg_sentence_words: number;
    unique_word_ratio: number;
    burstiness_cv: number | null;
    ai_phrases_found: number;
  };
  matched_phrases: string[];
  active_layers: string[];
  signals: SignalItem[];
  disclaimer: string;
}

interface DetectorStatus {
  mode: string;
  layers: Record<
    string,
    {
      available: boolean;
      description: string;
      model?: string;
      loaded?: boolean;
      install_hint?: string | null;
    }
  >;
  max_upload_mb: number;
}

const formatSize = (bytes: number) =>
  bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;

const mediaVerdictCopy: Record<string, { label: string; subtitle: string; badgeClass: string }> = {
  likely_ai_generated: {
    label: 'Likely AI-Generated',
    subtitle: 'Strong synthetic or AI-editing indicators were found.',
    badgeClass: 'bg-rubric text-paper-hi',
  },
  likely_real: {
    label: 'Likely Real',
    subtitle: 'Signals align closer to natural camera capture or authentic media.',
    badgeClass: 'bg-ink text-paper-hi',
  },
  uncertain: {
    label: 'Uncertain / Mixed Signals',
    subtitle: 'Could not confidently classify — review metadata and visual details below.',
    badgeClass: 'bg-paper-deep text-ink shadow-[inset_0_0_0_1px_rgba(33,24,22,0.28)]',
  },
};

const textVerdictCopy: Record<string, { label: string; subtitle: string; badgeClass: string }> = {
  likely_ai_written: {
    label: 'Likely AI-Written',
    subtitle: 'Writing rhythm, structure, and phrasing match common LLM patterns.',
    badgeClass: 'bg-rubric text-paper-hi',
  },
  likely_human_written: {
    label: 'Likely Human-Written',
    subtitle: 'Sentence variation and phrasing feel natural and human-authored.',
    badgeClass: 'bg-ink text-paper-hi',
  },
  mixed_or_uncertain: {
    label: 'Mixed / AI-Assisted',
    subtitle: 'Shows both human and AI-leaning patterns — could be edited or formal prose.',
    badgeClass: 'bg-paper-deep text-ink shadow-[inset_0_0_0_1px_rgba(33,24,22,0.28)]',
  },
};

const severityClass = (severity: string) => {
  if (severity === 'high') return 'text-rubric border-rubric/40 bg-rubric/5';
  if (severity === 'medium') return 'text-ink border-ink/30 bg-paper-deep/70';
  if (severity === 'low') return 'text-ink-2 border-rule bg-paper-hi';
  return 'text-ink-3 border-rule-soft bg-paper';
};

export default function VerifyScreen() {
  const backend = useBackend();
  const picker = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<'media' | 'text'>('media');

  // Media verifier state
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [dragging, setDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [status, setStatus] = useState<DetectorStatus | null>(null);

  // Text detector state
  const [textInput, setTextInput] = useState('');
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState('');
  const [textResult, setTextResult] = useState<TextDetectionResult | null>(null);

  const offline = backend.status === 'offline';

  useEffect(() => {
    if (!backend.host || backend.status !== 'online') return;
    const base = backend.host.replace(/\/+$/, '');
    fetch(`${base}/api/detect-media/status`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: DetectorStatus | null) => {
        if (data) setStatus(data);
      })
      .catch(() => {});
  }, [backend.host, backend.status]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const selectFile = (incoming: File | null) => {
    if (!incoming) return;
    setError('');
    setResult(null);
    setFile(incoming);
  };

  const analyzeMedia = async () => {
    if (!file || offline || analyzing) return;
    setAnalyzing(true);
    setError('');
    setResult(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const base = backend.host.replace(/\/+$/, '');
      const res = await fetch(`${base}/api/detect-media`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || `Backend returned status ${res.status}`);
      setResult(data as DetectionResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setAnalyzing(false);
    }
  };

  const analyzeText = async () => {
    if (!textInput.trim() || offline || textLoading) return;
    setTextLoading(true);
    setTextError('');
    setTextResult(null);
    try {
      const base = backend.host.replace(/\/+$/, '');
      const res = await fetch(`${base}/api/detect-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail || `Backend returned status ${res.status}`);
      setTextResult(data as TextDetectionResult);
    } catch (e) {
      setTextError(e instanceof Error ? e.message : String(e));
    } finally {
      setTextLoading(false);
    }
  };

  const activeCount = status ? Object.values(status.layers).filter((l) => l.available).length : 0;
  const totalCount = status ? Object.keys(status.layers).length : 0;
  const mv = result ? mediaVerdictCopy[result.verdict] ?? mediaVerdictCopy.uncertain : null;
  const tv = textResult ? textVerdictCopy[textResult.verdict] ?? textVerdictCopy.mixed_or_uncertain : null;
  const isVideo = file ? file.type.startsWith('video/') || /\.(mp4|mov|webm|avi|mkv)$/i.test(file.name) : false;
  const wordCount = textInput.trim() ? textInput.trim().split(/\s+/).length : 0;

  return (
    <main className="mx-auto w-full max-w-[920px] px-5 pb-16 pt-[6vh] sm:px-8 sm:pt-[8vh]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eye>FactByte · Free · Local · No Paid API</Eye>
          <h1 className="mt-2 font-display text-[clamp(2.1rem,4vw,3.4rem)] font-semibold leading-[1.06] tracking-[-0.03em]">
            {mode === 'media' ? 'Photo & Video AI Verifier' : 'AI vs Human Text Detector'}
          </h1>
          <p className="mt-2.5 max-w-[60ch] text-[15px] text-ink-2">
            {mode === 'media'
              ? 'Upload an image or video to check metadata, C2PA signatures, compression forensics, noise residuals, and local ML signals.'
              : 'Paste any prompt, article, or answer to estimate AI-written vs. human-written percentage using rhythm, vocabulary, and phrasing analysis.'}
          </p>
        </div>
        <Connection />
      </div>

      {/* Mode Switcher Tabs */}
      <div className="mt-7 inline-flex border border-rule bg-paper-hi p-1" role="tablist" aria-label="Verifier mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'media'}
          onClick={() => setMode('media')}
          className={`px-4 py-2 font-code text-[11.5px] uppercase tracking-[0.1em] transition-colors ${
            mode === 'media' ? 'bg-ink text-paper-hi' : 'text-ink-2 hover:text-rubric'
          }`}
        >
          Photo &amp; Video
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'text'}
          onClick={() => setMode('text')}
          className={`px-4 py-2 font-code text-[11.5px] uppercase tracking-[0.1em] transition-colors ${
            mode === 'text' ? 'bg-ink text-paper-hi' : 'text-ink-2 hover:text-rubric'
          }`}
        >
          Text / Prompt
        </button>
      </div>

      {/* ===================== MEDIA TAB ===================== */}
      {mode === 'media' && (
        <>
          {status && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-y border-rule-soft py-3">
              <span className="font-code text-[11px] uppercase tracking-[0.06em] text-ink-3">
                Active Engines ({activeCount}/{totalCount}):
              </span>
              {Object.entries(status.layers).map(([key, info]) => (
                <span
                  key={key}
                  title={info.install_hint ? `${info.description} — Install: ${info.install_hint}` : info.description}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-code text-[11px] ${
                    info.available
                      ? 'bg-paper-hi text-ink shadow-[inset_0_0_0_1px_rgba(33,24,22,0.2)]'
                      : 'bg-paper text-ink-3 shadow-[inset_0_0_0_1px_rgba(33,24,22,0.1)]'
                  }`}
                >
                  <i className={`h-1.5 w-1.5 ${info.available ? 'bg-ink' : 'bg-rule'}`} aria-hidden="true" />
                  {key.replaceAll('_', ' ')}
                </span>
              ))}
            </div>
          )}

          <section className="mt-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                selectFile(e.dataTransfer.files?.[0] ?? null);
              }}
              className={`bg-paper-hi p-6 transition-shadow sm:p-8 ${
                dragging ? 'shadow-[inset_0_0_0_1.5px_#A9B887]' : 'shadow-[inset_0_0_0_1px_rgba(46,61,40,0.24)]'
              }`}
            >
              {!file ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <p className="font-display text-[22px] font-medium">
                    {dragging ? 'Drop your photo or video here' : 'Drop an image or video to verify'}
                  </p>
                  <p className="mt-2 text-[14px] text-ink-3">
                    Images: JPG, PNG, WEBP, BMP, TIFF · Videos: MP4, MOV, WEBM, AVI, MKV · Max {status?.max_upload_mb ?? 50} MB
                  </p>
                  <button type="button" className="gr-btn mt-6" onClick={() => picker.current?.click()}>
                    Choose file <Arrow />
                  </button>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-[1.2fr_1fr] md:items-center">
                  <div className="overflow-hidden bg-paper shadow-[inset_0_0_0_1px_rgba(33,24,22,0.14)]">
                    {isVideo ? (
                      <video src={previewUrl} controls className="max-h-[300px] w-full object-contain" />
                    ) : (
                      <img src={previewUrl} alt={file.name} className="max-h-[300px] w-full object-contain" />
                    )}
                  </div>
                  <div className="flex flex-col justify-between gap-4">
                    <div>
                      <Eye>{isVideo ? 'Video Selected' : 'Image Selected'}</Eye>
                      <p className="mt-1 break-all font-display text-[20px] font-medium leading-snug">{file.name}</p>
                      <p className="mt-1 font-code text-[12px] text-ink-3">{formatSize(file.size)}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button type="button" className="gr-btn" disabled={analyzing || offline} onClick={() => void analyzeMedia()}>
                        {analyzing ? 'Analyzing…' : 'Check AI vs Real'} <Arrow />
                      </button>
                      <button
                        type="button"
                        className="gr-btn-line"
                        disabled={analyzing}
                        onClick={() => {
                          setFile(null);
                          setResult(null);
                          setError('');
                        }}
                      >
                        Remove
                      </button>
                    </div>
                    {offline && <p className="text-[13px] text-rubric">Backend is offline. Start FastAPI on port 8000.</p>}
                  </div>
                </div>
              )}

              <input
                ref={picker}
                type="file"
                accept="image/*,video/*,.jpg,.jpeg,.png,.webp,.bmp,.tiff,.mp4,.mov,.webm,.avi,.mkv"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => {
                  selectFile(e.target.files?.[0] ?? null);
                  e.target.value = '';
                }}
              />
            </div>

            {error && <div className="mt-4 border border-rubric/40 bg-rubric/5 px-4 py-3 text-[14px] text-rubric">{error}</div>}
          </section>

          {result && mv && (
            <section className="mt-8 bg-paper-hi p-6 shadow-[inset_0_0_0_1px_rgba(33,24,22,0.24)] sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule-soft pb-5">
                <div>
                  <Eye>Verification Report · Confidence: {result.confidence.toUpperCase()}</Eye>
                  <h2 className="mt-2 font-display text-[28px] font-semibold leading-tight">{mv.label}</h2>
                  <p className="mt-1 text-[14.5px] text-ink-2">{mv.subtitle}</p>
                </div>
                <span className={`px-3.5 py-2 font-code text-[12px] font-medium uppercase tracking-[0.06em] ${mv.badgeClass}`}>
                  {result.ai_score.toFixed(1)}% AI Score
                </span>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <div className="flex justify-between font-code text-[12px]">
                    <span className="text-ink-2">AI-Generated Signal</span>
                    <span className="font-semibold text-rubric">{result.ai_score.toFixed(1)}%</span>
                  </div>
                  <div className="mt-2 h-3 w-full bg-paper-deep">
                    <div className="h-full bg-rubric transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, result.ai_score))}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-code text-[12px]">
                    <span className="text-ink-2">Real / Natural Signal</span>
                    <span className="font-semibold text-ink">{result.real_score.toFixed(1)}%</span>
                  </div>
                  <div className="mt-2 h-3 w-full bg-paper-deep">
                    <div className="h-full bg-ink transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, result.real_score))}%` }} />
                  </div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-rule-soft pt-5 sm:grid-cols-4">
                <div className="bg-paper p-3">
                  <p className="font-code text-[10.5px] uppercase text-ink-3">Type</p>
                  <p className="mt-1 font-code text-[13px] font-medium">{result.media_type}</p>
                </div>
                {result.dimensions && (
                  <div className="bg-paper p-3">
                    <p className="font-code text-[10.5px] uppercase text-ink-3">Resolution</p>
                    <p className="mt-1 font-code text-[13px] font-medium">
                      {result.dimensions.width}×{result.dimensions.height}
                    </p>
                  </div>
                )}
                {result.duration_sec !== undefined && (
                  <div className="bg-paper p-3">
                    <p className="font-code text-[10.5px] uppercase text-ink-3">Duration</p>
                    <p className="mt-1 font-code text-[13px] font-medium">{result.duration_sec}s</p>
                  </div>
                )}
                <div className="bg-paper p-3">
                  <p className="font-code text-[10.5px] uppercase text-ink-3">Layers Used</p>
                  <p className="mt-1 font-code text-[13px] font-medium">{result.active_layers.length}</p>
                </div>
              </div>

              <div className="mt-6">
                <Eye>Forensic Signals</Eye>
                <ul className="mt-3 space-y-2">
                  {result.signals.map((sig, i) => (
                    <li key={i} className={`border px-3.5 py-2.5 text-[13.5px] ${severityClass(sig.severity)}`}>
                      <span className="mr-2 font-code text-[10.5px] uppercase tracking-[0.06em] opacity-80">[{sig.category}]</span>
                      {sig.detail}
                    </li>
                  ))}
                </ul>
              </div>

              {result.frames && result.frames.length > 0 && (
                <div className="mt-7">
                  <Eye>Video Keyframe Analysis ({result.frames.length} frames)</Eye>
                  <div className="mt-3 overflow-x-auto border border-rule-soft">
                    <table className="w-full text-left font-code text-[12px]">
                      <thead className="bg-paper-deep/70 text-ink-2">
                        <tr>
                          <th className="px-3 py-2">Frame</th>
                          <th className="px-3 py-2">Time</th>
                          <th className="px-3 py-2">AI Score</th>
                          <th className="px-3 py-2">Real Score</th>
                          <th className="px-3 py-2">Noise σ</th>
                          <th className="px-3 py-2">ELA Std</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.frames.map((f) => (
                          <tr key={f.frame_index} className="border-t border-rule-soft">
                            <td className="px-3 py-2">#{f.frame_index}</td>
                            <td className="px-3 py-2">{f.timestamp_sec}s</td>
                            <td className={`px-3 py-2 font-medium ${f.ai_score >= 68 ? 'text-rubric' : ''}`}>{f.ai_score.toFixed(1)}%</td>
                            <td className="px-3 py-2">{f.real_score.toFixed(1)}%</td>
                            <td className="px-3 py-2">{f.noise_sigma ?? '—'}</td>
                            <td className="px-3 py-2">{f.ela_std ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <p className="mt-6 border-t border-rule-soft pt-4 text-[12.5px] leading-relaxed text-ink-3">{result.disclaimer}</p>
            </section>
          )}
        </>
      )}

      {/* ===================== TEXT / PROMPT TAB ===================== */}
      {mode === 'text' && (
        <>
          <section className="mt-6 bg-paper-hi p-5 shadow-[inset_0_0_0_1px_rgba(33,24,22,0.24)] sm:p-6">
            <label htmlFor="verify-text" className="sr-only">
              Text or prompt to analyze
            </label>
            <textarea
              id="verify-text"
              rows={8}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Paste any essay, blog paragraph, prompt output, email, or tech explanation here to check AI vs Human writing percentage…"
              className="gr-input w-full resize-y bg-transparent font-body text-[15.5px] leading-relaxed text-ink outline-none"
            />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-rule-soft pt-4">
              <span className="font-code text-[11.5px] text-ink-3">
                {wordCount} words · {textInput.length} chars
              </span>
              <div className="flex items-center gap-3">
                {textInput && (
                  <button
                    type="button"
                    className="gr-btn-line"
                    disabled={textLoading}
                    onClick={() => {
                      setTextInput('');
                      setTextResult(null);
                      setTextError('');
                    }}
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  className="gr-btn"
                  disabled={textLoading || offline || textInput.trim().length < 20}
                  onClick={() => void analyzeText()}
                >
                  {textLoading ? 'Scanning…' : 'Check AI vs Human'} <Arrow />
                </button>
              </div>
            </div>
            {offline && <p className="mt-3 text-[13px] text-rubric">Backend is offline. Start FastAPI on port 8000.</p>}
          </section>

          {textError && <div className="mt-4 border border-rubric/40 bg-rubric/5 px-4 py-3 text-[14px] text-rubric">{textError}</div>}

          {textResult && tv && (
            <section className="mt-8 bg-paper-hi p-6 shadow-[inset_0_0_0_1px_rgba(33,24,22,0.24)] sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule-soft pb-5">
                <div>
                  <Eye>Text Analysis Report · Confidence: {textResult.confidence.toUpperCase()}</Eye>
                  <h2 className="mt-2 font-display text-[28px] font-semibold leading-tight">{tv.label}</h2>
                  <p className="mt-1 text-[14.5px] text-ink-2">{tv.subtitle}</p>
                </div>
                <div className="flex gap-2">
                  <span className={`px-3.5 py-2 font-code text-[12px] font-medium uppercase tracking-[0.06em] ${tv.badgeClass}`}>
                    {textResult.ai_score.toFixed(1)}% AI
                  </span>
                  <span className="bg-paper px-3.5 py-2 font-code text-[12px] font-medium uppercase tracking-[0.06em] text-ink shadow-[inset_0_0_0_1px_rgba(33,24,22,0.2)]">
                    {textResult.human_score.toFixed(1)}% Human
                  </span>
                </div>
              </div>

              {/* Dual Progress Bars */}
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <div className="flex justify-between font-code text-[12px]">
                    <span className="text-ink-2">AI-Written Probability</span>
                    <span className="font-semibold text-rubric">{textResult.ai_score.toFixed(1)}%</span>
                  </div>
                  <div className="mt-2 h-3 w-full bg-paper-deep">
                    <div className="h-full bg-rubric transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, textResult.ai_score))}%` }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between font-code text-[12px]">
                    <span className="text-ink-2">Human-Written Probability</span>
                    <span className="font-semibold text-ink">{textResult.human_score.toFixed(1)}%</span>
                  </div>
                  <div className="mt-2 h-3 w-full bg-paper-deep">
                    <div className="h-full bg-ink transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, textResult.human_score))}%` }} />
                  </div>
                </div>
              </div>

              {/* Writing Stats */}
              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-rule-soft pt-5 sm:grid-cols-4">
                <div className="bg-paper p-3">
                  <p className="font-code text-[10.5px] uppercase text-ink-3">Words</p>
                  <p className="mt-1 font-code text-[13px] font-medium">{textResult.stats.words}</p>
                </div>
                <div className="bg-paper p-3">
                  <p className="font-code text-[10.5px] uppercase text-ink-3">Avg Sent. Len</p>
                  <p className="mt-1 font-code text-[13px] font-medium">{textResult.stats.avg_sentence_words} words</p>
                </div>
                <div className="bg-paper p-3">
                  <p className="font-code text-[10.5px] uppercase text-ink-3">Unique Words</p>
                  <p className="mt-1 font-code text-[13px] font-medium">{textResult.stats.unique_word_ratio}%</p>
                </div>
                <div className="bg-paper p-3">
                  <p className="font-code text-[10.5px] uppercase text-ink-3">Burstiness CV</p>
                  <p className="mt-1 font-code text-[13px] font-medium">{textResult.stats.burstiness_cv ?? '—'}</p>
                </div>
              </div>

              {/* Matched AI Phrases */}
              {textResult.matched_phrases.length > 0 && (
                <div className="mt-6">
                  <Eye>AI-Leaning Phrases Detected ({textResult.matched_phrases.length})</Eye>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {textResult.matched_phrases.map((phrase) => (
                      <span key={phrase} className="border border-rubric/40 bg-rubric/5 px-2.5 py-1 font-code text-[11.5px] text-rubric">
                        “{phrase}”
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Signals */}
              <div className="mt-6">
                <Eye>Linguistic Signals</Eye>
                <ul className="mt-3 space-y-2">
                  {textResult.signals.map((sig, i) => (
                    <li key={i} className={`border px-3.5 py-2.5 text-[13.5px] ${severityClass(sig.severity)}`}>
                      <span className="mr-2 font-code text-[10.5px] uppercase tracking-[0.06em] opacity-80">[{sig.category}]</span>
                      {sig.detail}
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-6 border-t border-rule-soft pt-4 text-[12.5px] leading-relaxed text-ink-3">{textResult.disclaimer}</p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
