"use client";

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  createContext,
  useContext,
  useId,
} from "react";
import { cn } from "@/lib/utils";
import { ChevronRight, Check } from "lucide-react";

/* ===========================================================================
   Types
   =========================================================================== */

interface MenuProps {
  /** Menu content */
  children: React.ReactNode;
}

interface MenuTriggerProps {
  /** Trigger element */
  children: React.ReactNode;
  /** Additional className */
  className?: string;
  /** Pass ref to trigger element */
  triggerRef?: React.RefObject<HTMLButtonElement>;
}

interface MenuListProps {
  /** Menu items */
  children: React.ReactNode;
  /** Label for accessibility */
  label?: string;
  /** Additional className */
  className?: string;
  /** Alignment */
  align?: "start" | "center" | "end";
  /** Side offset */
  sideOffset?: number;
  /** Align offset */
  alignOffset?: number;
}

interface MenuItemProps {
  /** Item content */
  children: React.ReactNode;
  /** Callback when item is selected */
  onSelect?: (event: React.MouseEvent | React.KeyboardEvent) => void;
  /** Disable the item */
  disabled?: boolean;
  /** Item value for radio/checkbox groups */
  value?: string;
  /** Additional className */
  className?: string;
  /** Destructive action */
  destructive?: boolean;
  /** Start icon */
  icon?: React.ReactNode;
  /** End icon */
  endIcon?: React.ReactNode;
  /** Keyboard shortcut hint */
  shortcut?: string;
}

interface MenuCheckboxItemProps extends MenuItemProps {
  /** Checked state */
  checked?: boolean;
}

interface MenuRadioGroupProps {
  /** Radio items */
  children: React.ReactNode;
  /** Group value */
  value?: string;
  /** Callback when value changes */
  onValueChange?: (value: string) => void;
  /** Group label */
  label?: string;
}

interface MenuRadioItemProps extends MenuItemProps {
  /** Group this radio belongs to */
  groupValue?: string;
}

interface MenuDividerProps {
  /** Additional className */
  className?: string;
}

interface MenuSubProps {
  /** Nested menu content */
  children: React.ReactNode;
  /** Sub menu label */
  label?: string;
}

interface MenuSubTriggerProps {
  /** Trigger content */
  children: React.ReactNode;
  /** Additional className */
  className?: string;
}

interface MenuSubContentProps {
  /** Sub menu content */
  children: React.ReactNode;
  /** Additional className */
  className?: string;
}

/* ===========================================================================
   Context
   =========================================================================== */

type FocusIntent = "first" | "last";

interface MenuContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Open the menu and move focus to its first or last enabled item. */
  openMenu: (intent?: FocusIntent) => void;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
  focusIntentRef: React.MutableRefObject<FocusIntent>;
  labelId: string;
  /** Id of the item that currently owns tabIndex={0} (roving tabindex). */
  activeItemId: string | null;
  setActiveItemId: (id: string | null) => void;
}

const MenuContext = createContext<MenuContextValue | null>(null);

function useMenuContext() {
  const context = useContext(MenuContext);
  if (!context) {
    throw new Error("Menu components must be used within a Menu");
  }
  return context;
}

/* ===========================================================================
   MenuRadioGroup Context
   =========================================================================== */

interface MenuRadioGroupContextValue {
  value?: string;
  onValueChange?: (value: string) => void;
}

const MenuRadioGroupContext = createContext<MenuRadioGroupContextValue | null>(null);

function useMenuRadioGroupContext() {
  return useContext(MenuRadioGroupContext);
}

/* ===========================================================================
   MenuSub Context
   =========================================================================== */

interface MenuSubContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  contentRef: React.RefObject<HTMLDivElement | null>;
  /** Set when the submenu is opened from the keyboard, so its first item receives focus. */
  focusOnOpenRef: React.MutableRefObject<boolean>;
  contentId: string;
  label?: string;
}

const MenuSubContext = createContext<MenuSubContextValue | null>(null);

/* ===========================================================================
   Keyboard / focus helpers (WAI-ARIA menu pattern)
   =========================================================================== */

