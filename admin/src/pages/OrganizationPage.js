import { useCallback, useEffect, useState } from 'react';
import { siteApi } from '../api/contentApi';
import { useAuth } from '../auth/AuthContext';
import { fontOptions, fontStack, isTextColor } from '../components/textTypography';
import { documentToText, textToDocument } from './siteSettings';
import styles from './SiteSettings.module.css';

const defaultColors = { brandColor: '#DC6601', accentColor: '#BFFF00' };
const supportsColors = item => [item?.brandColor, item?.accentColor].every(isTextColor);
const initial = { displayName: '', shortDescription: '', descriptionText: '', ...defaultColors };
const headerFooter = {
  label: 'Шапка и подвал', colorLabel: 'Цвет текста шапки и подвала',
  color: 'headerFooterTextColor', font: 'headerFooterFont', fallback: '#231B16',
};
const siteGroups = [
  { label: 'Основной текст', colorLabel: 'Основной цвет текста', color: 'textColor', font: 'bodyFont', fallback: '#231B16' },
  { label: 'Заголовки', colorLabel: 'Цвет заголовков', color: 'headingColor', font: 'headingFont', fallback: '#231B16' },
  { label: 'Второстепенный текст', colorLabel: 'Цвет второстепенного текста', color: 'secondaryTextColor', font: 'secondaryFont', fallback: '#5F534A' },
];
const typographyGroups = [headerFooter, ...siteGroups];

function readTypography(item) {
  const values = {};
  for (const { color, font } of typographyGroups) {
    if (Object.hasOwn(item, color)) values[color] = isTextColor(item[color]) ? item[color].toUpperCase() : '';
    if (Object.hasOwn(item, font)) values[font] = fontStack(item[font]) ? item[font] : '';
  }
  return values;
}

function typographyPayload(form) {
  const values = {};
  for (const { color, font } of typographyGroups) {
    if (form[color] !== undefined) values[color] = form[color].toUpperCase() || null;
    if (form[font] !== undefined) values[font] = form[font] || null;
  }
  return values;
}

function ColorField({ label, value, fallback, disabled, onChange, required = true }) {
  return <div className={styles.colorField}>
    <label><span>{label}</span><input required={required} pattern="#[0-9A-Fa-f]{6}" maxLength={7} value={value} disabled={disabled} onChange={event => onChange(event.target.value)} /></label>
    <input type="color" aria-label={'Выбрать цвет: ' + label} value={isTextColor(value) ? value : fallback} disabled={disabled} onChange={event => onChange(event.target.value.toUpperCase())} />
  </div>;
}

