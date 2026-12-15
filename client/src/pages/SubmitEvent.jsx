import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { Upload, CheckCircle, AlertCircle, Loader2, X } from 'lucide-react';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const FieldError = ({ name, message }) =>
  message ? <p id={`field-${name}-error`} role="alert" className="text-patriot-red text-[10px] font-black uppercase tracking-widest">{message}</p> : null;

const categories = ['Music', 'Tech', 'Sports', 'Culture', 'Food', 'Business', 'Art', 'Education'];
const cities = ['Addis Ababa', 'Dire Dawa', 'Mekelle', 'Gondar', 'Bahir Dar', 'Hawassa', 'Adama', 'Jimma', 'Dessie', 'Shashemene', 'Arba Minch', 'Hosaena', 'Sodo', 'Harar', 'Jijiga', 'Assosa', 'Gambela', 'Semera'];

const SubmitEvent = () => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: '',
    city: '',
    location_name: '',
    start_date: '',
    end_date: '',
    image_url: '',
    ticket_url: '',
    organizer_name: '',
    organizer_email: '',
    is_free: true,
    ticket_price: '',
    ticket_capacity: '',
  });

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const { t } = useTranslation();

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.title.trim()) newErrors.title = t('validation.title_required');
    if (!formData.description.trim()) {
      newErrors.description = t('validation.description_required');
    } else if (formData.description.trim().length < 50) {
      newErrors.description = t('validation.description_short', { count: formData.description.trim().length });
    }
    if (!formData.category) newErrors.category = t('validation.category_required');
    if (!formData.is_free) {
      if (formData.ticket_price !== '' && !(Number(formData.ticket_price) > 0)) {
        newErrors.ticket_price = t('validation.price_positive');
      } else if (!formData.ticket_price && !formData.ticket_url) {
        newErrors.ticket_price = t('validation.price_or_link');
      }
      if (formData.ticket_capacity !== '' && !(Number.isInteger(Number(formData.ticket_capacity)) && Number(formData.ticket_capacity) > 0)) {
        newErrors.ticket_capacity = t('validation.capacity_whole');
      }
    }
    if (formData.ticket_url && !/^https?:\/\/\S+$/i.test(formData.ticket_url)) {
      newErrors.ticket_url = t('validation.url_format');
    }
    if (!formData.city) newErrors.city = t('validation.city_required');
    if (!formData.location_name.trim()) newErrors.location_name = t('validation.location_required');
    if (!formData.start_date) newErrors.start_date = t('validation.start_required');
    if (formData.start_date && formData.end_date && formData.end_date < formData.start_date) {
      newErrors.end_date = t('validation.end_after_start');
    }
    if (!formData.organizer_name.trim()) newErrors.organizer_name = t('validation.organizer_required');
    if (!formData.organizer_email.trim()) {
      newErrors.organizer_email = t('validation.email_required');
    } else if (!/\S+@\S+\.\S+/.test(formData.organizer_email)) {
      newErrors.organizer_email = t('validation.email_invalid');
    }

    setErrors(newErrors);
    return newErrors;
  };

  const handleImageUpload = (e) => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = ''; // lets the same file be chosen again after removing it
    if (!file) return;

    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
      console.warn('Image upload disabled: set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET.');
      setUploadError(t('validation.upload_unavailable'));
      return;
    }
    if (!file.type.startsWith('image/')) {
      setUploadError(t('validation.upload_not_image'));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError(t('validation.upload_too_large'));
      return;
    }

    setUploadError('');
    setUploadProgress(0);
    setUploading(true);

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      // Resize to max 1200px width/height
      const MAX_SIZE = 1200;
      let width = img.width;
      let height = img.height;

      if (width > height && width > MAX_SIZE) {
        height *= MAX_SIZE / width;
        width = MAX_SIZE;
      } else if (height > MAX_SIZE) {
        width *= MAX_SIZE / height;
        height = MAX_SIZE;
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(width);
      canvas.height = Math.round(height);

      const ctx = canvas.getContext('2d');
      // JPEG has no transparency: paint white first so transparent PNGs don't turn black
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.8);

      const cloudinaryData = new FormData();
      cloudinaryData.append('file', compressedDataUrl);
      cloudinaryData.append('upload_preset', uploadPreset);

      axios.post(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, cloudinaryData, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        },
      })
      .then(response => {
        setFormData(prev => ({ ...prev, image_url: response.data.secure_url }));
      })
      .catch(err => {
        console.error('Upload error details:', JSON.stringify(err.response?.data || err.message, null, 2));
        setUploadError(t('validation.upload_failed'));
      })
      .finally(() => {
        setUploading(false);
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setUploadError(t('validation.upload_unreadable'));
      setUploading(false);
    };

    img.src = objectUrl;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    const validationErrors = validate();
    const firstInvalid = Object.keys(validationErrors)[0];
    if (firstInvalid) {
      const field = document.getElementById(`field-${firstInvalid}`);
      field?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      field?.focus({ preventScroll: true });
      return;
    }

    setLoading(true);
    try {
      await axios.post(`${(import.meta.env.VITE_API_URL || '')}/api/events/submit`, formData);
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Submission error:', err);
      let errorMsg = err.response ? t('validation.submit_failed') : t('validation.submit_offline');
      if (err.response?.data?.error) {
        errorMsg = typeof err.response.data.error === 'string' 
          ? err.response.data.error 
          : err.response.data.error.message || JSON.stringify(err.response.data.error);
      }
      setSubmitError(errorMsg);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-32 text-center">
        <Helmet>
          <title>Success — Habesha Events</title>
        </Helmet>
        <div className="bg-imperial-green/10 w-32 h-32 rounded-full flex items-center justify-center mx-auto mb-10 border border-imperial-green/20 shadow-imperial">
          <CheckCircle className="w-16 h-16 text-imperial-green" />
        </div>
        <h1 className="text-5xl font-playfair font-black mb-6 text-imperial-green">{t('submit.success_title')}</h1>
        <p className="text-charcoal/40 text-xl mb-12 max-w-2xl mx-auto font-medium leading-relaxed">
          {t('submit.success_msg')}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
          <button 
            onClick={() => setSubmitted(false)}
            className="btn-secondary w-full sm:w-auto"
          >
            {t('submit.submit_another')}
          </button>
          <Link 
            to="/browse"
            className="btn-primary w-full sm:w-auto"
          >
            {t('submit.browse_events')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-habesha-white pt-32 pb-20 px-4 md:px-8">
      <Helmet>
        <title>Host Your Vibe — Habesha Events</title>
      </Helmet>

      {/* Cultural Banner */}
      <section className="mb-12 relative overflow-hidden bg-imperial-green rounded-[36px] p-8 md:p-12 text-white">
        <div className="absolute inset-0 ethiopian-cross opacity-[0.08]" />
        <div className="max-w-2xl relative z-10">
          <p className="text-xs font-black uppercase tracking-[0.3em] text-amber-400 mb-3">✦ ምስጋና</p>
          <h2 className="text-4xl md:text-5xl font-playfair font-black mb-4">
            Share Your Ethiopian Event
          </h2>
          <p className="text-lg text-white">
            Celebrate our rich heritage, diaspora creativity, and the moments that bring us together. Whether it's a festival, concert, food ceremony, or gathering — bring your vision to Habesha Events.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-20 items-start">
        {/* Left Column - Artistic Branding */}
        <div className="hidden lg:block sticky top-32 space-y-12">
          <div className="space-y-6">
            <h1 className="text-7xl font-playfair font-black text-imperial-green leading-tight">
              {t('submit.title')} <br /> <span className="text-patriot-red italic">{t('submit.highlight')}</span>
            </h1>
            <div className="h-1 w-24 bg-gold rounded-full"></div>
            <p className="text-charcoal/40 text-xl font-medium max-w-md leading-relaxed">
              {t('submit.subtitle')}
            </p>
          </div>
          
          <div className="relative">
             <span className="text-[300px] font-ethiopic text-imperial-green opacity-[0.05] leading-none select-none">ዝ</span>
             <div className="absolute top-1/2 left-0 w-full h-0.5 bg-imperial-green/10"></div>
          </div>
        </div>

        {/* Right Column - Form */}
        <div className="w-full">
          <div className="lg:hidden text-center mb-12 space-y-4">
             <h1 className="text-5xl font-playfair font-black text-imperial-green">{t('submit.title')} {t('submit.highlight')}</h1>
             <p className="text-charcoal/40 font-medium">{t('submit.subtitle')}</p>
          </div>

          <form onSubmit={handleSubmit} className="habesha-card p-8 md:p-12 space-y-12 border-imperial-green/10 bg-white/50 backdrop-blur-md shadow-imperial">
            {submitError && (
              <div className="p-4 bg-patriot-red/5 border border-patriot-red/20 rounded-button flex items-center space-x-3 text-patriot-red">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <p className="font-bold text-sm uppercase tracking-widest">{submitError}</p>
              </div>
            )}

            <div className="space-y-12">
              {/* Basic Info */}
              <div className="space-y-8">
                <h2 className="text-imperial-green font-playfair font-black text-xl uppercase tracking-widest flex items-center gap-3">
                  <div className="w-1.5 h-6 bg-gold rounded-full"></div>
                  <span>{t('submit.basic_info')}</span>
                </h2>
                
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="field-title" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.event_title')}</label>
                    <input 
                      type="text" 
                      id="field-title"
                      name="title"
                      aria-invalid={errors.title ? true : undefined}
                      aria-describedby={errors.title ? 'field-title-error' : undefined}
                      value={formData.title}
                      onChange={handleChange}
                      placeholder="e.g. Moonlight Jazz Festival"
                      className={`habesha-input w-full text-lg ${errors.title ? 'border-patriot-red focus:border-patriot-red' : ''}`}
                    />
                    <FieldError name="title" message={errors.title} />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="field-description" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.description')}</label>
                    <textarea 
                      id="field-description"
                      name="description"
                      aria-invalid={errors.description ? true : undefined}
                      aria-describedby={errors.description ? 'field-description-error' : undefined}
                      value={formData.description}
                      onChange={handleChange}
                      rows="5"
                      placeholder="Tell us the story of this night (min 50 chars)..."
                      className={`habesha-input w-full text-lg resize-none ${errors.description ? 'border-patriot-red focus:border-patriot-red' : ''}`}
                    ></textarea>
                    <FieldError name="description" message={errors.description} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label htmlFor="field-category" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.category')}</label>
                      <select 
                        id="field-category"
                        name="category"
                        aria-invalid={errors.category ? true : undefined}
                        aria-describedby={errors.category ? 'field-category-error' : undefined}
                        value={formData.category}
                        onChange={handleChange}
                        className="habesha-input w-full"
                      >
                        <option value="">{t('browse.category')}</option>
                        {categories.map(c => <option key={c} value={c} className="bg-white text-charcoal">{t(`data.categories.${c}`, { defaultValue: c })}</option>)}
                      </select>
                      <FieldError name="category" message={errors.category} />
                    </div>
                    <div className="space-y-2">
                      <p id="price-model-label" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.price_model')}</p>
                      <div role="group" aria-labelledby="price-model-label" className="flex bg-cotton-cream border border-imperial-green/10 p-1.5 rounded-button h-[54px]">
                        <button 
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, is_free: true }))}
                          aria-pressed={formData.is_free}
                          className={`flex-1 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${formData.is_free ? 'bg-gold text-white shadow-gold' : 'text-charcoal/20'}`}
                        >
                          {t('submit.free_event')}
                        </button>
                        <button 
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, is_free: false }))}
                          aria-pressed={!formData.is_free}
                          className={`flex-1 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${!formData.is_free ? 'bg-gold text-white shadow-gold' : 'text-charcoal/20'}`}
                        >
                          {t('submit.paid_event')}
                        </button>
                      </div>
                    </div>
                  </div>

                  {!formData.is_free && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in slide-in-from-top-4 duration-300">
                      <div className="space-y-2">
                        <label htmlFor="field-ticket_price" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.ticket_price')}</label>
                        <input 
                          type="number" 
                          id="field-ticket_price"
                          name="ticket_price"
                          aria-invalid={errors.ticket_price ? true : undefined}
                          aria-describedby={errors.ticket_price ? 'field-ticket_price-error' : undefined}
                          value={formData.ticket_price}
                          onChange={handleChange}
                          placeholder="0"
                          min="1"
                          step="any"
                          className="habesha-input w-full"
                        />
                        <FieldError name="ticket_price" message={errors.ticket_price} />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="field-ticket_capacity" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.ticket_capacity')}</label>
                        <input 
                          type="number" 
                          id="field-ticket_capacity"
                          name="ticket_capacity"
                          aria-invalid={errors.ticket_capacity ? true : undefined}
                          aria-describedby={errors.ticket_capacity ? 'field-ticket_capacity-error' : undefined}
                          value={formData.ticket_capacity}
                          onChange={handleChange}
                          placeholder={t('submit.capacity_placeholder')}
                          min="1"
                          step="1"
                          className="habesha-input w-full"
                        />
                        <FieldError name="ticket_capacity" message={errors.ticket_capacity} />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label htmlFor="field-ticket_url" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.ticket_url')}</label>
                    <input
                      type="url"
                      id="field-ticket_url"
                      name="ticket_url"
                      aria-invalid={errors.ticket_url ? true : undefined}
                      aria-describedby={errors.ticket_url ? 'field-ticket_url-error' : undefined}
                      value={formData.ticket_url}
                      onChange={handleChange}
                      placeholder="https://"
                      className={`habesha-input w-full ${errors.ticket_url ? 'border-patriot-red focus:border-patriot-red' : ''}`}
                    />
                    <p className="text-charcoal/40 text-[10px] font-black uppercase tracking-widest">{t('submit.ticket_url_hint')}</p>
                    <FieldError name="ticket_url" message={errors.ticket_url} />
                  </div>
                </div>
              </div>

              {/* Location & Time */}
              <div className="space-y-8">
                <h2 className="text-imperial-green font-playfair font-black text-xl uppercase tracking-widest flex items-center gap-3">
                  <div className="w-1.5 h-6 bg-gold rounded-full"></div>
                  <span>{t('submit.date_location')}</span>
                </h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label htmlFor="field-city" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.city')}</label>
                    <select id="field-city" name="city" aria-invalid={errors.city ? true : undefined} aria-describedby={errors.city ? 'field-city-error' : undefined} value={formData.city} onChange={handleChange} className="habesha-input w-full">
                      <option value="">{t('submit.city')}</option>
                      {cities.map(c => <option key={c} value={c} className="bg-white text-charcoal">{t(`data.cities.${c}`, { defaultValue: c })}</option>)}
                    </select>
                    <FieldError name="city" message={errors.city} />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="field-location_name" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.location_name')}</label>
                    <input type="text" id="field-location_name" name="location_name" aria-invalid={errors.location_name ? true : undefined} aria-describedby={errors.location_name ? 'field-location_name-error' : undefined} value={formData.location_name} onChange={handleChange} placeholder="Millennium Hall" className="habesha-input w-full" />
                    <FieldError name="location_name" message={errors.location_name} />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="field-start_date" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.start_date')}</label>
                    <input type="datetime-local" id="field-start_date" name="start_date" aria-invalid={errors.start_date ? true : undefined} aria-describedby={errors.start_date ? 'field-start_date-error' : undefined} value={formData.start_date} onChange={handleChange} className="habesha-input w-full" />
                    <FieldError name="start_date" message={errors.start_date} />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="field-end_date" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.end_date')}</label>
                    <input type="datetime-local" id="field-end_date" name="end_date" aria-invalid={errors.end_date ? true : undefined} aria-describedby={errors.end_date ? 'field-end_date-error' : undefined} value={formData.end_date} onChange={handleChange} min={formData.start_date || undefined} className="habesha-input w-full" />
                    <FieldError name="end_date" message={errors.end_date} />
                  </div>
                </div>
                <p className="text-charcoal/50 text-xs font-semibold">{t('submit.time_hint')}</p>
              </div>

              {/* Media */}
              <div className="space-y-8">
                <h2 className="text-imperial-green font-playfair font-black text-xl uppercase tracking-widest flex items-center gap-3">
                  <div className="w-1.5 h-6 bg-gold rounded-full"></div>
                  <span>{t('submit.media')}</span>
                </h2>
                
                <div className="space-y-2">
                   <p className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.event_image')}</p>
                   <div className="relative group border-2 border-dashed border-imperial-green/10 rounded-card p-10 bg-cotton-cream flex flex-col items-center justify-center min-h-[300px] transition-all hover:bg-white/80">
                      {formData.image_url ? (
                        <div className="relative w-full aspect-video rounded-button overflow-hidden border border-imperial-green/10 shadow-imperial">
                           <img src={formData.image_url} alt={t('submit.image_preview')} className="w-full h-full object-cover" />
                           <button 
                            type="button" 
                            onClick={() => setFormData(prev => ({ ...prev, image_url: '' }))}
                            aria-label={t('submit.remove_image')}
                            className="absolute top-4 right-4 bg-charcoal/80 text-gold p-3 rounded-full border border-gold/40 backdrop-blur-md"
                           >
                            <X className="w-5 h-5" />
                           </button>
                        </div>
                      ) : uploading ? (
                        <div className="text-center space-y-6">
                           <Loader2 className="w-12 h-12 text-imperial-green animate-spin mx-auto" />
                           <p className="text-imperial-green font-black uppercase tracking-[0.2em] text-xs">{t('submit.uploading', { progress: uploadProgress })}</p>
                        </div>
                      ) : (
                        <label className="cursor-pointer text-center space-y-6">
                           <div className="w-20 h-20 bg-imperial-green/5 rounded-full flex items-center justify-center mx-auto border border-imperial-green/10 group-hover:scale-110 transition-transform">
                              <Upload className="w-10 h-10 text-imperial-green" />
                           </div>
                           <div className="space-y-2">
                              <p className="text-charcoal font-black text-[10px] uppercase tracking-widest">{t('submit.upload_prompt')}</p>
                              <p className="text-charcoal/20 text-xs font-black uppercase">{t('submit.upload_hint')}</p>
                           </div>
                           <input type="file" className="sr-only" aria-label={t('submit.event_image')} accept="image/png,image/jpeg,image/webp" onChange={handleImageUpload} disabled={uploading} />
                        </label>
                      )}
                   </div>
                   {uploadError && (
                     <p className="flex items-center gap-2 text-patriot-red text-xs font-bold">
                       <AlertCircle className="w-4 h-4 flex-shrink-0" />
                       <span>{uploadError}</span>
                     </p>
                   )}
                </div>
              </div>

              {/* Host Identity */}
              <div className="space-y-8">
                <h2 className="text-imperial-green font-playfair font-black text-xl uppercase tracking-widest flex items-center gap-3">
                  <div className="w-1.5 h-6 bg-gold rounded-full"></div>
                  <span>{t('submit.organizer')}</span>
                </h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label htmlFor="field-organizer_name" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.organizer_name')}</label>
                    <input type="text" id="field-organizer_name" name="organizer_name" aria-invalid={errors.organizer_name ? true : undefined} aria-describedby={errors.organizer_name ? 'field-organizer_name-error' : undefined} value={formData.organizer_name} onChange={handleChange} placeholder="Your Name or Org" autoComplete="organization" className="habesha-input w-full" />
                    <FieldError name="organizer_name" message={errors.organizer_name} />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="field-organizer_email" className="text-[10px] font-black uppercase tracking-[0.2em] text-imperial-green/40">{t('submit.organizer_email')}</label>
                    <input type="email" id="field-organizer_email" name="organizer_email" aria-invalid={errors.organizer_email ? true : undefined} aria-describedby={errors.organizer_email ? 'field-organizer_email-error' : undefined} value={formData.organizer_email} onChange={handleChange} placeholder="you@example.com" autoComplete="email" className="habesha-input w-full" />
                    <FieldError name="organizer_email" message={errors.organizer_email} />
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-10 border-t border-imperial-green/10">
              <button 
                type="submit" 
                disabled={loading || uploading}
                className="btn-primary w-full flex items-center justify-center space-x-4 !text-xl shadow-gold disabled:opacity-30 h-[72px]"
              >
                {loading ? <Loader2 className="w-8 h-8 animate-spin" /> : <span>{t('submit.submit_btn')}</span>}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default SubmitEvent;
