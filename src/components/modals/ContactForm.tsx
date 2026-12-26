import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './ContactForm.module.css';

interface ContactFormProps {
  isVisible: boolean;
  onClose?: () => void;
  onSubmit: (data: { name: string; email: string; title: string; message: string }) => Promise<boolean>;
}

export default function ContactForm({ isVisible, onClose, onSubmit }: ContactFormProps) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: '',
    title: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { t } = useTranslation();

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const submissionData = {
      name: formData.name,
      email: formData.email,
      message: formData.message,
      title: formData.title || 'No Title',
    };

    try {
      const queued = await onSubmit(submissionData);
      alert(t(queued ? 'contactQueuedMessage' : 'contactSuccessMessage'));
      setFormData({ name: '', email: '', title: '', message: '' });
      onClose?.();
    } catch {
      alert(t('contactErrorMessage'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isVisible) return null;

  const handleFormClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
  };

  return (
    <aside className={styles.contactForm} onClick={handleFormClick}>
      <h3 className={styles.contactTitle}>{t('contactTitle')}</h3>
      <form onSubmit={handleSubmit} className={styles.contactFormElement}>
        <input
          type="text"
          name="name"
          maxLength={255}
          placeholder={t('contactNamePlaceholder')}
          aria-label={t('contactNamePlaceholder')}
          value={formData.name}
          onChange={handleInputChange}
          required
          className={styles.formInput}
        />
        <input
          name="title"
          maxLength={255}
          placeholder={t('contactTitlePlaceholder')}
          aria-label={t('contactTitlePlaceholder')}
          value={formData.title}
          onChange={handleInputChange}
          required
          className={styles.formInput}
        />
        <input
          type="email"
          name="email"
          maxLength={255}
          placeholder={t('contactEmailPlaceholder')}
          aria-label={t('contactEmailPlaceholder')}
          value={formData.email}
          onChange={handleInputChange}
          required
          className={styles.formInput}
        />
        <textarea
          name="message"
          maxLength={10000}
          placeholder={t('contactMessagePlaceholder')}
          aria-label={t('contactMessagePlaceholder')}
          value={formData.message}
          onChange={handleInputChange}
          required
          rows={4}
          className={styles.formTextarea}
        />
        <button type="submit" disabled={isSubmitting} className={styles.submitButton}>
          {isSubmitting ? t('contactSendingButton') : t('contactSendButton')}
        </button>
      </form>
    </aside>
  );
}
