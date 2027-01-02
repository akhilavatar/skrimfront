import { describe, expect, it } from 'vitest';
import { scriptForLanguage, toScript } from './script';
import { dharmaLang, dharmaT, DHARMA_LIVE_LANGUAGES } from './i18n';

const LINE = 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन';

describe('Sanskrit in other scripts', () => {
  it('moves letters across to Telugu and Kannada', () => {
    expect(toScript(LINE, 'telu')).toBe('కర్మణ్యేవాధికారస్తే మా ఫలేషు కదాచన');
    expect(toScript(LINE, 'knda')).toBe('ಕರ್ಮಣ್ಯೇವಾಧಿಕಾರಸ್ತೇ ಮಾ ಫಲೇಷು ಕದಾಚನ');
  });
  it('uses superscript numbers for Tamil', () => {
    expect(toScript(LINE, 'taml')).toBe('கர்மண்யேவாதி⁴காரஸ்தே மா ப²லேஷு கதா³சந');
  });
  it('keeps Devanagari and gives IAST for Roman', () => {
    expect(toScript(LINE, 'deva')).toBe(LINE);
    expect(toScript(LINE, 'latn')).toBe('karmaṇyevādhikāraste mā phaleṣu kadācana');
  });
  it('picks a script from the reading language', () => {
    expect(scriptForLanguage('te')).toBe('telu');
    expect(scriptForLanguage('kn')).toBe('knda');
    expect(scriptForLanguage('ta')).toBe('taml');
    expect(scriptForLanguage('hi')).toBe('deva');
    expect(scriptForLanguage('en')).toBe('deva');
  });
});

describe('Yuga Yatra labels', () => {
  it('stay in English until a language is checked', () => {
    expect(DHARMA_LIVE_LANGUAGES).toEqual([]);
    expect(dharmaLang('te')).toBe('en');
    expect(dharmaT('yatra', 'en')).toBe('Yuga Yatra');
  });
  it('have every label in every draft language', () => {
    for (const lang of ['hi', 'te', 'ta', 'kn']) {
      for (const key of ['yatra', 'intro', 'gita', 'verse_of_day', 'share', 'script'] as const) {
        expect(dharmaT(key, lang), `${lang}.${key}`).not.toBe(dharmaT(key, 'en'));
      }
    }
  });
});
