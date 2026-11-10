export const fontOptions = [
  ['arial', 'Arial', 'Arial, Helvetica, sans-serif'],
  ['georgia', 'Georgia', "Georgia, 'Times New Roman', serif"],
  ['times-new-roman', 'Times New Roman', "'Times New Roman', Times, serif"],
  ['verdana', 'Verdana', 'Verdana, Geneva, sans-serif'],
  ['tahoma', 'Tahoma', 'Tahoma, Geneva, sans-serif'],
  ['system', 'Системный', 'system-ui, sans-serif'],
];

const fontStacks = new Map(fontOptions.map(([id, , stack]) => [id, stack]));

export const isTextColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
export const fontStack = family => fontStacks.get(family);

export function readTypographyMark(mark) {
  const { type, attrs } = mark;
  if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)
    || Object.keys(mark).length !== 2 || Object.keys(attrs).length !== 1) return null;
  if (type === 'textColor' && isTextColor(attrs.color)) return { color: attrs.color };
  const fontFamily = type === 'fontFamily' ? fontStack(attrs.family) : undefined;
  return fontFamily ? { fontFamily } : null;
}
