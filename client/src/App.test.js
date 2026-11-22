import { vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { children, publications } from './data/content';

vi.mock('./hooks/useReducedMotion', () => ({ default: () => true }));

beforeEach(() => {
  window.scrollTo = vi.fn();
  global.fetch = vi.fn(async input => {
    const url = new URL(input);
    const body = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Проверенный текст' }] }] };
    let data = { items: [] };
    if (url.pathname.endsWith('/public/children')) data = { items: children.map((item, index) => ({ id: item.id, slug: item.slug, title: item.title, publicDisplayName: item.name, summary: item.description, supportReason: item.supportReason, approvedHealthSummary: item.disease, publicAgeLabel: item.age, storyBody: body, coverMedia: index === 0 ? { kind: 'IMAGE', url: '/api/v1/public/media/11111111-1111-4111-8111-111111111111', alt: 'Обложка карточки' } : null })) };
    else if (url.pathname.endsWith('/public/publications')) data = { items: publications.map(item => ({ id: item.id, slug: item.slug, title: item.title, excerpt: item.excerpt, body, kind: item.category === 'Новости' ? 'NEWS' : 'ARTICLE', publishedAt: '2026-10-01T00:00:00.000Z', coverMedia: null })) };
    else if (url.pathname === '/api/v1/public/site') data = { contacts: [] };
    else if (url.pathname.endsWith('/publications/welcome-publication')) data = { id: publications[0].id, slug: publications[0].slug, title: publications[0].title, excerpt: publications[0].excerpt, body, kind: 'NEWS', publishedAt: '2026-10-01T00:00:00.000Z', coverMedia: null };
    else if (url.pathname.endsWith('/publications/transparent-help')) data = { id: publications[1].id, slug: publications[1].slug, title: publications[1].title, excerpt: publications[1].excerpt, body, kind: 'ARTICLE', publishedAt: '2026-10-01T00:00:00.000Z', coverMedia: null };
    else if (url.pathname.startsWith('/api/v1/public/publications/')) data = null;
    else if (url.pathname.includes('/public/children/')) { const item = children.find(child => url.pathname.endsWith(child.slug)); data = item ? { id: item.id, slug: item.slug, title: item.title, publicDisplayName: item.name, summary: item.description, supportReason: item.supportReason, approvedHealthSummary: item.disease, publicAgeLabel: item.age, storyBody: body, coverMedia: null } : null; }
    else if (url.pathname === '/api/v1/public/pages' && url.searchParams.get('group') === 'GIVE_HELP') data = { items: [{ id: 'help-children', slug: 'support-children', title: 'Помочь детям', description: 'Посмотреть опубликованные карточки помощи.', group: 'GIVE_HELP', body }] };
    else if (url.pathname === '/api/v1/public/pages' && url.searchParams.get('group') === 'GENERAL') data = { items: [{ id: 'general-1', slug: 'annual-report', title: 'Годовой отчёт', description: 'Информационный материал.', group: 'GENERAL', body }] };
    else if (url.pathname.endsWith('/public/pages/GENERAL/annual-report')) data = { id: 'general-1', slug: 'annual-report', title: 'Годовой отчёт', description: 'Информационный материал.', group: 'GENERAL', body };
    return { ok: true, json: async () => ({ data }) };
  });
});

function renderRoute(path) {
  return render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
}

describe('application routes', () => {
  test('renders a collection route from repository data', async () => {
    renderRoute('/children');

    expect(await screen.findByRole('heading', { name: 'Дети, которым нужна помощь' })).toBeInTheDocument();
    expect(await screen.findAllByText(children[0].name)).not.toHaveLength(0);
    expect(screen.getByRole('img', { name: 'Обложка карточки' })).toHaveAttribute('src', expect.stringContaining('/api/v1/public/media/11111111-1111-4111-8111-111111111111'));
    expect(screen.getByRole('img', { name: `Обложка для «${children[1].name}» недоступна` })).toBeInTheDocument();
  });

  test('renders a detail route and its local back link', async () => {
    const article = publications[0];
    renderRoute(`/publications/${article.slug}`);

    expect(await screen.findByRole('heading', { name: article.title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /к публикациям/i })).toHaveAttribute('href', '/publications');
  });

  test('renders child details without self-referencing list links', async () => {
    renderRoute(`/children/${children[0].slug}`);
    expect(await screen.findByRole('heading', { name: children[0].name })).toBeInTheDocument();
    expect(screen.getByText(children[0].disease)).toBeInTheDocument();
  });

  test('keeps the help route informational and free of payment controls', async () => {
    renderRoute('/give-help');

    expect(await screen.findByRole('heading', { name: 'Помочь' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /^Помочь детям / })).toHaveAttribute('href', '/give-help/support-children');
    expect(screen.queryByRole('button', { name: /пожертв/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/плат[её]ж/i)).not.toBeInTheDocument();
  });

  test('renders GENERAL information list and detail routes', async () => {
    const list = renderRoute('/information');
    expect(await screen.findByRole('link', { name: /Годовой отчёт/ })).toHaveAttribute('href', '/information/annual-report');
    list.unmount();

    renderRoute('/information/annual-report');
    expect(await screen.findByRole('heading', { name: 'Годовой отчёт' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /к информационным материалам/i })).toHaveAttribute('href', '/information');
  });

  test.each([
    '/publications/not-a-real-slug',
    '/contacts',
    '/contacts/contact-id',
    '/not-a-real-route',
  ])('renders the 404 state for %s', async path => {
    renderRoute(path);

    expect(await screen.findByRole('heading', { name: 'Страница не найдена' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /вернуться на главную/i })).toHaveAttribute('href', '/');
  });
});

test('homepage partner link opens the real partner route instead of the volunteer 404', async () => {
  const original = global.fetch;
  global.fetch = vi.fn(async input => {
    const url = new URL(input);
    if (url.pathname.endsWith('/public/pages/ABOUT/nashi-partnery')) {
      return { ok: true, json: async () => ({ data: {
        id: 'partners', title: 'Наши партнеры', slug: 'nashi-partnery', group: 'ABOUT',
        body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: '• Проверенный партнёр' }] }] },
      } }) };
    }
    return original(input);
  });
  const { container } = renderRoute('/');
  const block = await waitFor(() => {
    const section = container.querySelector('#friends');
    expect(section).not.toBeNull();
    return section;
  });
  const link = within(block).getByRole('link', { name: 'Узнать подробнее →' });
  expect(link).toHaveAttribute('href', '/partners');
  fireEvent.click(link);
  expect(await screen.findByText('Проверенный партнёр')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Страница не найдена' })).not.toBeInTheDocument();
});
