// XP rules + level thresholds land in I-01 / I-02. Stub for now so the
// import path is stable; calling these throws to fail loudly.
export const xpFor = (_action: string): number => {
  throw new Error('xpFor() not implemented yet — see stage I-01');
};

export const levelFor = (_xpTotal: number): number => {
  throw new Error('levelFor() not implemented yet — see stage I-02');
};
