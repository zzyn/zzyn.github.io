// The eight trigrams in 先天八卦 order; `lines` run bottom → top (1 = solid yang, 0 = broken yin).
export const TRIGRAMS = [
  { name: '乾', lines: [1, 1, 1] },
  { name: '兑', lines: [1, 1, 0] },
  { name: '离', lines: [1, 0, 1] },
  { name: '震', lines: [1, 0, 0] },
  { name: '巽', lines: [0, 1, 1] },
  { name: '坎', lines: [0, 1, 0] },
  { name: '艮', lines: [0, 0, 1] },
  { name: '坤', lines: [0, 0, 0] },
] as const;
