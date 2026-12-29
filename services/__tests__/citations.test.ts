import { describe, test, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CITATION_INSTRUCTION, splitCitations, withCitationInstruction } from '../citations';
import { TRUSTED_SOURCES, trustedSource } from '../../clinical/trustedSources';
import { AnswerSources } from '../../components/AnswerSources';

describe('Sources in AI answers', () => {
  test('The instruction lists every trusted source by id', () => {
    for (const s of TRUSTED_SOURCES) expect(CITATION_INSTRUCTION).toContain(`- ${s.id}: ${s.name}`);
    expect(withCitationInstruction('Explain croup.')).toBe(`Explain croup.\n\n${CITATION_INSTRUCTION}`);
  });

  test('Takes the Sources line off the answer and names the sources', () => {
    const { text, cited } = splitCitations('Croup is a viral illness.\n\nSources: rch, healthdirect');
    expect(text).toBe('Croup is a viral illness.');
    expect(cited.map(s => s.id)).toEqual(['rch', 'healthdirect']);
  });

  test('Copes with bold, capitals, spaces and repeats', () => {
    const { cited } = splitCitations('Text\n**Sources:** RCH , rcn,rch  ');
    expect(cited.map(s => s.id)).toEqual(['rch', 'rcn']);
  });

  test('Drops ids that are not on the list, so no other link can appear', () => {
    const { text, cited } = splitCitations('Text\nSources: rch, https://example.com, mayo');
    expect(text).toBe('Text');
    expect(cited.map(s => s.id)).toEqual(['rch']);
  });

  test('Sources: none, or no Sources line, gives no sources', () => {
    expect(splitCitations('Text\nSources: none')).toEqual({ text: 'Text', cited: [] });
    expect(splitCitations('Just text, no line at the end.')).toEqual({ text: 'Just text, no line at the end.', cited: [] });
  });

  test('Every trusted source links to its own https page', () => {
    for (const s of TRUSTED_SOURCES) expect(s.url).toMatch(/^https:\/\/[a-z0-9.-]+\.(org|gov|com|net)\.au\//);
    expect(new Set(TRUSTED_SOURCES.map(s => s.id)).size).toBe(TRUSTED_SOURCES.length);
  });

  test('Shows the named sources as links', () => {
    const html = renderToStaticMarkup(React.createElement(AnswerSources, { cited: [trustedSource('rch')!] }));
    expect(html).toContain('Where this comes from');
    expect(html).toContain('href="https://www.rch.org.au/kidsinfo/fact_sheets/"');
    expect(html).toContain('not medical advice');
  });

  test('Says so when the answer names no trusted source', () => {
    const html = renderToStaticMarkup(React.createElement(AnswerSources, { cited: [] }));
    expect(html).toContain("didn&#x27;t name a trusted source");
  });

  test('Shows web search pages only when they are https', () => {
    const html = renderToStaticMarkup(
      React.createElement(AnswerSources, {
        cited: [],
        web: [{ web: { uri: 'https://example.org/a', title: 'Page A' } }, { web: { uri: 'javascript:alert(1)', title: 'Bad' } }],
      })
    );
    expect(html).toContain('Also found in a web search');
    expect(html).toContain('Page A');
    expect(html).not.toContain('javascript:');
  });
});
