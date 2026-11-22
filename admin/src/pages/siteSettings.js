export const contactTypes = {
  PHONE: 'Телефон', EMAIL: 'Электронная почта', ADDRESS: 'Адрес', HOURS: 'Часы работы', SOCIAL: 'Социальная сеть', OTHER: 'Другое',
};

export const blockDefinitions = [
  { key: 'children', title: 'Дети' },
  { key: 'help', title: 'Как помочь' },
  { key: 'projects', title: 'Проекты' },
  { key: 'publications', title: 'Публикации' },
  { key: 'friends', title: 'Друзья фонда' },
];

export const emptyContact = { type: 'PHONE', label: '', value: '', href: '', isPublic: true, sortOrder: 0 };

export const isSafeContactHref = value => !value || /^(https?:\/\/|mailto:|tel:|\/)/i.test(value);

export const textToDocument = text => ({
  type: 'doc',
  content: text.split('\n').map(value => value
    ? { type: 'paragraph', content: [{ type: 'text', text: value }] }
    : { type: 'paragraph' }),
});

export const documentToText = document => {
  const read = node => {
    if (!node || typeof node !== 'object') return '';
    if (node.type === 'hardBreak') return '\n';
    if (typeof node.text === 'string') return node.text;
    if (!Array.isArray(node.content)) return '';
    const inline = node.type === 'paragraph' || node.type === 'heading';
    return node.content.map(read).join(inline ? '' : '\n');
  };
  const text = Array.isArray(document) ? document.map(read).join('\n') : read(document);
  return text.replace(/\r\n?/g, '\n');
};
