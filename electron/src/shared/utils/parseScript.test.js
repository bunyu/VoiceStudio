import { describe, it, expect } from 'vitest';
import { parseScript, normalizeSpeaker, parseTaggedScript, hasSpeakerTags } from './parseScript';

const L = '“'; // “
const R = '”'; // ”

describe('normalizeSpeaker', () => {
  it('drops a leading "the", trims punctuation, title-cases', () => {
    expect(normalizeSpeaker('the fox')).toBe('Fox');
    expect(normalizeSpeaker('OWL,')).toBe('Owl');
    expect(normalizeSpeaker('  red riding hood ')).toBe('Red Riding Hood');
    expect(normalizeSpeaker('')).toBe('Narrator');
  });
});

describe('parseScript — screenplay', () => {
  it('parses NAME: dialogue lines', () => {
    const r = parseScript('FOX: Where are we going?\nOWL: Somewhere safe.');
    expect(r).toEqual([
      { speaker: 'Fox', text: 'Where are we going?' },
      { speaker: 'Owl', text: 'Somewhere safe.' },
    ]);
  });
  it('does not treat a URL as a speaker', () => {
    const r = parseScript('See https://example.com for details.');
    expect(r).toEqual([{ speaker: 'Narrator', text: 'See https://example.com for details.' }]);
  });
});

it('auto-casts tagged and screenplay dialogue with lone CR line endings', () => {
  const expected = [
    { speaker: 'Alice', text: 'Hello.' },
    { speaker: 'Bob', text: 'Hi!' },
  ];
  const tagged = '[Alice] Hello.\r[Bob] Hi!';
  expect(hasSpeakerTags(tagged)).toBe(true);
  expect(parseTaggedScript(tagged)).toEqual(expected);
  expect(parseScript(tagged)).toEqual(expected);
  expect(parseScript('ALICE: Hello.\rBOB: Hi!')).toEqual(expected);
});

describe('parseScript — prose', () => {
  it('attributes a quote from a leading dialogue tag', () => {
    const r = parseScript('The fox asked, "Where are we going?"');
    expect(r.some((s) => s.speaker === 'Fox' && s.text === 'Where are we going?')).toBe(true);
  });
  it('attributes a quote from a trailing dialogue tag', () => {
    const r = parseScript('"Run!" shouted Milo.');
    expect(r.some((s) => s.speaker === 'Milo' && s.text === 'Run!')).toBe(true);
  });
  it('handles curly quotes + "said the owl"', () => {
    const r = parseScript(`${L}Somewhere safe,${R} said the owl.`);
    expect(r.some((s) => s.speaker === 'Owl' && s.text.startsWith('Somewhere safe'))).toBe(true);
  });
  it('pure narration → Narrator', () => {
    const r = parseScript('It was a dark and stormy night.');
    expect(r).toEqual([{ speaker: 'Narrator', text: 'It was a dark and stormy night.' }]);
  });
  it('unattributed quote falls back to Narrator', () => {
    const r = parseScript('A sign read "Keep Out".');
    expect(r.some((s) => s.text === 'Keep Out')).toBe(true);
    // no name nearby → narrator
    expect(r.find((s) => s.text === 'Keep Out').speaker).toBe('Narrator');
  });
  it('returns [] for empty input', () => {
    expect(parseScript('')).toEqual([]);
    expect(parseScript('   ')).toEqual([]);
  });
});

