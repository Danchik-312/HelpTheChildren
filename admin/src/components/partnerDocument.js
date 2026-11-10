export const isPartnersPage = item =>
  (item.group === 'ABOUT' && item.slug === 'nashi-partnery')
  || (item.group === 'GENERAL' && item.slug === 'partners');

function textOf(node) {
  if (node?.type === 'text') return node.text || '';
  if (node?.type === 'hardBreak') return '\n';
  return (node?.content || []).map(textOf).join('');
}

function normalizedTitle(value) {
  return value.replace(/ё/g, 'е').replace(/[:\s]+$/g, '').toLowerCase();
}

export function readPartnerDocument(body, title) {
  const blocks = body?.type === 'doc' && Array.isArray(body.content) ? body.content : [];
  const result = { before: [], partners: [], after: [] };
  for (let index = 0; index < blocks.length; index += 1) {
    const node = blocks[index];
    const rawText = textOf(node);
    const text = rawText.trim();
    const marked = node.type === 'paragraph' && /^[•●▪]\s*/u.test(text);
    const heading = node.type === 'heading' && normalizedTitle(text) !== normalizedTitle(title);
    const name = marked ? text.replace(/^[•●▪]\s*/u, '').trim() : rawText;
    if (heading || (marked && name)) {
      const image = blocks[index + 1]?.type === 'image' ? blocks[index + 1] : null;
      result.partners.push({ name, image, nodes: image ? [node, image] : [node] });
      if (image) index += 1;
    } else if (node.type === 'bulletList' || node.type === 'orderedList') {
      for (const item of node.content || []) {
        const itemName = textOf(item).trim();
        if (itemName) result.partners.push({ name: itemName, image: null, nodes: [{ ...node, content: [item] }] });
      }
    } else {
      (result.partners.length ? result.after : result.before).push(node);
    }
  }
  return result;
}

export function editablePartner(name, image = null) {
  const heading = { type: 'heading', attrs: { level: 3 }, content: name ? [{ type: 'text', text: name }] : undefined };
  return { name, image, nodes: image ? [heading, image] : [heading] };
}

export function writePartnerDocument(model) {
  const content = [...model.before, ...model.partners.flatMap(partner => partner.nodes), ...model.after];
  return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] };
}