const MENU_ITEM_SELECTOR =
  '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';

/**
 * Enabled items that belong directly to `container`. Items of nested
 * submenus are excluded so each menu only navigates its own items.
 */
function getMenuItems(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR)).filter(
    (el) =>
      el.closest('[role="menu"]') === container &&
      !el.hasAttribute("disabled") &&
      el.getAttribute("aria-disabled") !== "true"
  );
}

function focusItem(container: HTMLElement | null, which: FocusIntent) {
  if (!container) return;
  const items = getMenuItems(container);
  const target = which === "first" ? items[0] : items[items.length - 1];
  if (target) {
    target.focus();
  } else {
    // No enabled items: keep focus inside the menu container itself.
    container.focus();
  }
}

/**
 * Arrow keys, Home/End and typeahead for a role="menu" container.
 * Returns true when the key was handled.
 */
function navigateMenu(e: React.KeyboardEvent<HTMLElement>, container: HTMLElement): boolean {
  const items = getMenuItems(container);
  if (items.length === 0) return false;

  const currentIndex = items.findIndex((item) => item === document.activeElement);
  let next: HTMLElement | undefined;

  switch (e.key) {
    case "ArrowDown":
      next = items[currentIndex === -1 ? 0 : (currentIndex + 1) % items.length];
      break;
    case "ArrowUp":
      next =
        items[
          currentIndex === -1
            ? items.length - 1
            : (currentIndex - 1 + items.length) % items.length
        ];
      break;
    case "Home":
      next = items[0];
      break;
    case "End":
      next = items[items.length - 1];
      break;
    default:
      // Typeahead: next item whose label starts with the typed character
      if (e.key.length === 1 && e.key !== " " && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const lowerKey = e.key.toLowerCase();
        const startIndex = currentIndex + 1;
        const ordered = [...items.slice(startIndex), ...items.slice(0, startIndex)];
        next = ordered.find((item) =>
          (item.textContent ?? "").trim().toLowerCase().startsWith(lowerKey)
        );
      }
      if (!next) return false;
  }

  e.preventDefault();
  next?.focus();
  return true;
}

/**
 * Roving tabindex for one menu item: only the active item is in the tab
 * sequence (tabIndex 0); every other item gets -1.
 */
function useMenuItemFocus() {
  const id = useId();
  const { activeItemId, setActiveItemId } = useMenuContext();
  return {
    id,
    tabIndex: activeItemId === id ? 0 : -1,
    onFocus: () => setActiveItemId(id),
  };
}

/* ===========================================================================
   Main Menu Component
   =========================================================================== */

export function Menu({ children }: MenuProps) {
  const [open, setOpenState] = useState(false);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const focusIntentRef = useRef<FocusIntent>("first");

  // Stable across renders so the trigger's aria-controls matches the menu id
  const labelId = `menu-${useId().replace(/:/g, "")}`;

  const openMenu = useCallback((intent: FocusIntent = "first") => {
    focusIntentRef.current = intent;
    setOpenState(true);
  }, []);

  const setOpen = useCallback((next: boolean) => {
    if (next) focusIntentRef.current = "first";
    setOpenState(next);
  }, []);

  const handleClose = useCallback(() => {
    setOpenState(false);
    triggerRef.current?.focus();
  }, []);

  // Reset roving focus whenever the menu closes
  useEffect(() => {
    if (!open) setActiveItemId(null);
  }, [open]);

  // Close on outside click
  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (
        contentRef.current &&
        !contentRef.current.contains(e.target as Node) &&
        !triggerRef.current?.contains(e.target as Node)
      ) {
        handleClose();
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, handleClose]);

  // Prevent scroll when open
  useEffect(() => {
    if (!open) return;
    const originalStyle = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, [open]);

  const contextValue: MenuContextValue = {
    open,
    setOpen,
    openMenu,
    onClose: handleClose,
    triggerRef,
    contentRef,
    focusIntentRef,
    labelId,
    activeItemId,
    setActiveItemId,
  };

  return (
    <MenuContext.Provider value={contextValue}>
      {React.Children.map(children, (child) => {
        if (React.isValidElement(child) && child.type === "button") {
          // A plain <button> child is wired up as the trigger
          return <TriggerClone child={child as React.ReactElement<TriggerChildProps>} />;
        }
        return child;
      })}
    </MenuContext.Provider>
  );
}

