/** «Затор»: поле 6×6, червона машина «R» у третьому ряду виїжджає праворуч. */
export const SIZE = 6;

export interface Car {
  id: string;
  row: number;
  col: number;
  len: number;
  horizontal: boolean;
}

export type Band = 'A' | 'B' | 'C' | 'D' | 'E';

/** Поле рядками через «/»: однакова літера — одна машина. Червона завжди перша в списку. */
export function parse(layout: string): Car[] {
  const cars = new Map<string, Car>();
  layout.split('/').forEach((line, row) => {
    [...line].forEach((ch, col) => {
      if (ch === '.') return;
      const car = cars.get(ch);
      if (!car) cars.set(ch, { id: ch, row, col, len: 1, horizontal: true });
      else {
        car.len++;
        car.horizontal = car.row === row;
      }
    });
  });
  return [...cars.values()].sort((a, b) => Number(b.id === 'R') - Number(a.id === 'R'));
}

export const position = (c: Car) => (c.horizontal ? c.col : c.row);
export const moveTo = (c: Car, p: number): Car => (c.horizontal ? { ...c, col: p } : { ...c, row: p });

/** Куди машина може доїхати вздовж своєї смуги: [найменша, найбільша позиція]. */
export function range(cars: Car[], id: string): [number, number] {
  const car = cars.find((c) => c.id === id)!;
  const taken = new Set<number>();
  for (const c of cars) {
    if (c.id === id) continue;
    for (let k = 0; k < c.len; k++) taken.add(c.horizontal ? c.row * SIZE + c.col + k : (c.row + k) * SIZE + c.col);
  }
  const free = (p: number) => !taken.has(car.horizontal ? car.row * SIZE + p : p * SIZE + car.col);
  let lo = position(car);
  let hi = lo;
  while (lo > 0 && free(lo - 1)) lo--;
  while (hi + car.len < SIZE && free(hi + car.len)) hi++;
  return [lo, hi];
}

export const isSolved = (cars: Car[]) => cars[0].col + cars[0].len === SIZE;

/** Найменша кількість ходів (пошук у ширину) або -1, якщо виїхати неможливо. */
export function solve(start: Car[]): number {
  let queue = [start];
  const key = (cars: Car[]) => cars.map(position).join('');
  const seen = new Set([key(start)]);
  for (let depth = 0; queue.length; depth++) {
    const next: Car[][] = [];
    for (const cars of queue) {
      if (isSolved(cars)) return depth;
      cars.forEach((car, i) => {
        const [lo, hi] = range(cars, car.id);
        for (let p = lo; p <= hi; p++) {
          if (p === position(car)) continue;
          const moved = cars.slice();
          moved[i] = moveTo(car, p);
          const k = key(moved);
          if (!seen.has(k)) {
            seen.add(k);
            next.push(moved);
          }
        }
      });
    }
    queue = next;
  }
  return -1;
}

/** Рівні за смугами складності; у коментарі — найменша кількість ходів. */
export const LEVELS: Record<Band, string[]> = {
  A: [
    '....../....../RRA.B./..A.B./....../......', // 3
    '.AA..B/.....B/..RR.B/....../....../......', // 2
    '..BCC./..B.../.RR..A/.....A/.....A/......', // 2
    'BB.C../...C../.RR.A./....A./....A./......', // 2
    '...B../...B../RR.BA./....AC/....AC/.....C', // 3
    '....../....../..RRC./...BC./A..BC./A.....', // 2
  ],
  B: [
    '....../.....C/.RR.DC/...BDC/..EBD./..E.AA', // 5
    '....../..AE../RRAEF./.DDEF./.CC.../..BBB.', // 5
    '....CC/...FF./..RRD./....D./.BBAA./.EE...', // 4
    '....../AAA.BB/.RR.ED/....ED/...CC./......', // 4
    'EE.CC./....F./.RR.FB/D....B/D....B/....AA', // 4
    'CEEEF./C..DFA/.RRD.A/.....A/....BB/......', // 4
  ],
  C: [
    '..G.BB/..GFFF/RR.DA./...DA./.C..E./.C..E.', // 6
    'BBBE../...E../.RRE../AAA.../D..CCC/D.....', // 6
    '..G.EE/AAG.D./B.RRD./B.F.CC/..F.../..F...', // 7
    'HBBECC/H..EF./RR..F./....D./.A..D./.A..GG', // 7
    '....GG/.EEFF./RR.CA./.DDCA./HH.CBB/......', // 6
    '...E../...EGG/RRFB.C/H.FB.C/HDD.AA/H.....', // 7
  ],
  D: [
    'HADDCC/HA..E./.FRREI/.FBBBI/.F...G/.....G', // 8
    '.IDDD./.IC.E./RRCBE./HH.B../.FFBGG/AAA...', // 8
    '.GDDD./.G..II/.RR.FE/J...FE/JHACCE/.HABBB', // 8
    '..IFF./B.IGG./B.RRE./BA.DE./.A.DC./HHH.C.', // 8
    'CCC.H./G.EEHA/G.RRHA/.IIDFF/...DBB/..JJ..', // 9
    'E..BBF/EA..GF/EARRGF/..IDDD/.HIJJJ/.HCC..', // 8
  ],
  E: [
    '..G.E./..GHE./RR.HB./.C.IB./DCFIJJ/D.FAAA', // 12
    '.F..G./.FKKG./.FRRGA/C..EEA/C.BHDD/JJBHII', // 18
    'EE.FFF/K.CC.G/K.RRDG/BBI.DG/.JIAA./.J..HH', // 12
    '...FJJ/IIIFG./RRKFG./D.K.B./D.AABC/EEHH.C', // 19
    '.A.DDG/.A.I.G/.RRI.C/EE..FC/H..BF./HJJB..', // 13
    'HHH.JJ/..DDK./..RRKI/BFFF.I/B.CEAA/..CEGG', // 16
  ],
};
