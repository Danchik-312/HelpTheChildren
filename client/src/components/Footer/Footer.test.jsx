import { vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import Footer from './Footer';
import { useSite } from '../../hooks/useContent';

vi.mock('react-router-dom', () => ({ Link: ({ children, to, ...props }) => <a href={to} {...props}>{children}</a> }));
vi.mock('../../hooks/useContent', () => ({ useSite: vi.fn() }));
const site = {
  organization: { displayName: 'Help The Children' },
  contacts: [
    { id: 'phone', type: 'PHONE', label: 'Телефон', value: '+996 555 000 000', href: 'tel:+996555000000' },
    { id: 'address', type: 'ADDRESS', label: 'Адрес', value: 'Бишкек, улица Примерная, 1', href: null },
  ],
};
beforeEach(() => useSite.mockReturnValue({ data: site }));

function socialContact(id, href, extra = {}) {
  return { id, type: 'SOCIAL', label: id, value: `Профиль ${id}`, href, ...extra };
}

test('footer preserves CMS contacts, lazy map and full-container copyright', () => {
  render(<Footer />);
  expect(screen.getByRole('link', { name: '+996 555 000 000' })).toHaveAttribute('href', 'tel:+996555000000');
  expect(screen.getByText('Бишкек, улица Примерная, 1')).toBeInTheDocument();
  const map = screen.getByTitle('Офис Help The Children: Бишкек, улица Примерная, 1');
  expect(map).toHaveAttribute('loading', 'lazy');
  expect(map).toHaveAttribute('src', expect.stringContaining('output=embed'));
  expect(screen.queryByRole('navigation', { name: 'Навигация в подвале' })).not.toBeInTheDocument();
  const copyright = screen.getByText(new RegExp(`© ${new Date().getFullYear()} Help The Children`));
  expect(copyright.parentElement.parentElement).toBe(screen.getByRole('contentinfo'));
  expect(copyright.parentElement).toContainElement(map);
  expect(map.parentElement).not.toContainElement(copyright);
  expect(screen.queryByRole('list', { name: 'Социальные сети фонда' })).not.toBeInTheDocument();
});

test('shows an address fallback without losing available contacts', () => {
  useSite.mockReturnValue({ data: { ...site, contacts: site.contacts.filter(contact => contact.type !== 'ADDRESS') } });
  const { container } = render(<Footer />);
  expect(container.querySelector('iframe')).toBeNull();
  expect(screen.getByText('Адрес офиса пока не опубликован.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '+996 555 000 000' })).toBeInTheDocument();
});

test('groups public Instagram, WhatsApp and Telegram links as accessible icons', () => {
  const accounts = [
    ['Instagram', 'https://www.instagram.com/fund/'],
    ['WhatsApp', 'https://api.whatsapp.com/send?phone=996555000000'],
    ['Telegram', 'https://t.me/fund'],
  ];
  useSite.mockReturnValue({ data: { ...site, contacts: [
    ...site.contacts,
    ...accounts.map(([name, href]) => socialContact(name, href)),
    socialContact('Скрытый WhatsApp', 'https://wa.me/123', { isPublic: false }),
    socialContact('Незаполненный Telegram', 'https://telegram.me/fund', { value: ' ' }),
  ] } });

  render(<Footer />);
  expect(screen.getByRole('list', { name: 'Социальные сети фонда' })).toBeInTheDocument();
  for (const [name, href] of accounts) {
    const link = screen.getByRole('link', { name: `${name} фонда` });
    expect(link).toHaveAttribute('href', href);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText(`Профиль ${name}`)).not.toBeInTheDocument();
  }
  expect(screen.queryByText('Скрытый WhatsApp')).not.toBeInTheDocument();
  expect(screen.queryByText('Незаполненный Telegram')).not.toBeInTheDocument();
});

test.each([
  ['WhatsApp', 'https://wa.me/996555000000'],
  ['Telegram', 'https://telegram.me/fund'],
])('recognizes the alternate %s domain', (name, href) => {
  useSite.mockReturnValue({ data: { ...site, contacts: [socialContact(name, href)] } });
  render(<Footer />);
  expect(screen.getByRole('link', { name: `${name} фонда` })).toHaveAttribute('href', href);
});

test('preserves safe fallback social links and displays invalid contact links as text', () => {
  const fallback = [
    socialContact('Другая сеть', 'https://example.org/profile'),
    socialContact('Другой домен', 'https://fakeinstagram.com/fund'),
    socialContact('Поддельный домен', 'https://instagram.com.example.org/fund'),
  ];
  const invalid = [
    socialContact('Отсутствует ссылка', null),
    socialContact('HTTP', 'http://instagram.com/fund'),
    socialContact('Учётные данные', 'https://example.org@instagram.com/fund'),
    socialContact('JavaScript', 'javascript:alert(1)'),
    socialContact('Обратная черта', '/\\instagram.com/fund'),
    socialContact('Управляющий символ', '/\t/instagram.com/fund'),
  ];
  useSite.mockReturnValue({ data: { ...site, contacts: [...fallback, ...invalid] } });

  render(<Footer />);
  expect(screen.queryByRole('list', { name: 'Социальные сети фонда' })).not.toBeInTheDocument();
  for (const contact of fallback) {
    expect(screen.getByRole('link', { name: contact.value })).toHaveAttribute('href', contact.href);
  }
  for (const contact of invalid) {
    expect(screen.getByText(contact.value)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: contact.value })).not.toBeInTheDocument();
  }
});
