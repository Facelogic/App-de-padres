export const percent = (fraction: number) => `${String(Math.round(fraction * 100))} %`;
export const plural = (n: number, one: string, many = `${one}s`) =>
  `${String(n)} ${n === 1 ? one : many}`;
