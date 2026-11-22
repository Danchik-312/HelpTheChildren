import { vi } from 'vitest';
import { render } from '@testing-library/react';
import { useSite } from '../hooks/useContent';
import SiteTheme from './SiteTheme';

vi.mock('../hooks/useContent', () => ({ useSite: vi.fn() }));

test('applies stored colors with accessible foregrounds and restores defaults on unmount', () => {
  useSite.mockReturnValue({ data: { organization: { brandColor: '#141414', accentColor: '#FFFFE0' } } });
  const { unmount } = render(<SiteTheme />);
  const style = document.documentElement.style;
  expect(style.getPropertyValue('--color-brand-orange')).toBe('#141414');
  expect(style.getPropertyValue('--color-on-brand-orange')).toBe('#FFFFFF');
  expect(style.getPropertyValue('--brand-icon-invert')).toBe('1');
  expect(style.getPropertyValue('--color-accent')).toBe('#FFFFE0');
  expect(style.getPropertyValue('--color-on-accent')).toBe('#231B16');
  unmount();
  expect(style.getPropertyValue('--color-accent')).toBe('');
  expect(style.getPropertyValue('--color-brand-orange')).toBe('');
});

test('keeps CSS defaults when settings are missing or malformed', () => {
  useSite.mockReturnValue({ data: { organization: { brandColor: 'url(example.test)', accentColor: ['#123456'], textColor: 'var(--color)' } } });
  render(<SiteTheme />);
  expect(document.documentElement.style.getPropertyValue('--color-brand-orange')).toBe('');
  expect(document.documentElement.style.getPropertyValue('--color-accent')).toBe('');
  expect(document.documentElement.style.getPropertyValue('--color-text-primary')).toBe('');
});

test('uses the stored text color across the theme when it has contrast and resets on null', () => {
  const organization = { brandColor: '#141414', accentColor: '#BFFF00', textColor: '#16254A' };
  useSite.mockReturnValue({ data: { organization } });
  const { rerender } = render(<SiteTheme />);
  const style = document.documentElement.style;
  expect(style.getPropertyValue('--color-text-primary')).toBe('#16254A');
  expect(style.getPropertyValue('--color-text-secondary')).toBe('#16254A');
  expect(style.getPropertyValue('--color-on-accent')).toBe('#16254A');
  expect(style.getPropertyValue('--color-on-brand-orange')).toBe('#FFFFFF');
  useSite.mockReturnValue({ data: { organization: { ...organization, textColor: null } } });
  rerender(<SiteTheme />);
  expect(style.getPropertyValue('--color-text-primary')).toBe('');
  expect(style.getPropertyValue('--color-on-accent')).toBe('#231B16');
});

test('uses separate typography tokens and ignores unknown font or CSS values', () => {
  const organization = {
    accentColor: '#BFFF00', textColor: '#231B16', headingColor: '#16254A', secondaryTextColor: '#FFFFFF',
    bodyFont: 'tahoma', headingFont: 'georgia', secondaryFont: 'verdana',
  };
  useSite.mockReturnValue({ data: { organization } });
  const { rerender } = render(<SiteTheme />);
  const style = document.documentElement.style;
  expect(style.getPropertyValue('--font-body')).toBe('Tahoma, Geneva, sans-serif');
  expect(style.getPropertyValue('--font-heading')).toContain('Georgia');
  expect(style.getPropertyValue('--font-secondary')).toContain('Verdana');
  expect(style.getPropertyValue('--color-heading-on-accent')).toBe('#16254A');
  expect(style.getPropertyValue('--color-text-secondary')).toBe('#FFFFFF');
  expect(style.getPropertyValue('--color-secondary-on-accent')).toBe('#231B16');
  useSite.mockReturnValue({ data: { organization: { ...organization, headingColor: 'url(bad)', headingFont: 'constructor' } } });
  rerender(<SiteTheme />);
  expect(style.getPropertyValue('--font-heading')).toBe('');
  expect(style.getPropertyValue('--color-heading')).toBe('');
  expect(style.getPropertyValue('--color-heading-on-accent')).toBe('');
});

test('uses the selected header and footer color directly and applies contrast on reset', () => {
  const organization = {
    brandColor: '#FFE1B0', textColor: '#234F33', headingColor: '#16254A', secondaryTextColor: '#5F534A',
    headerFooterTextColor: '#412266', headerFooterFont: 'georgia',
  };
  useSite.mockReturnValue({ data: { organization } });
  const { rerender } = render(<SiteTheme />);
  const style = document.documentElement.style;
  expect(style.getPropertyValue('--color-on-brand-orange')).toBe('#412266');
  expect(style.getPropertyValue('--color-header-footer-on-surface')).toBe('#412266');
  expect(style.getPropertyValue('--font-header-footer')).toContain('Georgia');
  expect(style.getPropertyValue('--color-text-primary')).toBe('#234F33');
  expect(style.getPropertyValue('--color-heading')).toBe('#16254A');
  expect(style.getPropertyValue('--color-text-secondary')).toBe('#5F534A');

  useSite.mockReturnValue({ data: { organization: { ...organization, headerFooterTextColor: '#FFFFFF' } } });
  rerender(<SiteTheme />);
  expect(style.getPropertyValue('--color-on-brand-orange')).toBe('#FFFFFF');
  expect(style.getPropertyValue('--color-header-footer-on-surface')).toBe('#231B16');

  useSite.mockReturnValue({ data: { organization: { ...organization, headerFooterTextColor: null, headerFooterFont: null } } });
  rerender(<SiteTheme />);
  expect(style.getPropertyValue('--color-on-brand-orange')).toBe('#231B16');
  expect(style.getPropertyValue('--color-header-footer-on-surface')).toBe('');
  expect(style.getPropertyValue('--font-header-footer')).toBe('');
});
