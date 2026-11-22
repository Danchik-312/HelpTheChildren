import { vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import RichTextEditor from './RichTextEditor';

vi.mock('./PrivateMediaPreview', () => ({ default: ({ media, alt }) => <img alt={alt} data-media-id={media.id} /> }));

beforeAll(() => {
  Range.prototype.getClientRects = () => [];
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});
afterAll(() => {
  delete Range.prototype.getClientRects;
  delete Range.prototype.getBoundingClientRect;
});

// Keep the real Tiptap/ProseMirror imports; browser layout is outside jsdom's scope.
test('real Tiptap renders JSON, reports toolbar edits and respects read-only state', async () => {
  const onChange = vi.fn();
  const value = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Existing document' }] }] };
  const { container, rerender } = render(<RichTextEditor value={value} onChange={onChange} />);
  await screen.findByText('Existing document');
  const editor = container.querySelector('.tiptap');
  expect(editor).toHaveAttribute('contenteditable', 'true');
  fireEvent.click(screen.getByTitle('Заголовок 2'));
  await waitFor(() => expect(onChange).toHaveBeenCalled());
  const document = onChange.mock.calls.at(-1)[0];
  expect(document.type).toBe('doc');
  // StarterKit can append its trailing empty paragraph after a heading.
  expect(document.content[0]).toEqual({
    type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Existing document' }],
  });
  onChange.mockClear();
  rerender(<RichTextEditor value={document} onChange={onChange} disabled />);
  await waitFor(() => expect(editor).toHaveAttribute('contenteditable', 'false'));
  expect(screen.getByLabelText('Шрифт текста')).toBeDisabled();
  expect(screen.getByTitle('Полужирный')).toBeDisabled();
  expect(onChange).not.toHaveBeenCalled();
  rerender(<RichTextEditor value={document} onChange={onChange} />);
  await waitFor(() => expect(editor).toHaveAttribute('contenteditable', 'true'));
  expect(onChange).not.toHaveBeenCalled();
});

test('applies and reloads typography marks alongside an existing bold link', async () => {
  const onChange = vi.fn();
  const value = { type: 'doc', content: [{ type: 'paragraph', content: [
    { type: 'text', text: 'Selected', marks: [{ type: 'bold' }, { type: 'link', attrs: { href: '/help' } }] },
    { type: 'text', text: ' unchanged' },
  ] }] };
  const view = render(<RichTextEditor value={value} onChange={onChange} />);
  const field = await screen.findByRole('textbox', { name: 'Содержание' });
  act(() => field.editor.commands.setTextSelection({ from: 1, to: 9 }));

  const hex = screen.getByLabelText('HEX цвета текста');
  fireEvent.change(hex, { target: { value: '#12ab34' } });
  fireEvent.click(screen.getByRole('button', { name: 'Применить HEX' }));
  fireEvent.change(screen.getByLabelText('Шрифт текста'), { target: { value: 'georgia' } });
  const saved = onChange.mock.calls.at(-1)[0];
  expect(saved.content[0].content[0].marks).toEqual(expect.arrayContaining([
    { type: 'bold' },
    expect.objectContaining({ type: 'link', attrs: expect.objectContaining({ href: '/help' }) }),
    { type: 'textColor', attrs: { color: '#12AB34' } },
    { type: 'fontFamily', attrs: { family: 'georgia' } },
  ]));
  expect(saved.content[0].content[1]).toEqual({ type: 'text', text: ' unchanged' });

  view.unmount();
  render(<RichTextEditor value={saved} onChange={onChange} />);
  const restored = await screen.findByRole('textbox', { name: 'Содержание' });
  expect(restored.querySelector('a [data-text-color]')).toHaveAttribute('data-text-color', '#12AB34');
  expect(restored.querySelector('[data-font-family]')).toHaveAttribute('data-font-family', 'georgia');
  act(() => restored.editor.commands.setTextSelection({ from: 1, to: 9 }));
  expect(screen.getByLabelText('HEX цвета текста')).toHaveValue('#12AB34');
  expect(screen.getByLabelText('Шрифт текста')).toHaveValue('georgia');
  fireEvent.click(screen.getByRole('button', { name: 'Сбросить цвет и шрифт' }));
  expect(onChange.mock.calls.at(-1)[0].content[0].content[0].marks.map(mark => mark.type).sort()).toEqual(['bold', 'link']);
});

test('loads supported legacy heading levels and strips unapproved typography and organization image paste', async () => {
  const onChange = vi.fn();
  const value = { type: 'doc', content: [{ type: 'heading', attrs: { level: 5 }, content: [{ type: 'text', text: 'Old heading' }] }] };
  render(<RichTextEditor value={value} onChange={onChange} allowImageInsertion={false} />);
  expect(await screen.findByRole('heading', { name: 'Old heading', level: 5 })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Изображение' })).not.toBeInTheDocument();
  const { editor } = screen.getByRole('textbox', { name: 'Содержание' });
  act(() => editor.commands.setContent(
    '<p><span data-text-color="#DC6601" color="red">Saved color</span> <span style="color:red" data-font-family="url(unsafe)">Plain text</span></p><img src="https://example.test/x.png">',
  ));
  const changed = onChange.mock.calls.at(-1)[0];
  expect(changed.content).toEqual([{ type: 'paragraph', content: [
    { type: 'text', text: 'Saved color', marks: [{ type: 'textColor', attrs: { color: '#DC6601' } }] },
    { type: 'text', text: ' Plain text' },
  ] }]);
});

test('formats text across a hard break without sending marks on the break to the API', async () => {
  const value = { type: 'doc', content: [{ type: 'paragraph', content: [
    { type: 'text', text: 'First' }, { type: 'hardBreak' }, { type: 'text', text: 'Second' },
  ] }] };
  const onChange = vi.fn();
  const view = render(<RichTextEditor value={value} onChange={onChange} />);
  const { editor } = await screen.findByRole('textbox', { name: 'Содержание' });
  act(() => editor.commands.setTextSelection({ from: 1, to: 13 }));
  fireEvent.click(screen.getByRole('button', { name: 'Оранжевый' }));
  const saved = onChange.mock.calls.at(-1)[0];
  const marks = [{ type: 'textColor', attrs: { color: '#DC6601' } }];
  expect(saved.content[0].content).toEqual([
    { type: 'text', text: 'First', marks }, { type: 'hardBreak' }, { type: 'text', text: 'Second', marks },
  ]);
  view.rerender(<RichTextEditor value={saved} onChange={onChange} />);
  expect(editor.state.selection.from).toBe(1);
  expect(editor.state.selection.to).toBe(13);
});

test('retains existing inline and block image nodes in their original positions when editing an organization description', async () => {
  const mediaId = '123e4567-e89b-42d3-a456-426614174000';
  const inline = { type: 'image', attrs: { mediaId, alt: 'Inline image', title: null } };
  const block = { type: 'image', attrs: { mediaId, alt: 'Block image', title: null } };
  const value = { type: 'doc', content: [
    { type: 'heading', attrs: { level: 5 }, content: [{ type: 'text', text: 'Heading' }, inline] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Paragraph' }, inline] },
    block,
  ] };
  const onChange = vi.fn();
  render(<RichTextEditor value={value} onChange={onChange} allowImageInsertion={false} />);
  const { editor } = await screen.findByRole('textbox', { name: 'Содержание' });
  const heading = screen.getByRole('heading', { level: 5 });
  expect(heading.querySelector('span[data-node-view-wrapper] img')).toHaveAttribute('alt', 'Inline image');
  expect(screen.getByRole('img', { name: 'Block image' })).toBeInTheDocument();

  act(() => editor.commands.setTextSelection({ from: 1, to: 9 }));
  fireEvent.click(screen.getByRole('button', { name: 'Оранжевый' }));
  const changed = onChange.mock.calls.at(-1)[0];
  expect(changed.content[0].content[1]).toEqual(inline);
  expect(changed.content[1]).toEqual(value.content[1]);
  expect(changed.content[2]).toEqual(block);
});
