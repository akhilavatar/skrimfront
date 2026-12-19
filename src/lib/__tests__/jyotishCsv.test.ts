import { describe, expect, it } from 'vitest';
import { batchRows, parseCsv, rowsFromCsv } from '../jyotishCsv';

describe('Jyotish round 16 CSV reading', () => {
  it('reads quotes, commas, line breaks and the byte-order mark', () => {
    const t = '\uFEFFa,b\r\n"x, y","say ""hi""\nthere"\r\n';
    expect(parseCsv(t)).toEqual([['a', 'b'], ['x, y', 'say "hi"\nthere']]);
  });

  it('turns the exported file into rows, skipping empty ones and bad tones', () => {
    const csv = [
      'key,group,label,has_tone,english_title,english_simple,english_detail,title,simple,detail,tone,status',
      'ui.home.horoscope,ui,Horoscope,no,Horoscope,,,ರಾಶಿ ಭವಿಷ್ಯ,,,,missing',
      'nakshatra.1,nakshatra,Ashwini,no,Ashwini,First,,ಅಶ್ವಿನಿ,ಮೊದಲ ನಕ್ಷತ್ರ,,happy,missing',
      'nakshatra.2,nakshatra,Bharani,no,Bharani,Second,,,,,,missing',
    ].join('\r\n');
    const r = rowsFromCsv(csv);
    expect(r.problem).toBeNull();
    expect(r.rows).toEqual([
      { key: 'ui.home.horoscope', title: 'ರಾಶಿ ಭವಿಷ್ಯ', simple: '', detail: null, tone: null },
      { key: 'nakshatra.1', title: 'ಅಶ್ವಿನಿ', simple: 'ಮೊದಲ ನಕ್ಷತ್ರ', detail: null, tone: null },
    ]);
  });

  it('says when the file is not the exported one', () => {
    expect(rowsFromCsv('name,age\nA,3').problem).toMatch(/exported file/);
  });

  it('batches by row count and by size', () => {
    const rows = Array.from({ length: 450 }, (_, i) => ({ key: `k.${i}`, title: 't', simple: 's' }));
    expect(batchRows(rows).map((b) => b.length)).toEqual([200, 200, 50]);
    const big = Array.from({ length: 30 }, (_, i) => ({ key: `k.${i}`, title: 't', simple: 'x'.repeat(4000) }));
    const b = batchRows(big);
    expect(b.length).toBeGreaterThan(1);
    expect(b.flat()).toHaveLength(30);
  });
});
