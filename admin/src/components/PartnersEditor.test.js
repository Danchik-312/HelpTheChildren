import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import PartnersEditor from './PartnersEditor';
import { readPartnerDocument, writePartnerDocument } from './partnerDocument';

const logoId = '123e4567-e89b-42d3-a456-426614174000';
const replacementId = '123e4567-e89b-42d3-a456-426614174001';
const paragraph = text => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const heading = text => ({ type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text }] });
const image = { type: 'image', attrs: { mediaId: logoId, alt: 'Первый' } };
const body = { type: 'doc', content: [
  paragraph('Наши партнеры:'), paragraph('•'), heading('Первый'), image, paragraph('• Второй'), paragraph('Спасибо за помощь!'),
] };

vi.mock('./PrivateMediaPreview', () => ({ default: ({ media, alt, className }) => <img data-media-id={media.id} alt={alt} className={className} /> }));
vi.mock('./RichTextEditor', () => ({ default: () => <div>Текстовый редактор</div> }));
vi.mock('./MediaPicker', () => ({ default: ({ onChange, onClose }) => <div role="dialog"><button type="button" onClick={() => {
  onChange({ id: replacementId, kind: 'IMAGE' }); onClose();
}}>Выбрать тестовый логотип</button></div> }));

function Harness({ onChange = () => {}, disabled = false }) {
  const [value, setValue] = useState(body);
  return <PartnersEditor value={value} title="Наши партнеры" disabled={disabled} onChange={next => { setValue(next); onChange(next); }} />;
}

test('roundtrips existing mixed content without changes until the editor is used', () => {
  expect(writePartnerDocument(readPartnerDocument(body, 'Наши партнеры'))).toEqual(body);
});

test('filters entries and permits editing a name with spaces without losing the other partners or the thanks', () => {
  const changed = vi.fn();
  render(<Harness onChange={changed} />);
  expect(changed).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Поиск партнёра'), { target: { value: 'второй' } });
  const list = screen.getByRole('list', { name: 'Список партнёров для редактирования' });
  expect(within(list).getAllByRole('button')).toHaveLength(1);
  fireEvent.click(within(list).getByRole('button'));
  const input = screen.getByLabelText('Название партнёра');
  fireEvent.change(input, { target: { value: 'Новое ' } });
  expect(input).toHaveValue('Новое ');
  fireEvent.change(input, { target: { value: 'Новое имя' } });
  const saved = changed.mock.lastCall[0];
  expect(readPartnerDocument(saved, 'Наши партнеры').partners.map(item => item.name)).toEqual(['Первый', 'Новое имя']);
  expect(saved.content.at(-1)).toEqual(paragraph('Спасибо за помощь!'));
});

test('replaces a logo, removes its relation, reorders entries and retains the state on reopening', () => {
  const changed = vi.fn();
  const view = render(<Harness onChange={changed} />);
  fireEvent.click(screen.getByRole('button', { name: 'Заменить логотип' }));
  fireEvent.click(screen.getByRole('button', { name: 'Выбрать тестовый логотип' }));
  expect(screen.getByAltText('Логотип — Первый')).toHaveAttribute('data-media-id', replacementId);
  fireEvent.click(screen.getByRole('button', { name: 'Переместить ниже' }));
  const reordered = changed.mock.lastCall[0];
  expect(readPartnerDocument(reordered, 'Наши партнеры').partners.map(item => item.name)).toEqual(['Второй', 'Первый']);
  fireEvent.click(screen.getByRole('button', { name: 'Убрать логотип' }));
  const saved = changed.mock.lastCall[0];
  expect(saved.content.some(node => node.type === 'image')).toBe(false);
  view.unmount();
  render(<PartnersEditor title="Наши партнеры" value={saved} onChange={() => {}} />);
  expect(screen.getByRole('list', { name: 'Список партнёров для редактирования' }).textContent).toContain('1. Второй');
});

test('adds a partner, keeps an empty name editable and removes the selected entry', () => {
  const changed = vi.fn();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(<Harness onChange={changed} />);
  fireEvent.click(screen.getByRole('button', { name: 'Добавить партнёра' }));
  expect(screen.getByLabelText('Название партнёра')).toHaveValue('Новый партнёр');
  fireEvent.change(screen.getByLabelText('Название партнёра'), { target: { value: '' } });
  expect(screen.getByLabelText('Название партнёра')).toHaveValue('');
  expect(screen.getByLabelText('Название партнёра')).toBeInvalid();
  expect(screen.getByRole('button', { name: 'Добавить партнёра' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Удалить партнёра' }));
  expect(readPartnerDocument(changed.mock.lastCall[0], 'Наши партнеры').partners).toHaveLength(2);
  vi.restoreAllMocks();
});

test('disables mutations while saving', () => {
  render(<Harness disabled />);
  expect(screen.getByRole('button', { name: 'Добавить партнёра' })).toBeDisabled();
  expect(screen.getByLabelText('Название партнёра')).toBeDisabled();
});
