import * as React from 'react';
import styles from './BouncingKd.module.css';

interface BouncingKdProps {
  isBouncing?: boolean;
  initialPosition?: { x: number; y: number };
}

export default function BouncingKd({ isBouncing = false, initialPosition }: BouncingKdProps) {
  const screenWidthRef = React.useRef(typeof window !== 'undefined' ? window.innerWidth : 1024);
  const screenHeightRef = React.useRef(typeof window !== 'undefined' ? window.innerHeight : 768);
  const elementRef = React.useRef<HTMLDivElement>(null);

  const positionRef = React.useRef({ x: initialPosition?.x ?? 0, y: initialPosition?.y ?? 0 });
  const directionRef = React.useRef<{ dx: number; dy: number } | null>(null);
  const [color, setColor] = React.useState('#f0f');

  React.useEffect(() => {
    if (directionRef.current === null) {
      const speed = 2.5;
      const angle = Math.random() * 2 * Math.PI;
      directionRef.current = {
        dx: speed * Math.cos(angle),
        dy: speed * Math.sin(angle),
      };
    }
    const el = elementRef.current;
    if (el) {
      el.style.transform = `translate3d(${positionRef.current.x}px, ${positionRef.current.y}px, 0)`;
    }
  }, []);

  React.useEffect(() => {
    const handleResize = () => {
      screenWidthRef.current = window.innerWidth;
      screenHeightRef.current = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  React.useEffect(() => {
    if (!isBouncing) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    let frameId = 0;
    const step = () => {
      const dir = directionRef.current;
      const el = elementRef.current;
      if (dir && el) {
        positionRef.current.x += dir.dx;
        positionRef.current.y += dir.dy;

        if (positionRef.current.x <= 0) {
          positionRef.current.x = 0;
          dir.dx = -dir.dx;
        } else if (positionRef.current.x + 50 >= screenWidthRef.current) {
          positionRef.current.x = Math.max(0, screenWidthRef.current - 50);
          dir.dx = -dir.dx;
        }

        if (positionRef.current.y <= 0) {
          positionRef.current.y = 0;
          dir.dy = -dir.dy;
        } else if (positionRef.current.y + 50 >= screenHeightRef.current) {
          positionRef.current.y = Math.max(0, screenHeightRef.current - 50);
          dir.dy = -dir.dy;
        }

        el.style.transform = `translate3d(${positionRef.current.x}px, ${positionRef.current.y}px, 0)`;
      }
      frameId = window.requestAnimationFrame(step);
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [isBouncing]);

  React.useEffect(() => {
    if (!isBouncing) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const colorTimer = window.setInterval(() => {
      const randomColor = `#${Math.floor(Math.random() * 0xffffff)
        .toString(16)
        .padStart(6, '0')}`;
      setColor(randomColor);
    }, 1000);

    return () => window.clearInterval(colorTimer);
  }, [isBouncing]);

  return (
    <div ref={elementRef} className={`${styles.kdIcon} ${isBouncing ? styles.bouncing : ''}`} aria-hidden="true">
      <svg width="50" height="50" viewBox="0 0 700 700" xmlns="http://www.w3.org/2000/svg">
        <path
          d="m350 72.137c-183.55 0-332.88 158.86-332.88 347.86h21c0-175 139.91-326.86 311.88-326.86s311.88 151.86 311.88 326.86h21c0-189-149.32-347.86-332.88-347.86z"
          fill="black"
        />
        <path
          d="m484.7 423.79c-45.387 0-83.496 32.684-94.023 76.609-13.715-7.4141-29.008-11.445-44.645-11.445-14.035 0-27.707 3.1484-40.27 9.1289-11.289-42.75-48.852-74.289-93.441-74.289-53.488 0-97 45.324-97 101.03s43.512 101.03 97 101.03c53.488 0 97-45.324 97-101.03 0-1.6094-0.16016-3.1836-0.23047-4.7812 11.25-6.6094 23.91-10.078 36.945-10.078 14.883 0 29.406 4.6836 41.742 13.223-0.015625 0.55469-0.085938 1.0859-0.085938 1.6367 0 55.707 43.52 101.03 97.008 101.03s96.992-45.324 96.992-101.03c-0.003906-55.711-43.504-101.04-96.992-101.04zm-272.38 181.05c-41.91 0-76-35.902-76-80.031s34.098-80.031 76-80.031 76 35.902 76 80.031-34.09 80.031-76 80.031zm272.38 0c-41.91 0-76.008-35.902-76.008-80.031s34.098-80.031 76.008-80.031c41.902 0 75.992 35.902 75.992 80.031s-34.09 80.031-75.992 80.031z"
          fill={color}
        />
      </svg>
    </div>
  );
}
