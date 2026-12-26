import { useTranslation } from 'react-i18next';
import styles from './EmojiSoundBoard.module.css';

interface EmojiSoundBoardProps {
  emojis: string[];
  customSounds: Record<string, string>;
  onEmojiClick: (emoji: string) => void;
  onManageClick: () => void;
  filterFoodEmojis?: boolean;
}

export default function EmojiSoundBoard({
  emojis,
  customSounds,
  onEmojiClick,
  onManageClick,
  filterFoodEmojis,
}: EmojiSoundBoardProps) {
  const foodEmojis = ['🍌', '🍎', '🍕', '🍦', '🍺', '🥕', '🥛', '🥤', '🧃', '🫐'];
  const filteredEmojis = filterFoodEmojis ? emojis.filter((emoji) => !foodEmojis.includes(emoji)) : emojis;
  const allEmojis = [...filteredEmojis, ...Object.keys(customSounds)];
  const { t } = useTranslation();

  return (
    <section className={styles.soundBoard}>
      <div className={styles.header}>
        <h2 className={styles.title}>{t('emojiSoundsTitle')}</h2>
        <button onClick={onManageClick} className={styles.manageButton} aria-label={`Manage custom sounds`}>
          {t('manageCustomSoundsButton')}
        </button>
      </div>

      <div className={styles.emojiGrid} role="group" aria-label={t('emojiSoundsTitle')}>
        {allEmojis.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onEmojiClick(emoji)}
            className={styles.emojiButton}
            aria-label={`${t('playSoundFor')} ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>
    </section>
  );
}