/* ===========================================================================
   Trigger - Internal
   =========================================================================== */

type TriggerChildProps = {
  ref?: React.Ref<HTMLButtonElement>;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLButtonElement>) => void;
  "aria-haspopup"?: string;
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
  className?: string;
};

function assignRef<T>(ref: React.Ref<T> | undefined, value: T | null) {
  if (!ref) return;
  if (typeof ref === "function") ref(value);
  else (ref as React.MutableRefObject<T | null>).current = value;
}

function TriggerClone({
  child,
  triggerRef: externalRef,
  className,
}: {
  child: React.ReactElement<TriggerChildProps>;
  triggerRef?: React.Ref<HTMLButtonElement>;
  className?: string;
}) {
  const { open, setOpen, openMenu, triggerRef, labelId } = useMenuContext();
  const childProps = child.props;

  const setRef = useCallback(
    (node: HTMLButtonElement | null) => {
      (triggerRef as React.MutableRefObject<HTMLButtonElement | null>).current = node;
      assignRef(externalRef, node);
    },
    [triggerRef, externalRef]
  );

  return React.cloneElement(child, {
    ref: setRef,
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      childProps.onClick?.(e);
      setOpen(!open);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      childProps.onKeyDown?.(e);
      // Menu button pattern: ArrowDown opens on the first item, ArrowUp on the last.
      // Enter and Space reach onClick through the native button.
      if (e.key === "ArrowDown") {
        e.preventDefault();
        openMenu("first");
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        openMenu("last");
      }
    },
    "aria-haspopup": "menu",
    "aria-expanded": open,
    "aria-controls": open ? `${labelId}-content` : undefined,
    ...(className !== undefined ? { className } : {}),
  });
}

/* ===========================================================================
   MenuTrigger - For external use
   =========================================================================== */

export function MenuTrigger({
  children,
  className,
  triggerRef,
}: MenuTriggerProps) {
  return (
    <>
      {React.Children.map(children, (child) => {
        if (React.isValidElement(child)) {
          return (
            <TriggerClone
              child={child as React.ReactElement<TriggerChildProps>}
              triggerRef={triggerRef}
              className={className}
            />
          );
        }
        return child;
      })}
    </>
  );
}

/* ===========================================================================
   MenuList Component
   =========================================================================== */

export function MenuList({
  children,
  label,
  className,
  align = "start",
  sideOffset = 4,
  alignOffset = 0,
}: MenuListProps) {
  const { open, onClose, contentRef, focusIntentRef, labelId } = useMenuContext();

  // Move focus into the menu when it opens (WAI-ARIA menu pattern)
  useEffect(() => {
    if (!open) return;
    focusItem(contentRef.current, focusIntentRef.current);
  }, [open, contentRef, focusIntentRef]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const container = contentRef.current;
    if (!container) return;

    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === "Tab") {
      // Close and hand focus back to the trigger; the browser then
      // continues the Tab move from there.
      onClose();
      return;
    }
    navigateMenu(e, container);
  };

  return (
    <div
      ref={contentRef}
      role="menu"
      aria-label={label}
      aria-orientation="vertical"
      id={`${labelId}-content`}
      tabIndex={-1}
      className={cn(
        "z-50 min-w-[12rem] overflow-hidden rounded-lg border border-ink-200 bg-white p-1 shadow-lg",
        "animate-in fade-in zoom-in-95 duration-150",
        "absolute mt-2",
        align === "start" && `left-[${alignOffset}px]`,
        align === "center" && "left-1/2 -translate-x-1/2",
        align === "end" && `right-[${alignOffset}px]`,
        className
      )}
      style={{ marginTop: `${sideOffset}px` }}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={handleKeyDown}
    >
      {children}
    </div>
  );
}

