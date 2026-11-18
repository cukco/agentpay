export function combine(reference: number, real: number | null, distinctBuyers: number) {
  const cold = real === null || distinctBuyers === 0;
  return { score: Math.round(cold ? reference : (8 * reference + distinctBuyers * real) / (8 + distinctBuyers)),
    flags: cold ? 1 : 0 };
}
