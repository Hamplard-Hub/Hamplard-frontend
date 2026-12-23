'use client';

import { useEffect, useRef } from 'react';

const CONFIRMATION_MESSAGE = 'You have unsaved changes. Are you sure you want to leave this page?';
const dirtyStates = new Set<{ current: boolean }>();

function hasUnsavedChanges() {
  return Array.from(dirtyStates).some((state) => state.current);
}

function handleBeforeUnload(event: BeforeUnloadEvent) {
  if (!hasUnsavedChanges()) return;
  event.preventDefault();
  event.returnValue = CONFIRMATION_MESSAGE;
}

function handleDocumentClick(event: MouseEvent) {
  if (!hasUnsavedChanges() || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  const target = event.target;
  if (!(target instanceof Element)) return;
  const link = target.closest('a[href]');
  if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || link.hasAttribute('download')) return;

  const destination = new URL(link.href, window.location.href);
  if (
    destination.origin !== window.location.origin ||
    (destination.pathname === window.location.pathname &&
      destination.search === window.location.search)
  ) return;

  if (window.confirm(CONFIRMATION_MESSAGE)) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
}

function handlePopState(event: PopStateEvent) {
  if (!hasUnsavedChanges() || window.confirm(CONFIRMATION_MESSAGE)) return;
  event.stopImmediatePropagation();
  window.history.forward();
}

function addNavigationGuards() {
  window.addEventListener('beforeunload', handleBeforeUnload);
  document.addEventListener('click', handleDocumentClick, true);
  window.addEventListener('popstate', handlePopState, true);
}

function removeNavigationGuards() {
  window.removeEventListener('beforeunload', handleBeforeUnload);
  document.removeEventListener('click', handleDocumentClick, true);
  window.removeEventListener('popstate', handlePopState, true);
}

export function useUnsavedChanges(isDirty: boolean) {
  const dirtyState = useRef(isDirty);
  dirtyState.current = isDirty;

  useEffect(() => {
    dirtyStates.add(dirtyState);
    if (dirtyStates.size === 1) addNavigationGuards();

    return () => {
      dirtyStates.delete(dirtyState);
      if (dirtyStates.size === 0) removeNavigationGuards();
    };
  }, []);
}
