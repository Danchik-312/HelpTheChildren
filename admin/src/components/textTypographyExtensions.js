import { Mark } from '@tiptap/core';
import { fontStack, isTextColor } from './textTypography';

export const TextColor = Mark.create({
  name: 'textColor',
  addAttributes() {
    return { color: { default: null, rendered: false, parseHTML: () => null } };
  },
  parseHTML() {
    return [{
      tag: 'span[data-text-color]',
      getAttrs: element => {
        const color = element.getAttribute('data-text-color');
        return isTextColor(color) ? { color: color.toUpperCase() } : false;
      },
    }];
  },
  renderHTML({ mark }) {
    const { color } = mark.attrs;
    return isTextColor(color)
      ? ['span', { 'data-text-color': color, style: `color: ${color}` }, 0]
      : ['span', 0];
  },
});

export const FontFamily = Mark.create({
  name: 'fontFamily',
  addAttributes() {
    return { family: { default: null, rendered: false, parseHTML: () => null } };
  },
  parseHTML() {
    return [{
      tag: 'span[data-font-family]',
      getAttrs: element => {
        const family = element.getAttribute('data-font-family');
        return fontStack(family) ? { family } : false;
      },
    }];
  },
  renderHTML({ mark }) {
    const { family } = mark.attrs;
    const stack = fontStack(family);
    return stack
      ? ['span', { 'data-font-family': family, style: `font-family: ${stack}` }, 0]
      : ['span', 0];
  },
});
