/**
 * Echo Zero-Server — Confidence / Grounding Meter & [[CONFIDENCE:N]] Tag Parser
 */

export const CONFIDENCE_TAG_INSTRUCTION =
  'At the very end of your reply, append [[CONFIDENCE:N]] where N is an integer from 0 to 100 reflecting your honest confidence in the answer. Do not explain this tag.';

const CONFIDENCE_TAG_RE = /\[\[\s*CONFIDENCE\s*:\s*(-?\d+(?:\.\d+)?)\s*\]\]/gi;
const TAG_START_RE = /\[\[\s*(?:C(?:O(?:N(?:F(?:I(?:D(?:E(?:N(?:C(?:E(?:\s*:(?:\s*-?\d*(?:\.\d*)?)?)?)?)?)?)?)?)?)?)?)?)?\s*$/i;

export function clampConfidence(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function parseConfidenceTag(rawText) {
  const input = String(rawText ?? '');
  let selfRating = null;
  const cleaned = input.replace(CONFIDENCE_TAG_RE, (_, numStr) => {
    const clamped = clampConfidence(numStr);
    if (clamped !== null) selfRating = clamped;
    return '';
  });
  return {
    text: cleaned.replace(/[ \t]+\n/g, '\n').trim(),
    selfRating,
  };
}

export function createConfidenceStreamFilter(onSafeDelta) {
  let pending = '';
  let selfRating = null;
  let emitted = '';

  function emit(chunk) {
    if (!chunk) return;
    emitted += chunk;
    if (typeof onSafeDelta === 'function') onSafeDelta(chunk);
  }

  return {
    push(delta) {
      if (!delta) return;
      pending += String(delta);

      pending = pending.replace(CONFIDENCE_TAG_RE, (_, numStr) => {
        const clamped = clampConfidence(numStr);
        if (clamped !== null) selfRating = clamped;
        return '';
      });

      const markerIdx = pending.indexOf('[[');
      if (markerIdx !== -1) {
        const before = pending.slice(0, markerIdx);
        const tail = pending.slice(markerIdx);
        if (before) {
          emit(before);
          pending = tail;
        }
        if (TAG_START_RE.test(pending) && pending.length <= 28) {
          return;
        }
        emit(pending);
        pending = '';
        return;
      }

      if (pending.endsWith('[')) {
        emit(pending.slice(0, -1));
        pending = '[';
        return;
      }

      emit(pending);
      pending = '';
    },

    flush() {
      if (pending) {
        const parsed = parseConfidenceTag(pending);
        if (parsed.selfRating !== null) selfRating = parsed.selfRating;
        emit(parsed.text);
        pending = '';
      }
      return {
        text: emitted.trim(),
        selfRating,
      };
    },
  };
}

const BASELINES = {
  'indexeddb-ops': { base: 95, label: 'Verified against local IndexedDB tasks' },
  'memory-compact': { base: 91, label: 'Confirmed local browser memory compaction' },
  'memory-grounded': { base: 80, label: 'Grounded in compact local memory facts' },
  'redteam': { base: 68, label: 'Adversarial Red-Team stress-test (no tools)' },
  'open-ended': { base: 60, label: 'In-browser WebGPU generation (no external grounding)' },
  'system': { base: 94, label: 'Local runtime status confirmation' },
};

export function computeConfidenceScore({
  groundingType = 'open-ended',
  selfRating = null,
  memoryHits = 0,
} = {}) {
  const entry = BASELINES[groundingType] || BASELINES['open-ended'];
  const memBonus = Math.min(8, Math.max(0, Number(memoryHits) || 0) * 3);
  const groundingScore = clampConfidence(entry.base + (groundingType === 'open-ended' ? memBonus : 0));

  let score;
  if (selfRating !== null && selfRating !== undefined) {
    score = clampConfidence(clampConfidence(selfRating) * 0.55 + groundingScore * 0.45);
  } else {
    score = groundingScore;
  }

  const tier = score >= 80 ? 'high' : score >= 50 ? 'medium' : 'low';
  const parts = [entry.label];
  if (memoryHits > 0) parts.push(`${memoryHits} memory fact(s) cited`);
  if (selfRating !== null && selfRating !== undefined) parts.push(`model self-rating: ${clampConfidence(selfRating)}%`);

  return {
    score,
    grounding: groundingType,
    groundingScore,
    selfRating: selfRating !== null && selfRating !== undefined ? clampConfidence(selfRating) : null,
    memoryHits: Number(memoryHits) || 0,
    tier,
    summary: parts.join(' · '),
  };
}
