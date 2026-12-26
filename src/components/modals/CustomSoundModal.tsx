import React, { useRef, useEffect } from 'react';
import { useMessageRecorder } from './useMessageRecorder';
import BaseModal from './BaseModal';
import styles from './CustomSoundModal.module.css';
import { useTranslation } from 'react-i18next';
import 'emoji-picker-element';

interface CustomSoundModalProps {
  isOpen: boolean;
  isEditing: boolean;
  selectedEmoji: string;
  selectedFile: File | null;
  onClose: () => void;
  onEmojiSelect: (emojiObject: { emoji: string }) => void;
  onFileChange: (file: File | null) => void;
  onSubmit: () => void;
}

export default function CustomSoundModal(props: CustomSoundModalProps) {
  return props.isOpen ? <SoundEditor {...props} /> : null;
}

function AudioPreview({ file }: { file: File }) {
  const player = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (player.current) player.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <audio controls ref={player} className={styles.preview} />;
}

function SoundEditor({
  isOpen,
  isEditing,
  selectedEmoji,
  selectedFile,
  onClose,
  onEmojiSelect,
  onFileChange,
  onSubmit,
}: CustomSoundModalProps) {
  const recorder = useMessageRecorder(onFileChange);
  const { phase, start, stop } = recorder;
  const tooLarge = (selectedFile?.size ?? 0) > 1024 * 1024;
  const busy = phase !== 'idle';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const emojiPickerRef = useRef<HTMLElement>(null);
  const { t } = useTranslation();

  useEffect(() => {
    if (isOpen && emojiPickerRef.current) {
      const picker = emojiPickerRef.current;
      const handleEmojiClick = (event: Event) => {
        const customEvent = event as CustomEvent<{ unicode: string }>;
        onEmojiSelect({ emoji: customEvent.detail.unicode });
      };
      picker.addEventListener('emoji-click', handleEmojiClick);

      return () => {
        picker.removeEventListener('emoji-click', handleEmojiClick);
      };
    }
  }, [isOpen, onEmojiSelect]);

  const handleFileInputClick = () => {
    fileInputRef.current?.click();
  };

  const footer = (
    <>
      <button
        onClick={onSubmit}
        disabled={tooLarge || busy || !selectedEmoji || !selectedFile}
        className={styles.submitButton}
        aria-label={t('uploadSound')}
      >
        {t('uploadSound')}
      </button>
      <button onClick={onClose} className={styles.cancelButton} aria-label={t('cancel')}>
        {t('cancel')}
      </button>
    </>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      title={isEditing ? t('editCustomSound') : t('addCustomSoundTitle')}
      onClose={onClose}
      footer={footer}
    >
      <div className={styles.formGroup}>
        <span className={styles.label}>{t('selectEmoji')}</span>
        {React.createElement('emoji-picker', {
          ref: emojiPickerRef,
          'aria-label': t('selectEmoji'),
          ['data-theme']: document.documentElement.getAttribute('data-theme'),
          style: {
            width: '100%',
            height: 'clamp(200px, 32dvh, 300px)',
          },
        })}
        {selectedEmoji && <p className={styles.emojiDisplay}>{selectedEmoji}</p>}
      </div>

      <div className={styles.formGroup}>
        <div className={styles.sources}>
          <button
            type="button"
            className={styles.record}
            disabled={busy && phase !== 'recording'}
            onClick={phase === 'recording' ? stop : start}
          >
            {phase === 'recording' ? t('stopRecording') : t('recordMessage')}
          </button>
          <input
            type="file"
            ref={fileInputRef}
            accept="audio/*"
            hidden
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                recorder.clearError();
                onFileChange(file);
              }
              event.target.value = '';
            }}
          />
          <button type="button" disabled={busy} onClick={handleFileInputClick} className={styles.fileButton}>
            {t('chooseFile')}
          </button>
        </div>
        <p className={styles.fileHint} role="status">
          {tooLarge ? t('clipTooLarge') : <RecordingStatus recorder={recorder} file={selectedFile} />}
        </p>
        {selectedFile && !busy && (
          <>
            <AudioPreview file={selectedFile} />
            <button type="button" className={styles.discard} onClick={() => onFileChange(null)}>
              {t('discardAudio')}
            </button>
          </>
        )}
      </div>
    </BaseModal>
  );
}

function RecordingStatus({ recorder, file }: { recorder: ReturnType<typeof useMessageRecorder>; file: File | null }) {
  const { t } = useTranslation();
  const { phase, seconds, limit, error } = recorder;
  if (phase === 'recording') return t('recordTime', { seconds, limit });
  if (phase === 'requesting') return t('micRequest');
  if (phase === 'finishing') return t('preparingAudio');
  if (error) return t(error);
  return file?.name || t('recordLimit', { limit });
}
