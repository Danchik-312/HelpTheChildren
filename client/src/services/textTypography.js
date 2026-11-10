const fontStacks = new Map([
  ['arial', 'Arial, Helvetica, sans-serif'],
  ['georgia', "Georgia, 'Times New Roman', serif"],
  ['times-new-roman', "'Times New Roman', Times, serif"],
  ['verdana', 'Verdana, Geneva, sans-serif'],
  ['tahoma', 'Tahoma, Geneva, sans-serif'],
  ['system', 'system-ui, sans-serif'],
]);

export const fontStack = family => fontStacks.get(family);
export const isTextColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