describe('parseTaggedScript — [Name] tagged scripts (#487)', () => {
  it('parses [Name] dialogue lines', () => {
    const r = parseTaggedScript('[Alice] Hello there.\n[Bob] Hi, Alice!');
    expect(r).toEqual([
      { speaker: 'Alice', text: 'Hello there.' },
      { speaker: 'Bob', text: 'Hi, Alice!' },
    ]);
  });

  it('joins multi-line dialogue under one tag until the next tag', () => {
    const r = parseTaggedScript('[Alice] First line.\nStill Alice.\n[Bob] Now Bob.');
    expect(r).toEqual([
      { speaker: 'Alice', text: 'First line.\nStill Alice.' },
      { speaker: 'Bob', text: 'Now Bob.' },
    ]);
  });

  it('attributes prose before the first tag to the Narrator', () => {
    const r = parseTaggedScript('Intro narration.\n[Alice] My line.');
    expect(r).toEqual([
      { speaker: 'Narrator', text: 'Intro narration.' },
      { speaker: 'Alice', text: 'My line.' },
    ]);
  });

  it('normalizes tag names and supports a tag on its own line', () => {
    const r = parseTaggedScript('[the FOX]\nWhere are we going?');
    expect(r).toEqual([{ speaker: 'Fox', text: 'Where are we going?' }]);
  });

  it('does NOT treat inline markers as speakers', () => {
    // [pause]/[voice:…]/[fast] are synthesis markers, not character tags — they
    // stay inside the (Narrator) text, never become a cast member.
    const r = parseTaggedScript('[Alice] Wait [pause 500ms] for it [voice:default].');
    expect(r).toEqual([{ speaker: 'Alice', text: 'Wait [pause 500ms] for it [voice:default].' }]);
    expect(hasSpeakerTags('Just narration [pause] here.\n[voice:x] more')).toBe(false);
  });

  it('hasSpeakerTags detects only real speaker tags', () => {
    expect(hasSpeakerTags('[Alice] hi')).toBe(true);
    expect(hasSpeakerTags('FOX: hi')).toBe(false);
    expect(hasSpeakerTags('plain prose')).toBe(false);
    expect(hasSpeakerTags('[fast] zoom [/fast]')).toBe(false);
  });

  it('parseScript auto-routes tagged scripts so autoCast just works', () => {
    const r = parseScript('[Alice] Hello.\n[Bob] Hi!');
    expect(r).toEqual([
      { speaker: 'Alice', text: 'Hello.' },
      { speaker: 'Bob', text: 'Hi!' },
    ]);
  });
});

describe('parseScript — French', () => {
  const has = (r, speaker, text) => r.some((s) => s.speaker === speaker && s.text === text);
  it('attributes guillemet dialogue', () => {
    const r = parseScript('« Bonjour », dit Léa.');
    expect(has(r, 'Léa', 'Bonjour')).toBe(true);
  });
  it('attributes guillemets with a leading tag and an article', () => {
    const r = parseScript('Le renard demanda : « Où allons-nous ? »');
    expect(has(r, 'Renard', 'Où allons-nous ?')).toBe(true);
  });
  it('attributes a dash-led line with an incise', () => {
    const r = parseScript('— Où vas-tu ? demanda Tom.');
    expect(has(r, 'Tom', 'Où vas-tu ?')).toBe(true);
  });
  it('keeps dialogue on both sides of a mid-line incise', () => {
    const r = parseScript('— Viens, dit Zoé, on y va !');
    expect(has(r, 'Zoé', 'Viens,')).toBe(true);
    expect(has(r, 'Zoé', 'on y va !')).toBe(true);
  });
  it('knows French speech verbs and elided articles', () => {
    for (const verb of [
      'répondit',
      'murmura',
      'chuchota',
      'cria',
      "s'exclama",
      'ajouta',
      'reprit',
    ]) {
      const r = parseScript(`« Oui », ${verb} l'ours.`);
      expect(has(r, 'Ours', 'Oui')).toBe(true);
    }
  });
  it('reads accented screenplay names', () => {
    expect(parseScript('Léa: Bonjour.')).toEqual([{ speaker: 'Léa', text: 'Bonjour.' }]);
  });
  it('title-cases accented names', () => {
    expect(normalizeSpeaker('élodie')).toBe('Élodie');
    expect(normalizeSpeaker('la sorcière')).toBe('Sorcière');
  });
  it('an unattributed dash line goes to the Narrator', () => {
    const r = parseScript('— Bonjour !');
    expect(has(r, 'Narrator', 'Bonjour !')).toBe(true);
  });
});

it('keeps chapter headings of a tagged script as their own lines', () => {
  expect(parseTaggedScript('# One\n[Narrator] Hi.\n[Léa] Hello!\n# Two\n[Léa] Again.')).toEqual([
    { speaker: 'Narrator', text: '# One' },
    { speaker: 'Narrator', text: 'Hi.' },
    { speaker: 'Léa', text: 'Hello!' },
    { speaker: 'Narrator', text: '# Two' },
    { speaker: 'Léa', text: 'Again.' },
  ]);
});
