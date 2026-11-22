import { useEffect, useMemo, useState } from 'react';
import { Node } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import MediaPicker from './MediaPicker';
import PrivateMediaPreview from './PrivateMediaPreview';
import { safeLinkHref } from './contentSafety';
import { fontOptions, fontStack, isTextColor } from './textTypography';
import { FontFamily, TextColor } from './textTypographyExtensions';
import styles from './RichTextEditor.module.css';

function comparableDocument(value) {
  const normalize = (item, key = '') => {
    if (Array.isArray(item)) {
      const result = item.map(child => normalize(child));
      return (key === 'content' || key === 'marks') && result.length === 0 ? undefined : result;
    }
    if (!item || typeof item !== 'object') return item;
    const result = {};
    Object.keys(item).sort().forEach(childKey => {
      const child = normalize(item[childKey], childKey);
      if (child === undefined || child === null) return;
      if (childKey === 'attrs' && Object.keys(child).length === 0) return;
      result[childKey] = child;
    });
    return result;
  };
  return JSON.stringify(normalize(value));
}

function editorDocument(node, parentType) {
  if (node?.type === 'image' && (parentType === 'paragraph' || parentType === 'heading')) {
    return { ...node, type: 'inlineMediaImage' };
  }
  if (!Array.isArray(node?.content)) return node;
  const content = node.content.map(child => editorDocument(child, node.type));
  return content.some((child, index) => child !== node.content[index]) ? { ...node, content } : node;
}

function contentDocument(editor) {
  const document = editor.getJSON();
  const normalizeNode = node => {
    if (node.type !== 'text') delete node.marks;
    if (node.type === 'inlineMediaImage') node.type = 'image';
    node.content?.forEach(normalizeNode);
  };
  normalizeNode(document);
  return document;
}

function MediaImageView({ node }) {
  return <NodeViewWrapper as={node.isInline ? 'span' : 'div'} className={node.isInline ? styles.inlineMediaNode : styles.mediaNode}>
    <PrivateMediaPreview media={{ id: node.attrs.mediaId, kind: 'IMAGE', defaultAlt: node.attrs.alt }} alt={node.attrs.alt || ''} />
  </NodeViewWrapper>;
}

const imageAttributes = () => ({ mediaId: { default: null }, alt: { default: '' }, title: { default: null } });

const MediaImage = Image.extend({
  addAttributes: imageAttributes,
  addNodeView() {
    return ReactNodeViewRenderer(MediaImageView);
  },
});

// The API uses "image" in both positions. ProseMirror needs distinct block and inline types.
const InlineMediaImage = Node.create({
  name: 'inlineMediaImage',
  inline: true,
  group: 'inline',
  atom: true,
  addAttributes: imageAttributes,
  addNodeView() {
    return ReactNodeViewRenderer(MediaImageView);
  },
  renderHTML({ node }) {
    return ['img', { alt: node.attrs.alt, title: node.attrs.title }];
  },
});

const editorExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3, 4, 5, 6] },
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    underline: false,
    link: {
      openOnClick: false,
      autolink: false,
      defaultProtocol: 'https',
      protocols: ['https', 'mailto'],
      isAllowedUri: value => Boolean(safeLinkHref(value)),
      HTMLAttributes: { rel: 'noopener noreferrer' },
    },
  }),
  TextColor,
  FontFamily,
  InlineMediaImage,
  Placeholder.configure({ placeholder: 'Начните писать материал…' }),
];

const mediaImage = MediaImage.configure({ inline: false, allowBase64: false });
const existingMediaImage = mediaImage.extend({
  // Existing image nodes load from JSON. The organization editor cannot insert pasted images.
  parseHTML() {
    return [];
  },
});
const extensions = [...editorExtensions, mediaImage];
const extensionsWithoutImageInsertion = [...editorExtensions, existingMediaImage];

function ToolbarButton({ active = false, children, onClick, title }) {
  return <button type="button" className={active ? styles.active : ''} aria-pressed={active} title={title} onClick={onClick}>{children}</button>;
}

const defaultTextColor = '#231B16';

