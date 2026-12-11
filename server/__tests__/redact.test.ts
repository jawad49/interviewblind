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

  it('skips tokens shorter than 3 characters', () => {
    expect(redact('Li said hello', { fullName: 'Li Wei', university: 'Eastvale Institute of Technology' })).toBe(
      'Li said hello',
    );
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
