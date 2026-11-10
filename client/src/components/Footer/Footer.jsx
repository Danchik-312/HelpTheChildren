import Container from '../Container/Container';
import { Link } from 'react-router-dom';
import logo from '../../assets/brand/logo.png';
import { useSite } from '../../hooks/useContent';
import SocialIcon from './SocialIcon';
import styles from './Footer.module.css';

const socialPlatforms = [
  { name: 'Instagram', domains: ['instagram.com'] },
  { name: 'WhatsApp', domains: ['wa.me', 'whatsapp.com'] },
  { name: 'Telegram', domains: ['t.me', 'telegram.me'] },
];

function getContactLink(contact) {
  const href = typeof contact.href === 'string' ? contact.href.trim() : '';
  if (!href || href === '/contacts' || /[\\\u0000-\u001f\u007f]/.test(href)) return null;
  if (href.startsWith('/')) return href.startsWith('//') ? null : { href };

  try {
    const url = new URL(href);
    if (/^https:\/\//i.test(href) && url.protocol === 'https:' && !url.username && !url.password) {
      const platform = contact.type === 'SOCIAL' && !url.port
        ? socialPlatforms.find(({ domains }) => domains.some(domain =>
          url.hostname === domain || url.hostname.endsWith(`.${domain}`)))
        : null;
      return { href: url.href, platform };
    }
    if (contact.type !== 'SOCIAL' && ['mailto:', 'tel:'].includes(url.protocol)) return { href };
  } catch {
    return null;
  }
  return null;
}

export default function Footer() {
  const { data: site } = useSite();
  const organization = site?.organization;
  const contacts = (site?.contacts || []).filter(contact => contact.isPublic !== false);
  const officeAddress = contacts.find(contact => contact.type === 'ADDRESS')?.value;
  const mapUrl = officeAddress ? `https://www.google.com/maps?q=${encodeURIComponent(officeAddress)}&output=embed` : null;
  const displayName = organization?.displayName || 'Help The Children SKD';
  const standardContacts = [];
  const socialLinks = [];

  for (const contact of contacts) {
    if (contact.type === 'SOCIAL' && !contact.value?.trim()) continue;
    const link = getContactLink(contact);
    if (link?.platform) socialLinks.push({ id: contact.id, ...link });
    else standardContacts.push({ ...contact, href: link?.href });
  }

  return <footer id="contacts" className={styles.footer}><Container className={styles.container}>
    <div className={styles.brandColumn}>
      <Link to="/" className={styles.brand} aria-label={`${displayName}, главная`}><img src={logo} alt="" /></Link>
      <address className={styles.contacts} aria-label="Контактные данные">
        {standardContacts.map(contact => <div className={styles.contact} key={contact.id}>
          <span>{contact.label}</span>
          {contact.href
            ? <a href={contact.href}>{contact.value}</a>
            : <strong>{contact.value}</strong>}
        </div>)}
        {socialLinks.length > 0 && <ul className={styles.socialLinks} aria-label="Социальные сети фонда">
          {socialLinks.map(({ id, href, platform }) => <li key={id}>
            <a className={styles.socialLink} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${platform.name} фонда`}>
              <SocialIcon name={platform.name} />
            </a>
          </li>)}
        </ul>}
      </address>
    </div>
    <div className={styles.content}>
      {mapUrl
        ? <div className={styles.map}><iframe src={mapUrl} title={`Офис ${displayName}: ${officeAddress}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen /></div>
        : <div className={styles.mapFallback}>Адрес офиса пока не опубликован.</div>}
    </div>
    <p className={styles.copyright}>© {new Date().getFullYear()} {displayName}.</p>
  </Container></footer>;
}
