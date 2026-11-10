import { useMemo, useState } from 'react';
import MediaPicker from './MediaPicker';
import PrivateMediaPreview from './PrivateMediaPreview';
import RichTextEditor from './RichTextEditor';
import { editablePartner, readPartnerDocument, writePartnerDocument } from './partnerDocument';
import styles from './PartnersEditor.module.css';

export default function PartnersEditor({ value, onChange, title = '', disabled = false }) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const model = useMemo(() => readPartnerDocument(value, title), [value, title]);
  const index = Math.min(selectedIndex, model.partners.length - 1);
  const selected = model.partners[index];
  const nameMissing = selected && !selected.name.trim();
  const selectedMedia = useMemo(() => selected?.image?.attrs?.mediaId ? {
    id: selected.image.attrs.mediaId, kind: 'IMAGE',
  } : null, [selected?.image?.attrs?.mediaId]);
  const visible = model.partners.map((partner, position) => ({ ...partner, position }))
    .filter(partner => partner.name.toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru')));

  const update = partners => {
    if (!disabled) onChange(writePartnerDocument({ ...model, partners }));
  };
  const updateSelected = partner => update(model.partners.map((item, position) => position === index ? partner : item));
  const move = step => {
    const target = index + step;
    if (target < 0 || target >= model.partners.length) return;
    const partners = [...model.partners];
    [partners[index], partners[target]] = [partners[target], partners[index]];
    update(partners);
    setSelectedIndex(target);
  };
  const add = () => {
    setQuery('');
    setSelectedIndex(model.partners.length);
    update([...model.partners, editablePartner('Новый партнёр')]);
  };
  const remove = () => {
    if (!window.confirm('Убрать партнёра «' + selected.name + '» из списка?')) return;
    const partners = model.partners.filter((_, position) => position !== index);
    update(partners);
    setSelectedIndex(Math.max(0, Math.min(index, partners.length - 1)));
  };

  return <div className={styles.editor}>
    <fieldset disabled={disabled} className={styles.fields}>
      <legend>Партнёры</legend>
      <p className={styles.hint}>Изменения применяются кнопкой сохранения страницы. Партнёры без логотипа отображаются текстовым списком.</p>
      <div className={styles.toolbar}>
        <label><span>Поиск партнёра</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <button type="button" disabled={nameMissing} onClick={add}>Добавить партнёра</button>
      </div>
      <p aria-live="polite" className={styles.hint}>Найдено {visible.length} из {model.partners.length}</p>
      <div className={styles.columns}>
        <ul className={styles.list} aria-label="Список партнёров для редактирования">
          {visible.map(partner => <li key={partner.position}>
            <button type="button" aria-pressed={partner.position === index} disabled={nameMissing && partner.position !== index} onClick={() => setSelectedIndex(partner.position)}>
              <span>{partner.position + 1}. {partner.name || 'Без названия'}</span>
              <small>{partner.image ? 'С логотипом' : 'Без логотипа'}</small>
            </button>
          </li>)}
        </ul>
        {selected ? <div className={styles.card}>
          <label><span>Название партнёра</span><input required pattern={String.raw`.*\S.*`} maxLength={240} value={selected.name} onChange={event => updateSelected(editablePartner(event.target.value, selected.image))} /></label>
          <div className={styles.preview} aria-label="Предпросмотр карточки партнёра">
            {selectedMedia && <PrivateMediaPreview media={selectedMedia} alt={'Логотип — ' + selected.name} className={styles.logo} />}
            <strong>{selected.name || 'Название партнёра'}</strong>
          </div>
          <div className={styles.actions}>
            <button type="button" onClick={() => setPickerOpen(true)}>{selectedMedia ? 'Заменить логотип' : 'Выбрать логотип'}</button>
            {selected.image && <button type="button" onClick={() => updateSelected(editablePartner(selected.name))}>Убрать логотип</button>}
          </div>
          <div className={styles.actions}>
            <button type="button" disabled={nameMissing || index === 0} onClick={() => move(-1)}>Переместить выше</button>
            <button type="button" disabled={nameMissing || index === model.partners.length - 1} onClick={() => move(1)}>Переместить ниже</button>
            <button type="button" className={styles.remove} onClick={remove}>Удалить партнёра</button>
          </div>
          <small className={styles.hint}>Позиция {index + 1} из {model.partners.length}</small>
        </div> : <p>Добавьте первого партнёра.</p>}
      </div>
    </fieldset>
    <details className={styles.additional}>
      <summary>Вступление и благодарственный текст</summary>
      <p className={styles.textLabel}>Текст перед списком</p>
      <RichTextEditor value={{ type: 'doc', content: model.before }} disabled={disabled}
        onChange={body => onChange(writePartnerDocument({ ...model, before: body.content || [] }))} />
      <p className={styles.textLabel}>Текст после списка</p>
      <RichTextEditor value={{ type: 'doc', content: model.after }} disabled={disabled}
        onChange={body => onChange(writePartnerDocument({ ...model, after: body.content || [] }))} />
    </details>
    {pickerOpen && !disabled && selected && <MediaPicker title="Выберите логотип партнёра" readyOnly value={selectedMedia?.id} onClose={() => setPickerOpen(false)}
      onChange={media => updateSelected(editablePartner(selected.name, {
        type: 'image', attrs: { mediaId: media.id, alt: 'Логотип — ' + selected.name },
      }))} />}
  </div>;
}
