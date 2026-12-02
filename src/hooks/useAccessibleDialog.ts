import { useEffect, useRef, RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Provides accessible dialog focus trapping and focus restoration
 * without breaking nested overlays (such as lightboxes).
 */
export function useAccessibleDialog(
  isOpen: boolean,
  containerRef: RefObject<HTMLElement | null>,
  onClose?: () => void
) {
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousActiveElementRef.current = document.activeElement as HTMLElement | null;

    const container = containerRef.current;
    if (container) {
      // Defer slightly so mounted animations/children are ready in DOM
      const rafId = window.requestAnimationFrame(() => {
        if (!container.contains(document.activeElement)) {
          const focusables = Array.from(
            container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
          ).filter((el) => el.offsetParent !== null || el === document.activeElement);

          if (focusables.length > 0) {
            focusables[0].focus({ preventScroll: true });
          } else {
            container.focus({ preventScroll: true });
          }
        }
      });

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && onClose) {
          e.stopPropagation();
          onClose();
          return;
        }

        if (e.key !== 'Tab') return;

        const currentFocusables = Array.from(
          container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (currentFocusables.length === 0) {
          e.preventDefault();
          container.focus();
          return;
        }

        const first = currentFocusables[0];
        const last = currentFocusables[currentFocusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || !container.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (!active || active === last || !container.contains(active)) {
            e.preventDefault();
            first.focus();
          }
        }
      };

      document.addEventListener('keydown', handleKeyDown);

      return () => {
        window.cancelAnimationFrame(rafId);
        document.removeEventListener('keydown', handleKeyDown);
        const prev = previousActiveElementRef.current;
        if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
          prev.focus({ preventScroll: true });
        }
      };
    }

    return undefined;
  }, [isOpen, containerRef, onClose]);
}
