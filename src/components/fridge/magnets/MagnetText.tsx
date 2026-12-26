import MagnetLetter from './MagnetLetter';
import styles from './MagnetText.module.css';

interface MagnetHeadingProps {
  text: string;
  size?: 'large' | 'medium';
  as?: 'div' | 'h1' | 'h2';
  onLetterClick?: (letter: string) => void;
}

export default function MagnetText({ text, size = 'large', as: Tag = 'div', onLetterClick }: MagnetHeadingProps) {
  const colors = ['#f6a746', '#00B9ED', '#ED5053', '#00AF4F', '#8E509F', '#F9DE00', '#f6a746'];

  return (
    <Tag className={`${styles.magnetHeading} ${styles[size]}`} aria-label={text}>
      {text.split(' ').map((word, wordIndex) => (
        <span key={wordIndex} className={styles.word} aria-hidden="true">
          {word.split('').map((letter, index) => (
            <MagnetLetter
              key={index}
              letter={letter}
              color={colors[index % colors.length]}
              onClick={onLetterClick ? () => onLetterClick(letter) : undefined}
            />
          ))}
          <MagnetLetter letter=" " color="transparent" />
        </span>
      ))}
    </Tag>
  );
}
