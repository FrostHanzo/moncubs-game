// .NET's System.Random (the seeded, Knuth subtractive generator) so that anything the Unity
// version builds from a seed (map tile details, music) comes out exactly the same here.
const MBIG = 2147483647, MSEED = 161803398;

export class NetRandom {
  constructor(seed) {
    const SA = new Array(56).fill(0);
    const subtraction = seed === -2147483648 ? 2147483647 : Math.abs(seed | 0);
    let mj = MSEED - subtraction;
    SA[55] = mj;
    let mk = 1;
    for (let i = 1; i < 55; i++) {
      const ii = (21 * i) % 55;
      SA[ii] = mk;
      mk = mj - mk;
      if (mk < 0) mk += MBIG;
      mj = SA[ii];
    }
    for (let k = 1; k < 5; k++)
      for (let i = 1; i < 56; i++) {
        SA[i] = (SA[i] - SA[1 + ((i + 30) % 55)]) | 0;
        if (SA[i] < 0) SA[i] += MBIG;
      }
    this.SA = SA; this.inext = 0; this.inextp = 21;
  }
  InternalSample() {
    let a = this.inext, b = this.inextp;
    if (++a >= 56) a = 1;
    if (++b >= 56) b = 1;
    let r = this.SA[a] - this.SA[b];
    if (r === MBIG) r--;
    if (r < 0) r += MBIG;
    this.SA[a] = r; this.inext = a; this.inextp = b;
    return r;
  }
  Sample() { return this.InternalSample() * (1.0 / MBIG); }
  NextDouble() { return this.Sample(); }
  // Next(), Next(max) or Next(min, max)
  Next(a, b) {
    if (a === undefined) return this.InternalSample();
    if (b === undefined) return Math.trunc(this.Sample() * a);
    const range = b - a;
    return Math.trunc(this.Sample() * range) + a;   // ranges in this game are small
  }
}
