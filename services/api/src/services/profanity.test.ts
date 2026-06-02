import { describe, expect, it } from 'vitest';
import { checkProfanity } from './profanity.js';

describe('checkProfanity', () => {
  it('accepts ordinary display names', () => {
    for (const name of ['Globe Trotter', 'María José', 'Cool Explorer 99', 'xX_Gamer_Xx', '', 'Zhang Wei']) {
      expect(checkProfanity(name).clean, name).toBe(true);
    }
  });

  it('does NOT flag legit names that merely contain a banned word (whole-token only)', () => {
    // These would be false positives under naive substring matching.
    for (const name of ['Dickson', 'Assange', 'Glass', 'Fagan', 'Cockburn', 'Saigon']) {
      expect(checkProfanity(name).clean, name).toBe(true);
    }
  });

  it('blocks strong slurs, including evasions (separators, leetspeak, diacritics)', () => {
    for (const name of ['fuck', 'F U C K', 'f.u.c.k', 'fück', 'MotherFucker', 'n1gger', 'f4ggot']) {
      const r = checkProfanity(name);
      expect(r.clean, name).toBe(false);
      expect(r.reason).toBeTruthy();
    }
  });

  it('blocks collision-prone profanity only as a whole token', () => {
    expect(checkProfanity('ass').clean).toBe(false);
    expect(checkProfanity('you are an ass').clean).toBe(false);
    expect(checkProfanity('sh1t').clean).toBe(false); // leet → token "shit"
    expect(checkProfanity('Dick').clean).toBe(false); // standalone token
    expect(checkProfanity('a55hole').clean).toBe(false); // leet → "asshole"
  });

  it('returns a caller-surfaceable reason on rejection', () => {
    expect(checkProfanity('fuck').reason).toMatch(/inappropriate/i);
  });
});
