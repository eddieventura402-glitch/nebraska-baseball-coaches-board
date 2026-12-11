import { describe, it, expect } from 'vitest';
import { newDrive, endPlay } from './rules';
describe('rules', () => {
  it('first down resets down and distance', () => {
    const s = newDrive(25); expect(endPlay(s, 'tackle', 40)).toBe('FIRST DOWN!'); expect(s.down).toBe(1); expect(s.firstDownAt).toBe(50);
  });
  it('4th down failure ends drive', () => {
    const s = newDrive(25); endPlay(s,'tackle',26); endPlay(s,'tackle',27); endPlay(s,'tackle',28);
    expect(endPlay(s,'tackle',29)).toBe('TURNOVER ON DOWNS'); expect(s.over).toBe(true);
  });
  it('touchdown scores 7 (TD + assumed PAT, placeholder)', () => {
    const s = newDrive(90); endPlay(s,'touchdown',100); expect(s.points).toBe(7);
  });
  it('incomplete keeps the spot and burns a down', () => {
    const s = newDrive(25); endPlay(s,'incomplete',60); expect(s.spot).toBe(25); expect(s.down).toBe(2);
  });
});
