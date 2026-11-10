import PrivateMediaPreview from './PrivateMediaPreview';
import StructuredContent from './StructuredContent';
import { readPartnerDocument } from './partnerDocument';
import { safeImageAttrs } from './contentSafety';
import styles from './PartnersPreview.module.css';

export default function PartnersPreview({ value, title }) {
  const { before, partners, after } = readPartnerDocument(value, title);
  const withLogos = partners.filter(partner => safeImageAttrs(partner.image?.attrs));
  const withoutLogos = partners.filter(partner => !safeImageAttrs(partner.image?.attrs));
  const introduction = before.filter(node => {
    const text = (node.content || []).map(child => child.text || '').join('').trim().replace(/:$/, '');
    return text && text !== title && !/^[•●▪]$/.test(text);
  });
  return <div className={styles.preview}>
    {introduction.length > 0 && <StructuredContent value={{ type: 'doc', content: introduction }} />}
    {withLogos.length > 0 && <ul className={styles.logos} aria-label="Предпросмотр партнёров с логотипами">
      {withLogos.map((partner, index) => {
        const attrs = safeImageAttrs(partner.image.attrs);
        return <li key={index} className={styles.card}>
          <PrivateMediaPreview media={{ id: attrs.mediaId, kind: 'IMAGE', defaultAlt: attrs.alt }} alt={'Логотип — ' + partner.name} className={styles.logo} />
          <span>{partner.name}</span>
        </li>;
      })}
    </ul>}
    {withoutLogos.length > 0 && <section>
      <h2>{withLogos.length ? 'Другие партнёры' : 'Партнёры'}</h2>
      <ul className={styles.names} aria-label="Предпросмотр партнёров без логотипов">
        {withoutLogos.map((partner, index) => <li key={index}>{partner.name}</li>)}
      </ul>
    </section>}
    {after.length > 0 && <StructuredContent value={{ type: 'doc', content: after }} />}
    {!partners.length && <p>Партнёры пока не добавлены.</p>}
  </div>;
}
