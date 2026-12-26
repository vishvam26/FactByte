"""Free, local AI-written vs. Human-written text detector.

Uses ONLY free, local/open-source analysis (no paid API required):
1. Burstiness (sentence-length variation — humans tend to vary rhythm more).
2. Lexical diversity (unique word ratio & repetition patterns).
3. Common AI phrasing markers (transition clichés & overly formal filler).
4. Structural uniformity (punctuation, contractions, bullet/paragraph symmetry).
5. Optional free local HuggingFace sequence-classification model when installed
   and enabled via `ENABLE_HF_TEXT_DETECTOR=true` (kept opt-in so the first
   request is instant and never blocks on a large model download).
"""

from __future__ import annotations

import logging
import math
import os
import re
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)

# Common phrases statistically over-represented in LLM-generated prose.
AI_CLICHE_PHRASES: List[str] = [
    "delve into",
    "it is important to note",
    "it's important to note",
    "in conclusion",
    "furthermore",
    "moreover",
    "additionally",
    "consequently",
    "comprehensive guide",
    "comprehensive overview",
    "tapestry",
    "pivotal role",
    "plays a crucial role",
    "crucial role",
    "ever-evolving",
    "rapidly evolving",
    "in the realm of",
    "leverage",
    "utilize",
    "robust",
    "seamless",
    "seamlessly",
    "foster",
    "underscore",
    "underscores the importance",
    "testament to",
    "multifaceted",
    "nuanced",
    "navigate the complexities",
    "at the end of the day",
    "on the other hand",
    "overall,",
    "in summary",
    "to summarize",
    "worth noting",
    "not only",
    "as an ai",
    "i'd be happy to",
    "here is a breakdown",
    "key takeaways",
]

CONTRACTIONS_RE = re.compile(
    r"\b(?:i'm|you're|we're|they're|it's|that's|there's|don't|doesn't|didn't|can't|won't|wouldn't|couldn't|shouldn't|isn't|aren't|wasn't|weren't|haven't|hasn't|hadn't|i've|we've|they've|i'll|you'll|we'll|they'll|i'd|you'd|we'd|they'd)\b",
    re.IGNORECASE,
)

SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+|\n{2,}")
WORD_RE = re.compile(r"[A-Za-z0-9']+")

_HF_TEXT_CLF: Any = None
_HF_TEXT_ERROR: Optional[str] = None
DEFAULT_TEXT_MODEL = os.getenv("TEXT_DETECTOR_MODEL", "roberta-base-openai-detector")


def _clamp01(v: float) -> float:
    return max(0.0, min(1.0, float(v)))


def _try_hf_text_classifier(text: str) -> Optional[Dict[str, Any]]:
    """Optional opt-in local HF classifier (set ENABLE_HF_TEXT_DETECTOR=true in .env)."""
    global _HF_TEXT_CLF, _HF_TEXT_ERROR
    if os.getenv("ENABLE_HF_TEXT_DETECTOR", "false").lower() != "true":
        return None
    if _HF_TEXT_ERROR is not None:
        return None
    try:
        if _HF_TEXT_CLF is None:
            import torch  # type: ignore
            from transformers import pipeline as hf_pipeline  # type: ignore

            device = 0 if torch.cuda.is_available() else -1
            _HF_TEXT_CLF = hf_pipeline("text-classification", model=DEFAULT_TEXT_MODEL, device=device)

        sample = text[:1800]
        out = _HF_TEXT_CLF(sample, truncation=True)
        if not out:
            return None
        item = out[0]
        label = str(item.get("label", "")).lower()
        score = float(item.get("score", 0.5))
        if any(k in label for k in ("fake", "ai", "generated", "label_1")):
            ai_prob = score
        else:
            ai_prob = 1.0 - score
        return {
            "model": DEFAULT_TEXT_MODEL,
            "ai_probability": round(_clamp01(ai_prob), 4),
            "raw_label": item.get("label"),
        }
    except Exception as exc:
        _HF_TEXT_ERROR = str(exc)
        logger.warning("Optional HF text detector failed: %s", exc)
        return None


