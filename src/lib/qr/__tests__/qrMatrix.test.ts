import { QR_MAX_BYTES, qrMatrix, qrPath } from '../qrMatrix';

const LINK = 'https://app.learnrithm.com/live/ABC234';
const rows = (m: boolean[][]) => m.map((r) => r.map((b) => (b ? '#' : '.')).join(''));

describe('qrMatrix', () => {
  it('picks the smallest version that fits (level M)', () => {
    expect(qrMatrix('A')!.length).toBe(21); // v1
    expect(qrMatrix(LINK)!.length).toBe(29); // v3: 38 bytes
    expect(qrMatrix('z'.repeat(QR_MAX_BYTES))!.length).toBe(37); // v5
  });

  it('refuses empty and too-long text', () => {
    expect(qrMatrix('')).toBeNull();
    expect(qrMatrix('z'.repeat(QR_MAX_BYTES + 1))).toBeNull();
  });

  it('draws the three finder patterns, timing line and dark module', () => {
    const m = qrMatrix(LINK)!;
    const n = m.length;
    const finder = ['#######', '#.....#', '#.###.#', '#.###.#', '#.###.#', '#.....#', '#######'];
    const r = rows(m);
    for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      expect(r.slice(y, y + 7).map((row) => row.slice(x, x + 7))).toEqual(finder);
    }
    for (let i = 8; i < n - 8; i++) expect(m[6][i]).toBe(i % 2 === 0);
    expect(m[n - 8][8]).toBe(true);
  });

  // Checked module-for-module against an independent encoder (toqr, level M)
  // when this was written; these rows pin that output.
  it('encodes the join link exactly (mask 4)', () => {
    const r = rows(qrMatrix(LINK, 4)!);
    expect(r.slice(0, 9)).toEqual([
      '#######.###.##.#.##.#.#######',
      '#.....#..##...#..#.#..#.....#',
      '#.###.#..##.#.#.##..#.#.###.#',
      '#.###.#.#..#.#.#..##..#.###.#',
      '#.###.#.##...#.#..#...#.###.#',
      '#.....#.###.##..#####.#.....#',
      '#######.#.#.#.#.#.#.#.#######',
      '........#.#.#...###..........',
      '#...#.####...##..#..######..#',
    ]);
    expect(r.join('').split('#').length - 1).toBe(465);
  });

  it('is deterministic and every mask keeps the function patterns', () => {
    expect(rows(qrMatrix(LINK)!)).toEqual(rows(qrMatrix(LINK)!));
    for (let mask = 0; mask < 8; mask++) {
      const m = qrMatrix(LINK, mask)!;
      expect(rows(m)[0].slice(0, 7)).toBe('#######');
      expect(m[m.length - 8][8]).toBe(true);
    }
  });

  it('turns the matrix into one SVG path with a quiet zone', () => {
    const { d, size } = qrPath([[true, true, false], [false, false, true], [false, false, false]], 2);
    expect(size).toBe(7);
    expect(d).toBe('M2 2h2v1h-2zM4 3h1v1h-1z');
  });
});
