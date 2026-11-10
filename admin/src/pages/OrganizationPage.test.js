import { vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { siteApi } from '../api/contentApi';
import OrganizationPage from './OrganizationPage';

vi.mock('../api/contentApi', async importOriginal => ({
  ...await importOriginal(),
  siteApi: { get: vi.fn(), updateOrganization: vi.fn() },
}));
const auth = vi.hoisted(() => ({ role: 'ADMIN' }));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: { role: auth.role } }) }));

beforeEach(() => { auth.role = 'ADMIN'; vi.clearAllMocks(); });

test('показывает текст сохранённого документа и не перезаписывает его при изменении названия', async () => {
  const description = { type: 'doc', content: [{ type: 'paragraph', content: [
    { type: 'text', text: 'О фонде', marks: [{ type: 'textColor', attrs: { color: '#DC6601' } }] },
  ] }] };
  siteApi.get.mockResolvedValue({ organization: { displayName: 'Фонд', shortDescription: 'Кратко', description } });
  siteApi.updateOrganization.mockResolvedValue({});
  render(<OrganizationPage />);
  const field = await screen.findByRole('textbox', { name: 'Полное описание' });
  expect(field.tagName).toBe('TEXTAREA');
  expect(field).toHaveValue('О фонде');
  fireEvent.change(field, { target: { value: 'Временная правка' } });
  fireEvent.change(field, { target: { value: 'О фонде' } });
  const name = await screen.findByLabelText('Название организации');
  fireEvent.change(name, { target: { value: 'Новый фонд' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await waitFor(() => expect(siteApi.updateOrganization).toHaveBeenCalledWith(expect.objectContaining({ displayName: 'Новый фонд' })));
  expect(siteApi.updateOrganization.mock.calls[0][0]).not.toHaveProperty('description');
});

test('показывает старые абзацы и сохраняет изменённый текст с пустыми строками', async () => {
  siteApi.get.mockResolvedValue({ organization: { displayName: 'Фонд', description: [
    { type: 'paragraph', text: 'О фонде' },
    { type: 'paragraph', text: '' },
    { type: 'paragraph', text: 'Второй абзац' },
  ] } });
  siteApi.updateOrganization.mockResolvedValue({});
  render(<OrganizationPage />);
  const field = await screen.findByRole('textbox', { name: 'Полное описание' });
  expect(field).toHaveValue('О фонде\n\nВторой абзац');
  fireEvent.change(field, { target: { value: 'Описание фонда\n\nВторой абзац' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await waitFor(() => expect(siteApi.updateOrganization).toHaveBeenCalledWith(expect.objectContaining({
    description: { type: 'doc', content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Описание фонда' }] },
      { type: 'paragraph' },
      { type: 'paragraph', content: [{ type: 'text', text: 'Второй абзац' }] },
    ] },
  })));
});

test('отправляет null при явной очистке описания', async () => {
  siteApi.get.mockResolvedValue({ organization: { displayName: 'Фонд', description: [{ type: 'paragraph', text: 'О фонде' }] } });
  siteApi.updateOrganization.mockResolvedValue({});
  render(<OrganizationPage />);
  const field = await screen.findByRole('textbox', { name: 'Полное описание' });
  fireEvent.change(field, { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await waitFor(() => expect(siteApi.updateOrganization).toHaveBeenCalledWith(expect.objectContaining({ description: null })));
});

test('для редактора форма доступна только для чтения', async () => {
  auth.role = 'EDITOR';
  siteApi.get.mockResolvedValue({ organization: { displayName: 'Фонд' } });
  render(<OrganizationPage />);
  expect(await screen.findByText(/Доступ только для чтения/)).toBeInTheDocument();
  expect(screen.getByLabelText('Название организации')).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Сохранить' })).not.toBeInTheDocument();
});

test('показывает текущие цвета до обновления API без возможности отправить их на сохранение', async () => {
  siteApi.get.mockResolvedValue({ organization: { displayName: 'Фонд' } });
  siteApi.updateOrganization.mockResolvedValue({});
  render(<OrganizationPage />);
  expect(await screen.findByLabelText('Фон шапки и подвала')).toHaveValue('#DC6601');
  expect(screen.getByLabelText('Фон Hero и акцентов')).toBeDisabled();
  expect(screen.getByLabelText('Цвет заголовков')).toBeDisabled();
  expect(screen.getByRole('combobox', { name: 'Шрифт: Основной текст' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  expect(siteApi.updateOrganization.mock.calls[0][0]).not.toHaveProperty('brandColor');
  expect(siteApi.updateOrganization.mock.calls[0][0]).not.toHaveProperty('headingColor');
});

test('загружает и сохраняет цвета в HEX, когда API поддерживает настройки', async () => {
  siteApi.get.mockResolvedValue({ organization: { displayName: 'Фонд', brandColor: '#dc6601', accentColor: '#bfff00' } });
  siteApi.updateOrganization.mockResolvedValue({ brandColor: '#162030', accentColor: '#ab12cd' });
  render(<OrganizationPage />);
  const brand = await screen.findByLabelText('Фон шапки и подвала');
  fireEvent.change(brand, { target: { value: '#162030' } });
  const accent = screen.getByLabelText('Фон Hero и акцентов');
  fireEvent.change(accent, { target: { value: 'invalid' } });
  expect(accent).toBeInvalid();
  fireEvent.change(accent, { target: { value: '#ab12cd' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await waitFor(() => expect(siteApi.updateOrganization).toHaveBeenCalledWith(expect.objectContaining({ brandColor: '#162030', accentColor: '#AB12CD' })));
  expect(await screen.findByRole('status')).toBeInTheDocument();
  expect(accent).toHaveValue('#AB12CD');
});

test('сохраняет основной цвет, восстанавливает его при открытии и сбрасывает в null', async () => {
  let organization = { displayName: 'Фонд', textColor: null };
  siteApi.get.mockImplementation(async () => ({ organization }));
  siteApi.updateOrganization.mockImplementation(async update => (organization = { ...organization, ...update }));
  const view = render(<OrganizationPage />);
  const field = await screen.findByLabelText('Основной цвет текста');
  expect(field).toBeEnabled();
  fireEvent.change(field, { target: { value: '#16254a' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await screen.findByRole('status');
  expect(organization.textColor).toBe('#16254A');

  view.unmount();
  render(<OrganizationPage />);
  expect(await screen.findByLabelText('Основной цвет текста')).toHaveValue('#16254A');
  fireEvent.click(screen.getByRole('button', { name: 'Сбросить цвет текста и шрифт: Основной текст' }));
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await screen.findByRole('status');
  expect(organization.textColor).toBeNull();
});

test('сохраняет цвета и шрифты отдельно для каждой группы', async () => {
  const stored = {
    displayName: 'Фонд', textColor: '#231B16', bodyFont: 'tahoma',
    headingColor: '#16254A', headingFont: 'georgia', secondaryTextColor: null, secondaryFont: null,
  };
  siteApi.get.mockResolvedValue({ organization: stored });
  siteApi.updateOrganization.mockImplementation(async update => ({ ...stored, ...update }));
  render(<OrganizationPage />);
  expect(await screen.findByLabelText('Цвет заголовков')).toHaveValue('#16254A');
  expect(screen.getByRole('combobox', { name: 'Шрифт: Заголовки' })).toHaveValue('georgia');
  fireEvent.change(screen.getByLabelText('Цвет второстепенного текста'), { target: { value: '#39454f' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Шрифт: Второстепенный текст' }), { target: { value: 'verdana' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сбросить цвет текста и шрифт: Заголовки' }));
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await screen.findByRole('status');
  expect(siteApi.updateOrganization).toHaveBeenCalledWith(expect.objectContaining({
    textColor: '#231B16', bodyFont: 'tahoma', headingColor: null, headingFont: null,
    secondaryTextColor: '#39454F', secondaryFont: 'verdana',
  }));
});

test('группирует фоны и позволяет сбросить шапку и подвал отдельно от основного сайта', async () => {
  let organization = {
    displayName: 'Фонд', brandColor: '#FFE1B0', accentColor: '#BFFF00',
    headerFooterTextColor: '#412266', headerFooterFont: 'georgia', bodyFont: 'tahoma', textColor: '#234F33',
  };
  siteApi.get.mockImplementation(async () => ({ organization }));
  siteApi.updateOrganization.mockImplementation(async update => (organization = { ...organization, ...update }));
  const view = render(<OrganizationPage />);
  const headerFooter = within(await screen.findByRole('group', { name: 'Шапка и подвал' }));
  const mainSite = within(screen.getByRole('group', { name: 'Основной сайт' }));
  expect(headerFooter.getByLabelText('Фон шапки и подвала')).toHaveValue('#FFE1B0');
  expect(mainSite.getByLabelText('Фон Hero и акцентов')).toHaveValue('#BFFF00');
  expect(mainSite.getByRole('group', { name: 'Заголовки' })).toBeInTheDocument();
  fireEvent.change(headerFooter.getByLabelText('Цвет текста шапки и подвала'), { target: { value: '#123abc' } });
  fireEvent.change(headerFooter.getByRole('combobox'), { target: { value: 'verdana' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await screen.findByRole('status');
  expect(organization).toMatchObject({ headerFooterTextColor: '#123ABC', headerFooterFont: 'verdana', bodyFont: 'tahoma' });

  view.unmount();
  render(<OrganizationPage />);
  expect(await screen.findByLabelText('Цвет текста шапки и подвала')).toHaveValue('#123ABC');
  fireEvent.click(screen.getByRole('button', { name: 'Сбросить цвет текста и шрифт: Шапка и подвал' }));
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
  await screen.findByRole('status');
  expect(organization).toMatchObject({ headerFooterTextColor: null, headerFooterFont: null, bodyFont: 'tahoma', textColor: '#234F33' });
});
