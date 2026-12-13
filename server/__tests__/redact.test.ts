import { describe, expect, it } from 'vitest';
import { redact } from '../redact';

const james = { fullName: 'James Whitmore', university: 'Northbridge University' };

describe('redact', () => {
  it('redacts the university name', () => {
    expect(redact('At Northbridge I was always passionate', james)).toBe(
      'At [REDACTED] I was always passionate',
    );
  });

  it('redacts first and last name', () => {
    expect(redact('My name is James Whitmore', james)).toBe('My name is [REDACTED] [REDACTED]');
  });

  it('does not redact the generic word "university"', () => {
    expect(redact('I went to university and loved it', james)).toBe('I went to university and loved it');
  });

  it('is case-insensitive', () => {
    expect(redact('NORTHBRIDGE was great', james)).toBe('[REDACTED] was great');
  });

  it('redacts two-letter names as written, but not the same letters in other words', () => {
    const boLi = { fullName: 'Bo Li', university: 'Westbrook University' };
    expect(redact('My name is Bo Li. Li led the team.', boLi)).toBe('My name is [REDACTED] [REDACTED]. [REDACTED] led the team.');
    expect(redact('the lithium bond and li-ion', boLi)).toBe('the lithium bond and li-ion');
  });

  it('redacts each part of a hyphenated or apostrophe name', () => {
    const ana = { fullName: 'Anne-Marie Smith-Jones', university: 'Eastvale Institute' };
    expect(redact('Anne-Marie Smith-Jones here. Marie built it; Smith reviewed. Anne too.', ana)).toBe(
      '[REDACTED] [REDACTED] here. [REDACTED] built it; [REDACTED] reviewed. [REDACTED] too.',
    );
    expect(redact("I'm Liam O'Brien, call me Brien", { fullName: "Liam O'Brien", university: 'Eastvale Institute' })).toBe(
      "I'm [REDACTED] [REDACTED], call me [REDACTED]",
    );
  });

  it('matches with or without accents', () => {
    const zoe = { fullName: 'Zoë Ångström', university: 'Universität Zürich' };
    expect(redact('Zoe Angstrom here, Universitat Zurich alum.', zoe)).toBe('[REDACTED] [REDACTED] here, [REDACTED] alum.');
    expect(redact('Zoë studied in Zürich.', zoe)).toBe('[REDACTED] studied in [REDACTED].');
  });

  it('redacts university initials, but not the same letters in lowercase prose', () => {
    const mit = { fullName: 'Dana Park', university: 'Massachusetts Institute of Technology' };
    expect(redact('Studied at MIT, then joined a lab.', mit)).toBe('Studied at [REDACTED], then joined a lab.');
    expect(redact('I went to NYU.', { fullName: 'Dana Park', university: 'New York University' })).toBe('I went to [REDACTED].');
    const nyu = { fullName: 'Dana Park', university: 'New York University' };
    expect(redact('New ideas came fast.', nyu)).toBe('New ideas came fast.');
    expect(redact('I loved New York University and York itself.', nyu)).toBe('I loved [REDACTED] and [REDACTED] itself.');
  });

  it('only matches whole words', () => {
    expect(redact('The annual report', { fullName: 'Ann Lee', university: 'Eastvale Institute' })).toBe(
      'The annual report',
    );
  });

  it('redacts a multi-word university written in full', () => {
    expect(redact('I studied at Eastvale Institute of Technology.', { fullName: 'Daniel Kowalski', university: 'Eastvale Institute of Technology' })).toBe(
      'I studied at [REDACTED].',
    );
  });
});