function TypographyControls({ editor }) {
  const selection = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      from: current.state.selection.from,
      to: current.state.selection.to,
      color: current.getAttributes('textColor').color,
      family: current.getAttributes('fontFamily').family,
    }),
  });
  const [hexDraft, setHexDraft] = useState(null);
  const activeColor = isTextColor(selection.color) ? selection.color.toUpperCase() : '';
  const hexValue = hexDraft?.selection === selection ? hexDraft.value : activeColor;
  const activeFamily = fontStack(selection.family) ? selection.family : '';

  const setColor = color => {
    if (!isTextColor(color)) return;
    editor.commands.setMark('textColor', { color: color.toUpperCase() });
    setHexDraft(null);
  };
  const setFont = family => {
    if (fontStack(family)) editor.commands.setMark('fontFamily', { family });
    else if (family === '') editor.commands.unsetMark('fontFamily', { extendEmptyMarkRange: true });
  };
  const resetColor = () => {
    editor.commands.unsetMark('textColor', { extendEmptyMarkRange: true });
    setHexDraft(null);
  };
  const resetTypography = () => {
    editor.chain()
      .unsetMark('textColor', { extendEmptyMarkRange: true })
      .unsetMark('fontFamily', { extendEmptyMarkRange: true })
      .run();
    setHexDraft(null);
  };

  return <div className={styles.typography}>
    <label className={styles.typographyField}>
      <span>Цвет текста</span>
      <input type="color" value={activeColor || defaultTextColor} onChange={event => setColor(event.target.value)} />
    </label>
    <label className={styles.typographyField}>
      <span>HEX цвета текста</span>
      <input type="text" maxLength={7} placeholder="#RRGGBB" spellCheck={false} value={hexValue}
        onChange={event => setHexDraft({ selection, value: event.target.value })}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            setColor(hexValue);
          }
        }} />
    </label>
    <button type="button" disabled={!isTextColor(hexValue)} onClick={() => setColor(hexValue)}>Применить HEX</button>
    <button type="button" title="Фирменный оранжевый #DC6601" onClick={() => setColor('#DC6601')}>Оранжевый</button>
    <button type="button" title="Тёмный #231B16" onClick={() => setColor(defaultTextColor)}>Тёмный</button>
    <button type="button" onClick={resetColor}>Сбросить цвет</button>
    <label className={styles.typographyField}>
      <span>Шрифт текста</span>
      <select value={activeFamily} onChange={event => setFont(event.target.value)}>
        <option value="">По умолчанию</option>
        {fontOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    <button type="button" onClick={resetTypography}>Сбросить цвет и шрифт</button>
  </div>;
}

export default function RichTextEditor({ value, onChange, disabled = false, allowImageInsertion = true, label = 'Содержание' }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const content = useMemo(() => editorDocument(value), [value]);
  const editor = useEditor({
    extensions: allowImageInsertion ? extensions : extensionsWithoutImageInsertion,
    content,
    editable: !disabled,
    immediatelyRender: false,
    editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label } },
    onUpdate: ({ editor: current }) => onChange(contentDocument(current)),
  }, [allowImageInsertion]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled, false);
  }, [disabled, editor]);

  useEffect(() => {
    if (!editor || !value) return;
    if (comparableDocument(contentDocument(editor)) !== comparableDocument(value)) editor.commands.setContent(content, { emitUpdate: false });
  }, [editor, content, value]);

  if (!editor) return <div className={styles.loading}>Загрузка редактора…</div>;

  const editLink = () => {
    const previous = editor.getAttributes('link').href || '';
    const entered = window.prompt('Введите безопасную ссылку (https://, mailto: или внутренний путь):', previous);
    if (entered === null) return;
    if (!entered.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    const href = safeLinkHref(entered);
    if (!href) {
      window.alert('Разрешены только HTTPS, mailto и внутренние ссылки.');
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
  };

  const insertImage = item => {
    editor.chain().focus().setImage({ mediaId: item.id, alt: item.defaultAlt || '', title: item.caption || null }).run();
  };

  return (
    <div className={styles.wrapper}>
      <fieldset className={styles.controls} disabled={disabled}>
        <div className={styles.toolbar} role="toolbar" aria-label="Форматирование текста">
          <ToolbarButton active={editor.isActive('paragraph')} title="Обычный текст" onClick={() => editor.chain().focus().setParagraph().run()}>Текст</ToolbarButton>
          {[2, 3, 4].map(level => <ToolbarButton key={level} active={editor.isActive('heading', { level })} title={`Заголовок ${level}`} onClick={() => editor.chain().focus().toggleHeading({ level }).run()}>H{level}</ToolbarButton>)}
          <span className={styles.separator} aria-hidden="true" />
          <ToolbarButton active={editor.isActive('bold')} title="Полужирный" onClick={() => editor.chain().focus().toggleBold().run()}><strong>Ж</strong></ToolbarButton>
          <ToolbarButton active={editor.isActive('italic')} title="Курсив" onClick={() => editor.chain().focus().toggleItalic().run()}><em>К</em></ToolbarButton>
          <ToolbarButton active={editor.isActive('bulletList')} title="Маркированный список" onClick={() => editor.chain().focus().toggleBulletList().run()}>• Список</ToolbarButton>
          <ToolbarButton active={editor.isActive('orderedList')} title="Нумерованный список" onClick={() => editor.chain().focus().toggleOrderedList().run()}>1. Список</ToolbarButton>
          <ToolbarButton active={editor.isActive('blockquote')} title="Цитата" onClick={() => editor.chain().focus().toggleBlockquote().run()}>Цитата</ToolbarButton>
          <ToolbarButton active={editor.isActive('link')} title="Добавить или изменить ссылку" onClick={editLink}>Ссылка</ToolbarButton>
          {allowImageInsertion && <button type="button" title="Вставить изображение из медиатеки" onClick={() => setPickerOpen(true)}>Изображение</button>}
          <TypographyControls editor={editor} />
        </div>
      </fieldset>
      <EditorContent editor={editor} className={styles.content} />
      {allowImageInsertion && pickerOpen && !disabled && <MediaPicker title="Вставьте изображение" value={null} onClose={() => setPickerOpen(false)} onChange={insertImage} />}
    </div>
  );
}
