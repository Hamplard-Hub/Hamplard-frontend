'use client';

import { useEffect, useId, useRef, type RefObject } from 'react';
import { X, Keyboard } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement>;
}

const SHORTCUTS = [
  { key: 'Space / K', action: 'Play / Pause video' },
  { key: 'F', action: 'Toggle Fullscreen' },
  { key: 'M', action: 'Mute / Unmute audio' },
  { key: '←  →', action: 'Seek backward / forward 10s' },
  { key: '↑  ↓', action: 'Volume up / down 10%' },
  { key: '0 – 9', action: 'Jump to 0% – 90% of video' },
];

export function KeyboardShortcutsModal({
  isOpen,
  onClose,
  triggerRef,
}: KeyboardShortcutsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
      triggerRef.current?.focus();
    }
  }, [isOpen, triggerRef]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 text-white backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="relative flex min-h-full items-center justify-center p-4 animate-fade-in">
        <div className="relative z-10 w-full max-w-md bg-ink-900 border border-white/20 rounded-2xl p-6 shadow-2xl space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <Keyboard className="w-5 h-5 text-saffron-400" aria-hidden="true" />
              <h2 id={titleId} className="text-lg font-semibold text-white">
                Keyboard Shortcuts
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close keyboard shortcuts"
              className="flex h-11 w-11 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2">
            {SHORTCUTS.map((s) => (
              <div
                key={s.key}
                className="flex flex-col justify-between p-2.5 rounded-xl bg-white/5 border border-white/10"
              >
                <kbd className="self-start px-2 py-1 bg-white/15 rounded-md text-xs font-mono text-saffron-300 font-semibold mb-1 shadow-sm">
                  {s.key}
                </kbd>
                <span className="text-xs text-slate-300 font-medium">{s.action}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-white/10 pt-4 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary min-h-11 px-4 text-xs text-white bg-white/10 hover:bg-white/20 border-white/20"
            >
              Close
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="absolute inset-0"
          tabIndex={-1}
          aria-hidden="true"
        />
      </div>
    </dialog>
  );
}