def analyze_text(text: str) -> Dict[str, Any]:
    """Analyze text locally and return AI % vs Human % with clear explainable signals."""
    cleaned = text.strip()
    if len(cleaned) < 20:
        raise ValueError("Please paste at least 20 characters of text to analyze.")

    words = [w.lower() for w in WORD_RE.findall(cleaned)]
    word_count = len(words)
    if word_count < 5:
        raise ValueError("Please provide at least a short sentence (5+ words) for reliable scoring.")

    sentences = [s.strip() for s in SENTENCE_SPLIT_RE.split(cleaned) if len(WORD_RE.findall(s)) >= 2]
    sentence_lengths = [len(WORD_RE.findall(s)) for s in sentences] or [word_count]

    signals: List[Dict[str, Any]] = []
    components: List[Tuple[float, float]] = []  # (ai_probability_0_1, weight)

    # 1. Burstiness (sentence length standard deviation / mean)
    mean_len = sum(sentence_lengths) / len(sentence_lengths)
    if len(sentence_lengths) >= 3:
        variance = sum((l - mean_len) ** 2 for l in sentence_lengths) / len(sentence_lengths)
        std_len = math.sqrt(variance)
        cv = std_len / max(1.0, mean_len)
        if cv < 0.28:
            signals.append({
                "category": "burstiness",
                "severity": "high",
                "detail": f"Very uniform sentence lengths (CV={cv:.2f}, avg {mean_len:.1f} words) — typical of AI-generated prose.",
            })
            components.append((0.78, 0.30))
        elif cv < 0.45:
            signals.append({
                "category": "burstiness",
                "severity": "medium",
                "detail": f"Moderately even sentence rhythm (CV={cv:.2f}, avg {mean_len:.1f} words).",
            })
            components.append((0.56, 0.22))
        else:
            signals.append({
                "category": "burstiness",
                "severity": "low",
                "detail": f"Natural variation in sentence length (CV={cv:.2f}, avg {mean_len:.1f} words) — common in human writing.",
            })
            components.append((0.24, 0.28))
    else:
        cv = None
        signals.append({
            "category": "burstiness",
            "severity": "info",
            "detail": f"Short text ({len(sentence_lengths)} sentence(s)) — paste a full paragraph for stronger rhythm analysis.",
        })
        components.append((0.50, 0.10))

    # 2. Lexical diversity (type-token ratio adjusted for length)
    unique_words = len(set(words))
    ttr = unique_words / max(1, word_count)
    # Normal human prose tends to have slightly higher unexpected word variety on short passages
    if word_count >= 40 and ttr < 0.48:
        signals.append({
            "category": "vocabulary",
            "severity": "medium",
            "detail": f"Repetitive vocabulary ratio (unique words={ttr * 100:.1f}%) — often seen in templated or AI-drafted text.",
        })
        components.append((0.66, 0.18))
    elif ttr > 0.72 and word_count >= 35:
        signals.append({
            "category": "vocabulary",
            "severity": "low",
            "detail": f"High lexical variety (unique words={ttr * 100:.1f}%) — suggests personal or domain-specific human phrasing.",
        })
        components.append((0.30, 0.18))
    else:
        signals.append({
            "category": "vocabulary",
            "severity": "info",
            "detail": f"Balanced vocabulary diversity (unique words={ttr * 100:.1f}%).",
        })
        components.append((0.48, 0.12))

    # 3. AI cliché phrases detection
    lowered = cleaned.lower()
    matched_phrases: List[str] = []
    for phrase in AI_CLICHE_PHRASES:
        if phrase in lowered:
            matched_phrases.append(phrase)

    phrase_density = len(matched_phrases) / max(1.0, word_count / 100.0)  # hits per 100 words
    if len(matched_phrases) >= 3 or phrase_density >= 2.2:
        signals.append({
            "category": "ai_phrasing",
            "severity": "high",
            "detail": f"Found {len(matched_phrases)} common AI phrases: " + ", ".join(f'"{p}"' for p in matched_phrases[:6]),
        })
        components.append((0.86, 0.40))
    elif matched_phrases:
        signals.append({
            "category": "ai_phrasing",
            "severity": "medium",
            "detail": f"Found {len(matched_phrases)} AI-leaning phrase(s): " + ", ".join(f'"{p}"' for p in matched_phrases[:5]),
        })
        components.append((0.64, 0.25))
    else:
        signals.append({
            "category": "ai_phrasing",
            "severity": "low",
            "detail": "No typical AI cliché phrases detected.",
        })
        components.append((0.32, 0.20))

    # 4. Contractions & natural human tone
    contractions = len(CONTRACTIONS_RE.findall(cleaned))
    if contractions > 0:
        signals.append({
            "category": "style_tone",
            "severity": "low",
            "detail": f"Contains {contractions} natural contraction(s) (e.g., it's, don't, we're) — slightly more common in human writing.",
        })
        components.append((0.32, 0.14))
    elif word_count >= 60:
        signals.append({
            "category": "style_tone",
            "severity": "medium",
            "detail": "No contractions across a longer passage — formal tone often appears in AI outputs or academic prose.",
        })
        components.append((0.64, 0.14))

    # 5. Formatting uniformity (em-dashes, repeated starter words)
    em_dashes = cleaned.count("—") + cleaned.count("--")
    if em_dashes >= 2:
        signals.append({
            "category": "punctuation",
            "severity": "medium",
            "detail": f"Uses {em_dashes} em-dashes (—) — frequently overused in polished LLM drafts.",
        })
        components.append((0.64, 0.10))

    starters = [WORD_RE.findall(s)[0].lower() for s in sentences if WORD_RE.findall(s)]
    if len(starters) >= 4:
        top_word, top_count = Counter(starters).most_common(1)[0]
        if top_count / len(starters) >= 0.45:
            signals.append({
                "category": "structure",
                "severity": "medium",
                "detail": f"Repeated sentence starter \"{top_word}\" ({top_count}/{len(starters)} sentences) — indicates rigid phrasing.",
            })
            components.append((0.65, 0.12))

    # 6. Optional HF local model (opt-in)
    hf_result = _try_hf_text_classifier(cleaned)
    active_layers = ["burstiness_analysis", "lexical_diversity", "ai_phrase_scanner", "style_structure"]
    if hf_result is not None:
        p = hf_result["ai_probability"]
        signals.append({
            "category": "ml_classifier",
            "severity": "high" if p >= 0.7 else ("medium" if p >= 0.45 else "low"),
            "detail": f"Local ML model ({hf_result['model']}) predicted {p * 100:.1f}% AI-written probability.",
        })
        components.append((p, 1.4))
        active_layers.append("huggingface_text_ml")

    total_w = sum(w for _, w in components)
    ai_prob = _clamp01(sum(s * w for s, w in components) / max(1e-9, total_w))
    ai_score = round(ai_prob * 100, 1)
    human_score = round((1.0 - ai_prob) * 100, 1)

    if ai_score >= 66:
        verdict = "likely_ai_written"
        confidence = "high" if (hf_result is not None or ai_score >= 76) else "medium"
    elif ai_score <= 36:
        verdict = "likely_human_written"
        confidence = "high" if (hf_result is not None or ai_score <= 25) else "medium"
    else:
        verdict = "mixed_or_uncertain"
        confidence = "low"

    return {
        "verdict": verdict,
        "confidence": confidence,
        "ai_score": ai_score,
        "human_score": human_score,
        "stats": {
            "characters": len(cleaned),
            "words": word_count,
            "sentences": len(sentence_lengths),
            "avg_sentence_words": round(mean_len, 1),
            "unique_word_ratio": round(ttr * 100, 1),
            "burstiness_cv": round(cv, 2) if cv is not None else None,
            "ai_phrases_found": len(matched_phrases),
        },
        "matched_phrases": matched_phrases[:15],
        "active_layers": active_layers,
        "ml_model": hf_result,
        "signals": signals,
        "disclaimer": (
            "Free local text detection estimates statistical writing patterns (not 100% proof). "
            "Formal academic writing can resemble AI, and heavily edited AI text can resemble human writing."
        ),
    }
