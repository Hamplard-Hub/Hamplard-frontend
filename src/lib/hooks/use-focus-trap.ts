'use client';

import { useEffect, useRef, type RefObject } from 'react';

interface UseMobileDrawerFocusTrapOptions {
  isOpen: boolean;
  containerRef: RefObject<HTMLElement>;
  /** Element to refocus on close. Defaults to whatever had focus when the container opened. */
  triggerRef?: RefObject<HTMLElement>;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Traps keyboard focus within a container while it is open, closes on Escape,
 * and returns focus to the trigger (or the previously focused element) when closed.
 */
export function useMobileDrawerFocusTrap({
  isOpen,
  containerRef,
  triggerRef,
  onClose,
}: UseMobileDrawerFocusTrapOptions) {
  // Keep the latest onClose without re-running the trap (and moving focus) each render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const container = containerRef.current;
    if (!container) return;

    const restoreTarget = triggerRef?.current ?? document.activeElement;

    const getFocusable = (): HTMLElement[] =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null,
      );

    const focusable = getFocusable();
    focusable[0]?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key !== 'Tab') return;

      const items = getFocusable();
      if (items.length === 0) return;

      const first = items[0];
      const last = items[items.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (restoreTarget instanceof HTMLElement && restoreTarget.isConnected) {
        restoreTarget.focus();
      }
    };
  }, [isOpen, containerRef, triggerRef]);
}
