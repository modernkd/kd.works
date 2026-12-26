import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import MagnetText from './magnets/MagnetText';
import DarkModeToggle from '../ui/DarkModeToggle';
import styles from './FreezerSection.module.css';

interface FreezerSectionProps {
  setLocale: (lang: 'en' | 'sv') => void;
  onDarkModeToggle: () => void;
  isDarkMode: boolean;
  isFreezerOpen: boolean;
  onFreezerToggle: () => void;
}

export default function FreezerSection({
  setLocale,
  onDarkModeToggle,
  isDarkMode,
  isFreezerOpen,
  onFreezerToggle,
}: FreezerSectionProps) {
  const { t } = useTranslation();
  const snowContainerRef = useRef<HTMLDivElement>(null);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isFreezerOpen) {
      onFreezerToggle();
    }
  };

  // Snow animation effect
  useEffect(() => {
    const snowContainer = snowContainerRef.current;
    if (!snowContainer) return;

    let snowflakes: { element: HTMLDivElement; x: number; y: number; speed: number; accumulated: boolean }[] = [];
    let animationId: number | undefined;
    let createInterval: number | undefined;

    const createSnowflake = () => {
      if (snowflakes.length > 100) return; // Limit snowflakes for performance

      const snowflake = document.createElement('div');
      snowflake.className = styles.snowflake;
      snowflake.style.left = Math.random() * 100 + '%';
      snowflake.style.opacity = (Math.random() * 0.5 + 0.5).toString();
      snowflake.style.transform = `scale(${Math.random() * 0.5 + 0.5})`;
      snowContainer.appendChild(snowflake);

      snowflakes.push({
        element: snowflake,
        x: parseFloat(snowflake.style.left),
        y: -10,
        speed: Math.random() * 2 + 1,
        accumulated: false,
      });
    };

    const animate = () => {
      snowflakes.forEach((flake) => {
        if (!flake.accumulated) {
          flake.y += flake.speed;
          flake.element.style.top = flake.y + 'px';

          // Check if reached bottom of freezer section
          const containerHeight = snowContainer.offsetHeight;
          if (flake.y >= containerHeight - 50) {
            flake.accumulated = true;
            flake.element.style.top = containerHeight - 50 + 'px';
            flake.element.style.animation = 'none'; // Stop animation
          }
        }
      });

      animationId = requestAnimationFrame(animate);
    };

    if (isFreezerOpen) {
      const prefersReducedMotion =
        typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReducedMotion) return;
      createInterval = window.setInterval(createSnowflake, 200);
      animate();
    } else {
      // Clear snow when door closes
      if (animationId !== undefined) {
        cancelAnimationFrame(animationId);
      }
      if (createInterval !== undefined) {
        clearInterval(createInterval);
      }
      snowflakes.forEach((flake) => {
        if (flake.element.parentNode) {
          flake.element.parentNode.removeChild(flake.element);
        }
      });
      snowflakes = [];
    }

    return () => {
      if (animationId !== undefined) {
        cancelAnimationFrame(animationId);
      }
      if (createInterval !== undefined) {
        clearInterval(createInterval);
      }
    };
  }, [isFreezerOpen]);

  return (
    <section className={styles.freezerSection}>
      {/* Freezer Interior - stays behind */}
      <div className={`${styles.freezerInterior} ${isFreezerOpen ? styles.visible : ''}`}>
        <div ref={snowContainerRef} className={styles.snowContainer}></div>
        {isFreezerOpen && (
          <div className={styles.snowman}>
            <div className={styles.snowmanHead}>
              <div className={styles.snowmanEyes}></div>
              <div className={styles.snowmanNose}></div>
            </div>
            <div className={styles.snowmanBody}></div>
          </div>
        )}
      </div>

      {/* Freezer Door - rotates */}
      <div className={`${styles.freezerDoor} ${isFreezerOpen ? styles.open : ''}`} onClick={handleClick}>
        <Link to="/more-cowbell" className={styles.cowbellMagnet} aria-label="Open More Cowbell sound board">
          <span aria-hidden="true">🐮🛎️</span>
        </Link>

        <div className={styles.magnetTextContainer}>
          <MagnetText text={t('hiText')} size="large" as="h1" />
        </div>

        {/* Moose Magnet - Switches to Swedish */}
        <div className={styles.mooseMagnetContainer}>
          <button
            type="button"
            onClick={() => setLocale('sv')}
            className={styles.mooseMagnet}
            aria-label="Byt språk till svenska"
          >
            <span aria-hidden="true">🫎</span>
          </button>
        </div>

        {/* Eagle Magnet - Switches to English */}
        <div className={styles.eagleMagnetContainer}>
          <button
            type="button"
            onClick={() => setLocale('en')}
            className={styles.eagleMagnet}
            aria-label="Switch language to English"
          >
            <span aria-hidden="true">🦅</span>
          </button>
        </div>

        <div className={styles.darkModeMagnetContainer}>
          <DarkModeToggle isDarkMode={isDarkMode} onToggle={onDarkModeToggle} />
        </div>
        <div className={styles.fridgeHandleContainer}>
          <button
            type="button"
            className={styles.fridgeHandle}
            onClick={() => onFreezerToggle()}
            aria-label={isFreezerOpen ? 'Close freezer door' : 'Open freezer door'}
            aria-expanded={isFreezerOpen}
          />
        </div>
        <div className={styles.freezerHighlightRight} />
      </div>
    </section>
  );
}
