import { useState } from 'react';
import Container from '../../components/Container/Container';
import ContentState from '../../components/ContentState/ContentState';
import PageIntro from '../../components/PageIntro/PageIntro';
import StructuredContent from '../../components/StructuredContent/StructuredContent';
import { useEntry } from '../../hooks/useContent';
import { publicImageUrlById } from '../../services/contentRepository';
import styles from './PartnersPage.module.css';

const normalizedTitle = (value = '') => value.replace(/ё/g, 'е').replace(/[:\s]+$/g, '').toLowerCase();

function blockText(node) {
  if (node?.type === 'text') return node.text || '';
  if (node?.type === 'hardBreak') return '\n';
  if (Array.isArray(node?.content)) return node.content.map(blockText).join('');
  return node?.text || '';
}

function readPartners(body, title) {
  const blocks = Array.isArray(body)
    ? body.map(node => node?.type === 'paragraph' && typeof node.text === 'string'
      ? { type: 'paragraph', content: [{ type: 'text', text: node.text }] }
      : node)
    : body?.type === 'doc' ? body.content || [] : [];
  const partners = [];
  const before = [];
  const after = [];
  for (let index = 0; index < blocks.length; index += 1) {
    const node = blocks[index];
    const text = blockText(node).trim();
    if (text && normalizedTitle(text) === normalizedTitle(title)) continue;

    const isHeading = node?.type === 'heading';
    const isMarkedParagraph = node?.type === 'paragraph' && /^[•●▪]\s*/u.test(text);
    if (isHeading || isMarkedParagraph) {
      const name = isMarkedParagraph ? text.replace(/^[•●▪]\s*/u, '').trim() : text;
      if (!name) continue;
      const next = blocks[index + 1];
      const imageUrl = next?.type === 'image' ? publicImageUrlById(next.attrs?.mediaId) : undefined;
      partners.push({ key: index, name, imageUrl });
      if (next?.type === 'image') index += 1;
      continue;
    }
    if (node?.type === 'bulletList' || node?.type === 'orderedList') {
      for (const [itemIndex, item] of (node.content || []).entries()) {
        const name = blockText(item).trim();
        if (name) partners.push({ key: index + '-' + itemIndex, name });
      }
      continue;
    }
    if (text) {
      (partners.length ? after : before).push(node);
    }
  }
  return { partners, before, after };
}

function PartnersList({ body, title }) {
  const [failedImages, setFailedImages] = useState(new Set());
  const { partners, before, after } = readPartners(body, title);
  if (!partners.length && !before.length && !after.length) return <ContentState empty emptyMessage="Список партнёров пока не опубликован." />;

  const withLogos = [];
  const withoutLogos = [];
  for (const partner of partners) {
    const group = partner.imageUrl && !failedImages.has(partner.imageUrl) ? withLogos : withoutLogos;
    group.push(partner);
  }

  return <Container className={styles.partners}>
    {before.length > 0 && <StructuredContent content={{ type: 'doc', content: before }} className={styles.message} />}
    {withLogos.length > 0 && <ul className={styles.logoGrid} aria-label="Партнёры с логотипами">
      {withLogos.map(({ key, name, imageUrl }) => <li className={styles.card} key={key}>
        <img src={imageUrl} alt="" loading="lazy" decoding="async" onError={() => {
          setFailedImages(current => new Set([...current, imageUrl]));
        }} />
        <span>{name}</span>
      </li>)}
    </ul>}
    {withoutLogos.length > 0 && <section className={styles.other} aria-labelledby="other-partners">
      <h2 id="other-partners">{withLogos.length ? 'Другие партнёры' : 'Наши партнёры'}</h2>
      <ul>{withoutLogos.map(({ key, name }) => <li key={key}>{name}</li>)}</ul>
    </section>}
    {after.length > 0 && <StructuredContent content={{ type: 'doc', content: after }} className={styles.message} />}
  </Container>;
}

export default function PartnersPage() {
  const { data: page, loading, error } = useEntry('partners', 'partners');
  const description = page?.description && normalizedTitle(page.description) !== normalizedTitle(page.title)
    ? page.description
    : undefined;
  return <>
    <PageIntro title={page?.title || 'Партнёры'} compact>{description}</PageIntro>
    {loading || error
      ? <ContentState loading={loading} error={error} />
      : <PartnersList body={page?.body} title={page?.title || 'Партнёры'} key={page?.id} />}
  </>;
}
