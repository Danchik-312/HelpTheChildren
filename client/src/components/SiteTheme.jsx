import { useEffect } from 'react';
import { useSite } from '../hooks/useContent';
import { fontStack, isTextColor } from '../services/textTypography';

const darkText = '#231B16';
const whiteText = '#FFFFFF';
const lightSurface = '#F3F7E5';

function luminance(color) {
  const weights = [0.2126, 0.7152, 0.0722];
  return weights.reduce((total, weight, index) => {
    const channel = Number.parseInt(color.slice(1 + index * 2, 3 + index * 2), 16) / 255;
    const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    return total + weight * linear;
  }, 0);
}

function contrast(first, second) {
  const a = luminance(first) + 0.05;
  const b = luminance(second) + 0.05;
  return Math.max(a, b) / Math.min(a, b);
}

function readableText(background, preferred) {
  if (isTextColor(preferred) && contrast(background, preferred) >= 4.5) return preferred;
  if (contrast(background, darkText) >= 4.5) return darkText;
  return contrast(background, whiteText) >= 4.5 ? whiteText : '#000000';
}

export default function SiteTheme() {
  const { data } = useSite();
  const brand = data?.organization?.brandColor;
  const accent = data?.organization?.accentColor;
  const text = data?.organization?.textColor;
  const heading = data?.organization?.headingColor;
  const secondary = data?.organization?.secondaryTextColor;
  const headerFooterText = data?.organization?.headerFooterTextColor;
  const bodyFont = fontStack(data?.organization?.bodyFont);
  const headingFont = fontStack(data?.organization?.headingFont);
  const secondaryFont = fontStack(data?.organization?.secondaryFont);
  const headerFooterFont = fontStack(data?.organization?.headerFooterFont);

  useEffect(() => {
    const root = document.documentElement.style;
    const tokens = {};
    if (isTextColor(text)) tokens['--color-text-primary'] = text;
    if (isTextColor(heading)) tokens['--color-heading'] = heading;
    const secondaryColor = isTextColor(secondary) ? secondary : text;
    if (isTextColor(secondaryColor)) tokens['--color-text-secondary'] = secondaryColor;
    if (bodyFont) tokens['--font-body'] = bodyFont;
    if (headingFont) tokens['--font-heading'] = headingFont;
    if (secondaryFont) tokens['--font-secondary'] = secondaryFont;
    if (headerFooterFont) tokens['--font-header-footer'] = headerFooterFont;
    if (isTextColor(headerFooterText)) {
      tokens['--color-header-footer-on-surface'] = readableText(lightSurface, headerFooterText);
    }
    if (isTextColor(brand)) {
      const color = isTextColor(headerFooterText) ? headerFooterText : readableText(brand);
      tokens['--color-brand-orange'] = brand;
      tokens['--color-on-brand-orange'] = color;
      tokens['--brand-icon-invert'] = luminance(color) > luminance(brand) ? '1' : '0';
    }
    if (isTextColor(accent)) {
      tokens['--color-accent'] = accent;
      tokens['--color-on-accent'] = readableText(accent, text);
      tokens['--color-header-footer-on-accent'] = readableText(accent, headerFooterText);
      if (isTextColor(heading)) tokens['--color-heading-on-accent'] = readableText(accent, heading);
      if (isTextColor(secondary)) tokens['--color-secondary-on-accent'] = readableText(accent, secondary);
    }
    for (const [name, value] of Object.entries(tokens)) root.setProperty(name, value);
    return () => Object.keys(tokens).forEach(name => root.removeProperty(name));
  }, [brand, accent, text, heading, secondary, headerFooterText, bodyFont, headingFont, secondaryFont, headerFooterFont]);

  return null;
}