/* ===========================================================================
   MenuItem Component
   =========================================================================== */

export function MenuItem({
  children,
  onSelect,
  disabled = false,
  className,
  destructive = false,
  icon,
  endIcon,
  shortcut,
}: MenuItemProps) {
  const { onClose } = useMenuContext();
  const focusProps = useMenuItemFocus();

  const handleClick = (e: React.MouseEvent) => {
    if (disabled) return;
    onSelect?.(e);
    onClose();
  };

  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      aria-disabled={disabled || undefined}
      {...focusProps}
      onClick={handleClick}
      className={cn(
        "flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-sm",
        "text-left transition-colors duration-150",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary focus-visible:ring-inset",
        disabled && "cursor-not-allowed opacity-50",
        !disabled && destructive
          ? "text-rose-600 hover:bg-rose-50"
          : !disabled && "text-ink-900 hover:bg-ink-100",
        className
      )}
    >
      {icon && <span aria-hidden="true" className="flex-shrink-0">{icon}</span>}
      <span className="flex-1 truncate">{children}</span>
      {shortcut && (
        <span className="text-xs text-ink-400">{shortcut}</span>
      )}
      {endIcon && <span aria-hidden="true" className="flex-shrink-0">{endIcon}</span>}
    </button>
  );
}

/* ===========================================================================
   MenuCheckboxItem Component
   =========================================================================== */

export function MenuCheckboxItem({
  children,
  checked = false,
  onSelect,
  disabled = false,
  className,
  icon,
}: MenuCheckboxItemProps) {
  const focusProps = useMenuItemFocus();

  const handleClick = (e: React.MouseEvent) => {
    if (disabled) return;
    onSelect?.(e);
    // Don't close on checkbox toggle - let consumer handle state
  };

  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      {...focusProps}
      onClick={handleClick}
      className={cn(
        "flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-sm",
        "text-left transition-colors duration-150",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary focus-visible:ring-inset",
        disabled && "cursor-not-allowed opacity-50",
        !disabled && "text-ink-900 hover:bg-ink-100",
        className
      )}
    >
      <span className="flex h-4 w-4 items-center justify-center">
        {checked && <Check className="h-3 w-3" aria-hidden="true" />}
      </span>
      {icon && <span aria-hidden="true" className="flex-shrink-0">{icon}</span>}
      <span className="flex-1">{children}</span>
    </button>
  );
}

/* ===========================================================================
   MenuRadioGroup Component
   =========================================================================== */

export function MenuRadioGroup({
  children,
  value,
  onValueChange,
  label,
}: MenuRadioGroupProps) {
  const { labelId } = useMenuContext();

  return (
    <div role="group" aria-label={label || labelId}>
      <MenuRadioGroupContext.Provider value={{ value, onValueChange }}>
        {children}
      </MenuRadioGroupContext.Provider>
    </div>
  );
}

/* ===========================================================================
   MenuRadioItem Component
   =========================================================================== */

export function MenuRadioItem({
  children,
  onSelect,
  disabled = false,
  value,
  className,
  icon,
}: MenuRadioItemProps) {
  const { onClose } = useMenuContext();
  const radioContext = useMenuRadioGroupContext();
  const isChecked = radioContext?.value === value;
  const focusProps = useMenuItemFocus();

  const handleClick = (e: React.MouseEvent) => {
    if (disabled) return;
    radioContext?.onValueChange?.(value!);
    onSelect?.(e);
    onClose();
  };

  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={isChecked}
      disabled={disabled}
      aria-disabled={disabled || undefined}
      {...focusProps}
      onClick={handleClick}
      className={cn(
        "flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-sm",
        "text-left transition-colors duration-150",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary focus-visible:ring-inset",
        disabled && "cursor-not-allowed opacity-50",
        !disabled && "text-ink-900 hover:bg-ink-100",
        className
      )}
    >
      <span className="flex h-4 w-4 items-center justify-center">
        {isChecked && (
          <span className="h-2 w-2 rounded-full bg-hamplard-primary" />
        )}
      </span>
      {icon && <span className="flex-shrink-0">{icon}</span>}
      <span className="flex-1">{children}</span>
    </button>
  );
}

