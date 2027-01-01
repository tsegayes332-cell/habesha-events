import { useEffect, useRef, useState } from 'react';
import { adminRequest, errorText, isAuthError } from './adminApi';

const CATEGORIES = ['Music', 'Tech', 'Sports', 'Culture', 'Food', 'Business', 'Art', 'Education'];
const CITIES = ['Addis Ababa', 'Dire Dawa', 'Mekelle', 'Gondar', 'Bahir Dar', 'Hawassa', 'Adama', 'Jimma', 'Dessie', 'Shashemene', 'Arba Minch', 'Hosaena', 'Sodo', 'Harar', 'Jijiga', 'Assosa', 'Gambela', 'Semera'];
const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;

// The server reads times without a zone as Addis Ababa time, so show them that way too.
const toEatInput = (value) => new Date(new Date(value).getTime() + EAT_OFFSET_MS).toISOString().slice(0, 16);

const initialForm = (event) => ({
  title: event.title,
  description: event.description,
  category: event.category,
  city: event.city,
  location_name: event.location_name,
  start_date: toEatInput(event.start_date),
  end_date: toEatInput(event.end_date),
  organizer_name: event.organizer_name,
  organizer_email: event.organizer_email,
  ticket_url: event.ticket_url || '',
  is_free: event.is_free,
  ticket_price: event.ticket_price ?? '',
  ticket_capacity: event.ticket_capacity ?? '',
});

const labelClass = 'block space-y-2 text-xs font-bold text-imperial-green/70';
const inputClass = 'habesha-input w-full py-3 text-base font-normal text-charcoal';

const EditEventDialog = ({ event, onClose, onSaved, onUnauthorized }) => {
  const [form, setForm] = useState(() => initialForm(event));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const field = (name) => ({
    name,
    value: form[name],
    onChange: (e) => setForm((prev) => ({ ...prev, [name]: e.target.value })),
    className: inputClass,
  });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    // Only what changed, so times keep their seconds and another admin's edits aren't undone.
    const original = initialForm(event);
    const changes = Object.fromEntries(Object.entries(form).filter(([key, value]) => value !== original[key]));
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }
    try {
      await adminRequest('put', `/api/admin/events/${event.id}`, changes);
      onSaved();
    } catch (err) {
      if (isAuthError(err)) onUnauthorized();
      else setError(errorText(err, 'Failed to save. Please try again.'));
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) onClose();
      }}
      aria-labelledby="edit-event-title"
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-[28px] bg-white p-6 backdrop:bg-charcoal/50 md:p-8"
    >
      <h2 id="edit-event-title" className="text-3xl font-playfair font-black text-imperial-green">Edit event</h2>
      {event.tickets_sold > 0 && (
        <p className="mt-2 text-sm font-semibold text-patriot-red">
          {event.tickets_sold} ticket(s) already sold. Buyers are not told about changes automatically.
        </p>
      )}
      <form onSubmit={save} className="mt-6 grid gap-5 sm:grid-cols-2">
        <label className={`${labelClass} sm:col-span-2`}>Title<input required maxLength={200} {...field('title')} /></label>
        <label className={`${labelClass} sm:col-span-2`}>Description<textarea required rows={5} maxLength={5000} {...field('description')} /></label>
        <label className={labelClass}>Category
          <select {...field('category')}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select>
        </label>
        <label className={labelClass}>City
          <select {...field('city')}>{CITIES.map((item) => <option key={item}>{item}</option>)}</select>
        </label>
        <label className={`${labelClass} sm:col-span-2`}>Location<input required maxLength={200} {...field('location_name')} /></label>
        <label className={labelClass}>Starts (Addis Ababa time)<input required type="datetime-local" {...field('start_date')} /></label>
        <label className={labelClass}>Ends (Addis Ababa time)<input required type="datetime-local" {...field('end_date')} /></label>
        <label className={labelClass}>Organizer<input required maxLength={120} {...field('organizer_name')} /></label>
        <label className={labelClass}>Organizer email<input required type="email" maxLength={254} {...field('organizer_email')} /></label>
        <label className={`${labelClass} sm:col-span-2`}>Organizer&rsquo;s own ticket link (optional)<input type="url" {...field('ticket_url')} /></label>
        <label className="flex items-center gap-3 text-sm font-bold text-charcoal sm:col-span-2">
          <input
            type="checkbox"
            checked={form.is_free}
            onChange={(e) => setForm((prev) => ({ ...prev, is_free: e.target.checked }))}
          />
          Free event
        </label>
        {!form.is_free && (
          <>
            <label className={labelClass}>Ticket price (ETB)<input type="number" min="0.01" step="0.01" {...field('ticket_price')} /></label>
            <label className={labelClass}>Capacity (empty for no limit)<input type="number" min="1" step="1" {...field('ticket_capacity')} /></label>
          </>
        )}
        {error && <p role="alert" className="text-sm font-bold text-patriot-red sm:col-span-2">{error}</p>}
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button type="submit" disabled={saving} className="btn-primary rounded-2xl px-8 py-3 disabled:opacity-40">{saving ? 'Saving...' : 'Save'}</button>
          <button type="button" onClick={onClose} disabled={saving} className="btn-secondary rounded-2xl px-8 py-3">Cancel</button>
        </div>
      </form>
    </dialog>
  );
};

export default EditEventDialog;
