import { render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import ContentPreviewPage from './ContentPreviewPage';
import { pagesApi } from '../api/contentApi';

vi.mock('../api/contentApi', () => ({
  pagesApi: { preview: vi.fn() }, storiesApi: {}, childrenApi: {}, projectsApi: {},
}));
vi.mock('../components/PrivateMediaPreview', () => ({
  default: ({ alt, className }) => <img alt={alt} className={className} />,
}));
vi.mock('react-router-dom', () => ({
  useParams: () => ({ id: 'partners-id' }),
  Link: ({ to, children, ...props }) => <a href={to} {...props}>{children}</a>,
}));

test('partner page preview uses bounded logo cards and a separate text list', async () => {
  pagesApi.preview.mockResolvedValue({
    id: 'partners-id', group: 'ABOUT', slug: 'nashi-partnery', title: 'Наши партнеры', status: 'PUBLISHED',
    body: { type: 'doc', content: [
      { type: 'paragraph', content: [{ type: 'text', text: '•' }] },
      { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'С логотипом' }] },
      { type: 'image', attrs: { mediaId: '123e4567-e89b-42d3-a456-426614174000', alt: 'Логотип' } },
      { type: 'paragraph', content: [{ type: 'text', text: '• Без логотипа' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Спасибо!' }] },
    ] },
  });
  render(<ContentPreviewPage resource="pages" />);
  const logos = await screen.findByRole('list', { name: 'Предпросмотр партнёров с логотипами' });
  expect(within(logos).getByAltText('Логотип — С логотипом').className).toMatch(/logo/);
  expect(screen.getByRole('list', { name: 'Предпросмотр партнёров без логотипов' })).toHaveTextContent('Без логотипа');
  expect(screen.getByText('Спасибо!')).toBeInTheDocument();
  expect(screen.queryByText('•')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Вернуться к редактированию' })).toHaveAttribute('href', '/pages/partners-id/edit');
});