/* ===========================================================================
   MenuDivider Component
   =========================================================================== */

export function MenuDivider({ className }: MenuDividerProps) {
  return (
    <div
      role="separator"
      className={cn("my-1 h-px bg-ink-200", className)}
    />
  );
}


/* ===========================================================================
   MenuSub Component (Nested Menus)
   =========================================================================== */

export function MenuSub({ children, label }: MenuSubProps) {
  const [isOpen, setIsOpen] = useState(false);
  const subTriggerRef = useRef<HTMLButtonElement>(null);
  const subContentRef = useRef<HTMLDivElement>(null);
  const focusOnOpenRef = useRef(false);
  const contentId = `menu-sub-${useId().replace(/:/g, "")}`;

  const setOpen = useCallback((next: boolean) => {
    if (!next) focusOnOpenRef.current = false;
    setIsOpen(next);
  }, []);

  return (
    <MenuSubContext.Provider
      value={{
        open: isOpen,
        setOpen,
        triggerRef: subTriggerRef,
        contentRef: subContentRef,
        focusOnOpenRef,
        contentId,
        label,
      }}
    >
      {/* Hover on the wrapper (trigger + submenu) so moving into the submenu keeps it open */}
      <div
        className="relative"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
      >
        {children}
      </div>
    </MenuSubContext.Provider>
  );
}

export function MenuSubTrigger({
  children,
  className,
}: MenuSubTriggerProps) {
  const sub = useContext(MenuSubContext);
  const focusProps = useMenuItemFocus();

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!sub) return;
    if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      if (sub.open) {
        focusItem(sub.contentRef.current, "first");
      } else {
        sub.focusOnOpenRef.current = true;
        sub.setOpen(true);
      }
    }
  };

  return (
    <button
      type="button"
      ref={sub?.triggerRef}
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={sub?.open ?? false}
      aria-controls={sub?.open ? sub.contentId : undefined}
      {...focusProps}
      onClick={() => sub?.setOpen(!sub.open)}
      onKeyDown={handleKeyDown}
      className={cn(
        "flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 text-sm",
        "text-left text-ink-900 transition-colors duration-150",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-hamplard-primary focus-visible:ring-inset",
        "hover:bg-ink-100",
        className
      )}
    >
      {children}
      <ChevronRight className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export function MenuSubContent({
  children,
  className,
}: MenuSubContentProps) {
  const sub = useContext(MenuSubContext);
  const isOpen = sub ? sub.open : true;

  // Focus the first item when the submenu was opened from the keyboard
  useEffect(() => {
    if (!sub || !sub.open || !sub.focusOnOpenRef.current) return;
    sub.focusOnOpenRef.current = false;
    focusItem(sub.contentRef.current, "first");
  }, [sub]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const container = sub?.contentRef.current;
    if (!container || !sub) return;

    if (e.key === "Escape" || e.key === "ArrowLeft") {
      // Close only the submenu and return focus to its trigger
      e.preventDefault();
      e.stopPropagation();
      sub.setOpen(false);
      sub.triggerRef.current?.focus();
      return;
    }
    if (e.key === "Tab") return; // bubble up so the whole menu closes
    if (navigateMenu(e, container)) e.stopPropagation();
  };

  return (
    <div
      ref={sub?.contentRef}
      id={sub?.contentId}
      role="menu"
      aria-label={sub?.label}
      aria-orientation="vertical"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className={cn(
        "z-50 min-w-[12rem] overflow-hidden rounded-lg border border-ink-200 bg-white p-1 shadow-lg",
        "animate-in fade-in zoom-in-95 duration-150",
        "absolute left-full top-0 ml-1",
        className
      )}
    >
      {children}
    </div>
  );
}

/* ===========================================================================
   Export
   =========================================================================== */

export default Menu;