function TypographyFields({ group, form, onChange }) {
  const { label, colorLabel, color, font, fallback } = group;
  return <>
    <ColorField label={colorLabel} value={form[color] ?? ''} fallback={fallback} required={false}
      disabled={form[color] === undefined} onChange={value => onChange({ [color]: value })} />
    <label>
      <span>Шрифт</span>
      <select aria-label={`Шрифт: ${label}`} value={form[font] ?? ''} disabled={form[font] === undefined}
        onChange={event => onChange({ [font]: event.target.value })}>
        <option value="">По умолчанию</option>
        {fontOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
    <button type="button" className={styles.secondary} aria-label={`Сбросить цвет текста и шрифт: ${label}`}
      disabled={!form[color] && !form[font]}
      onClick={() => onChange({
        ...(form[color] !== undefined && { [color]: '' }),
        ...(form[font] !== undefined && { [font]: '' }),
      })}>Сбросить настройки группы</button>
  </>;
}

export default function OrganizationPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [form, setForm] = useState(initial);
  const [state, setState] = useState('loading');
  const [savedDescriptionText, setSavedDescriptionText] = useState('');
  const [colorsAvailable, setColorsAvailable] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(() => {
    setState('loading'); setError('');
    siteApi.get().then(data => {
      const item = data.organization || {};
      const available = supportsColors(item);
      setColorsAvailable(available);
      const descriptionText = documentToText(item.description);
      setSavedDescriptionText(descriptionText);
      setForm({
        displayName: item.displayName || '',
        shortDescription: item.shortDescription || '',
        descriptionText,
        brandColor: available ? item.brandColor.toUpperCase() : defaultColors.brandColor,
        accentColor: available ? item.accentColor.toUpperCase() : defaultColors.accentColor,
        ...readTypography(item),
      });
      setState('ready');
    }).catch(err => { setError(err.message); setState('error'); });
  }, []);
  useEffect(load, [load]);

  const submit = async event => {
    event.preventDefault();
    if (!isAdmin || state === 'saving') return;
    if (colorsAvailable && !supportsColors(form)) {
      setError('Введите оба цвета в формате #RRGGBB.');
      return;
    }
    if (typographyGroups.some(({ color }) => form[color] && !isTextColor(form[color]))) {
      setError('Введите цвет текста в формате #RRGGBB.');
      return;
    }
    setState('saving'); setError(''); setNotice('');
    try {
      const saved = await siteApi.updateOrganization({
        displayName: form.displayName.trim(),
        shortDescription: form.shortDescription.trim() || null,
        ...(form.descriptionText !== savedDescriptionText && {
          description: form.descriptionText.trim() ? textToDocument(form.descriptionText) : null,
        }),
        ...(colorsAvailable && { brandColor: form.brandColor.toUpperCase(), accentColor: form.accentColor.toUpperCase() }),
        ...typographyPayload(form),
      });
      if (supportsColors(saved)) {
        setColorsAvailable(true);
        setForm(current => ({ ...current, brandColor: saved.brandColor.toUpperCase(), accentColor: saved.accentColor.toUpperCase() }));
      }
      setForm(current => ({ ...current, ...readTypography(saved) }));
      setSavedDescriptionText(form.descriptionText);
      setNotice('Информация об организации сохранена.'); setState('ready');
    } catch (err) { setError(err.message); setState('ready'); }
  };

  if (state === 'loading') return <div className={styles.loading}>Загрузка информации…</div>;
  if (state === 'error') return <div className={styles.error} role="alert">{error}<button onClick={load}>Повторить</button></div>;
  const settingsDisabled = !isAdmin || state === 'saving';
  const updateTypography = patch => setForm(current => ({ ...current, ...patch }));
  return <div className={styles.page}>
    <header className={styles.heading}><div><p className={styles.kicker}>Управление сайтом</p><h1>Информация об организации</h1><p>Название и описания, доступные публичному сайту через API.</p></div></header>
    {!isAdmin && <p className={styles.readOnly}>Доступ только для чтения. Изменять общие настройки может администратор.</p>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    <form className={`${styles.panel} ${styles.form}`} onSubmit={submit}>
      <label><span>Название организации</span><input required maxLength="200" disabled={!isAdmin || state === 'saving'} value={form.displayName} onChange={e => setForm(current => ({ ...current, displayName: e.target.value }))} /></label>
      <label><span>Краткое описание</span><textarea rows="4" maxLength="1000" disabled={!isAdmin || state === 'saving'} value={form.shortDescription} onChange={e => setForm(current => ({ ...current, shortDescription: e.target.value }))} /></label>
      <label>
        <span id="organization-description-label">Полное описание</span>
        <textarea rows="10" disabled={!isAdmin || state === 'saving'} value={form.descriptionText}
          aria-labelledby="organization-description-label" aria-describedby="organization-description-hint"
          onChange={event => setForm(current => ({ ...current, descriptionText: event.target.value }))} />
        <small id="organization-description-hint">Изменённое описание сохраняется обычными абзацами без форматирования.</small>
      </label>
      <fieldset className={styles.colorSettings} disabled={settingsDisabled}>
        <legend>Шапка и подвал</legend>
        <ColorField label="Фон шапки и подвала" value={form.brandColor} fallback={defaultColors.brandColor}
          disabled={!colorsAvailable} onChange={brandColor => setForm(current => ({ ...current, brandColor }))} />
        <TypographyFields group={headerFooter} form={form} onChange={updateTypography} />
        <small>На общем фоне шапки и подвала используется выбранный цвет. Если оставить поле пустым, цвет подбирается автоматически.</small>
      </fieldset>
      <fieldset className={styles.colorSettings} disabled={settingsDisabled}>
        <legend>Основной сайт</legend>
        <ColorField label="Фон Hero и акцентов" value={form.accentColor} fallback={defaultColors.accentColor}
          disabled={!colorsAvailable} onChange={accentColor => setForm(current => ({ ...current, accentColor }))} />
        <div className={styles.typographyGroups}>{siteGroups.map(group => <fieldset key={group.color} className={styles.colorSettings}>
          <legend>{group.label}</legend>
          <TypographyFields group={group} form={form} onChange={updateTypography} />
        </fieldset>)}</div>
        <small>На цветном фоне основного сайта цвет текста подбирается автоматически, если выбранному не хватает контраста.</small>
      </fieldset>
      {isAdmin && (!colorsAvailable || form.headerFooterFont === undefined) && <small>Для настройки всех групп требуется обновлённый API и сохранённый профиль организации.</small>}
      {isAdmin && <button className={styles.primary} disabled={state === 'saving'}>{state === 'saving' ? 'Сохранение…' : 'Сохранить'}</button>}
    </form>
  </div>;
}
