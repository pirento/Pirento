// Asking the AI service for one of Pirento Black's jobs. Throws a plain ApiError the routes pass on: 503 when the AI
// is off (the person fills things by hand), 502 when it gave nothing usable.
import {ApiError, callService} from '@pirento/shared/server';
import {config} from '../config.js';

export async function askAi(kind, input, attachments = []) {
  try {
    return await callService(config.aiUrl, `/internal/jobs/${kind}`, {input, attachments}, {timeoutMs: 120_000});
  } catch (err) {
    if (err.code === 'AI_OFF' || err.status === 503)
      throw new ApiError(503, 'AI_OFF', 'Pirento AI is not switched on yet.');
    console.error('black ai', kind, err.message);
    throw new ApiError(502, 'AI_FAILED', 'Pirento AI could not answer just now. Try again in a minute.');
  }
}
