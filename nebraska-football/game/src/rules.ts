// Pure game rules (no rendering). Field: yard line 0 = own goal line, 100 = opponent goal line.
export interface DriveState { spot: number; down: number; toGo: number; firstDownAt: number; points: number; over: boolean; result?: 'td' | 'turnover' | 'downs' | 'safety'; }
export type PlayEnd = 'tackle' | 'touchdown' | 'incomplete' | 'turnover';

export function newDrive(start = 25): DriveState {
  return { spot: start, down: 1, toGo: 10, firstDownAt: start + 10, points: 0, over: false };
}

/** Apply the end of a play. Returns a short result label. */
export function endPlay(s: DriveState, kind: PlayEnd, endSpot: number): string {
  if (kind === 'touchdown' || endSpot >= 100) { s.points += 7; s.over = true; s.result = 'td'; return 'TOUCHDOWN!'; }
  if (kind === 'turnover') { s.spot = Math.min(100, Math.max(0, endSpot)); s.over = true; s.result = 'turnover'; return 'TURNOVER!'; }
  if (kind === 'incomplete') endSpot = s.spot;
  s.spot = Math.max(0, endSpot);
  if (kind === 'tackle' && s.spot <= 0) { s.over = true; s.result = 'safety'; return 'SAFETY'; }
  if (s.spot >= s.firstDownAt) {
    s.down = 1; s.firstDownAt = Math.min(100, s.spot + 10);
    s.toGo = s.firstDownAt - s.spot;
    return 'FIRST DOWN!';
  }
  s.down += 1;
  if (s.down > 4) { s.over = true; s.result = 'downs'; return 'TURNOVER ON DOWNS'; }
  s.toGo = Math.ceil(s.firstDownAt - s.spot);
  return kind === 'incomplete' ? 'INCOMPLETE' : 'TACKLED';
}

export function downText(s: DriveState): string {
  const n = ['', '1st', '2nd', '3rd', '4th'][s.down];
  return `${n} & ${s.firstDownAt >= 100 ? 'Goal' : Math.max(1, Math.ceil(s.toGo))}  ·  Ball on ${s.spot < 50 ? 'own ' + Math.round(s.spot) : 'opp ' + Math.round(100 - s.spot)}`;
}
