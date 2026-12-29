import { TRUSTED_SOURCES, TrustedSource, trustedSource } from '../clinical/trustedSources';

/** Added to the prompt of AI answers that should say where they come from. */
export const CITATION_INSTRUCTION = `
At the very end, on its own line, write "Sources:" followed by the ids of the sources below that this answer is based on, separated by commas. Use only ids from this list, and name only sources whose guidance you actually followed. If none apply, write "Sources: none".
${TRUSTED_SOURCES.map(s => `- ${s.id}: ${s.name}`).join('\n')}
`.trim();

export const withCitationInstruction = (prompt: string) => `${prompt}\n\n${CITATION_INSTRUCTION}`;

/**
 * Takes the "Sources:" line off the end of an answer and turns its ids into
 * trusted sources. Ids not on the list are dropped, so the model can't add a
 * link of its own.
 */
export function splitCitations(answer: string): { text: string; cited: TrustedSource[] } {
  const lines = answer.trimEnd().split('\n');
  const last = lines[lines.length - 1] ?? '';
  const match = last.match(/^\s*[*_]*\s*sources?\s*[*_]*\s*:\s*[*_]*(.*)$/i);
  if (!match) return { text: answer.trim(), cited: [] };

  const cited: TrustedSource[] = [];
  for (const id of match[1].replace(/[*_]/g, '').split(',')) {
    const source = trustedSource(id);
    if (source && !cited.includes(source)) cited.push(source);
  }
  return { text: lines.slice(0, -1).join('\n').trim(), cited };
}
