import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { axe } from "vitest-axe";
import {
  Menu,
  MenuTrigger,
  MenuList,
  MenuItem,
  MenuSub,
  MenuSubTrigger,
  MenuSubContent,
} from "../Menu";

function renderMenu(onSelect = vi.fn()) {
  render(
    <>
      <Menu>
        <MenuTrigger>
          <button type="button">Options</button>
        </MenuTrigger>
        <MenuList label="Course actions">
          <MenuItem onSelect={onSelect}>Edit</MenuItem>
          <MenuItem disabled>Archive</MenuItem>
          <MenuItem>Duplicate</MenuItem>
          <MenuItem>Delete</MenuItem>
        </MenuList>
      </Menu>
      <button type="button">After</button>
    </>,
  );
  return { trigger: screen.getByRole("button", { name: "Options" }), onSelect };
}

function openWithKeyboard(trigger: HTMLElement, key = "ArrowDown") {
  trigger.focus();
  act(() => {
    fireEvent.keyDown(trigger, { key });
  });
}

const key = (k: string) =>
  act(() => {
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: k });
  });

describe("Menu keyboard accessibility (WAI-ARIA menu pattern)", () => {
  it('renders a focusable role="menu" container wired to the trigger', () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);

    const menu = screen.getByRole("menu", { name: "Course actions" });
    expect(menu).toHaveAttribute("tabindex", "-1");
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("aria-controls", menu.id);
  });

  it("moves focus to the first item on open and uses a roving tabindex", () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);

    const edit = screen.getByRole("menuitem", { name: "Edit" });
    expect(edit).toHaveFocus();
    expect(edit).toHaveAttribute("tabindex", "0");
    for (const name of ["Archive", "Duplicate", "Delete"]) {
      expect(screen.getByRole("menuitem", { name })).toHaveAttribute(
        "tabindex",
        "-1",
      );
    }
  });

  it("ArrowDown/ArrowUp move between items, skip disabled ones and wrap", () => {
    const { trigger } = renderMenu();
    openWithKeyboard(trigger);

    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveFocus();
    key("ArrowDown");
    const duplicate = screen.getByRole("menuitem", { name: "Duplicate" });
    expect(duplicate).toHaveFocus();
    expect(duplicate).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveAttribute(
      "tabindex",
      "-1",
    );

    key("ArrowDown");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    key("ArrowDown");
    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveFocus();
    key("ArrowUp");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
  });

  it("Home and End jump to the first and last items", () => {
    const { trigger } = renderMenu();
    openWithKeyboard(trigger);

    key("End");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    key("Home");
    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveFocus();
  });

  it("ArrowUp on the trigger opens the menu on the last item", () => {
    const { trigger } = renderMenu();
    openWithKeyboard(trigger, "ArrowUp");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
  });

  it("typeahead focuses the next item starting with the typed character", () => {
    const { trigger } = renderMenu();
    openWithKeyboard(trigger);
    key("d");
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveFocus();
    key("d");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
  });

  it("Escape closes the menu and returns focus to the trigger", () => {
    const { trigger } = renderMenu();
    openWithKeyboard(trigger);
    key("Escape");

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("Tab closes the menu", () => {
    const { trigger } = renderMenu();
    openWithKeyboard(trigger);
    key("Tab");

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("selecting an item calls onSelect, closes the menu and restores focus", () => {
    const { trigger, onSelect } = renderMenu();
    openWithKeyboard(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit" }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("supports a plain <button> child as the trigger", () => {
    render(
      <Menu>
        <button type="button">More</button>
        <MenuList label="More actions">
          <MenuItem>Share</MenuItem>
        </MenuList>
      </Menu>,
    );
    const trigger = screen.getByRole("button", { name: "More" });
    openWithKeyboard(trigger);
    expect(screen.getByRole("menuitem", { name: "Share" })).toHaveFocus();
    key("Escape");
    expect(trigger).toHaveFocus();
  });

  it("opens a submenu with ArrowRight and closes it with ArrowLeft", () => {
    render(
      <Menu>
        <MenuTrigger>
          <button type="button">Options</button>
        </MenuTrigger>
        <MenuList label="Course actions">
          <MenuItem>Edit</MenuItem>
          <MenuSub label="Share options">
            <MenuSubTrigger>Share</MenuSubTrigger>
            <MenuSubContent>
              <MenuItem>Copy link</MenuItem>
              <MenuItem>Email</MenuItem>
            </MenuSubContent>
          </MenuSub>
        </MenuList>
      </Menu>,
    );
    openWithKeyboard(screen.getByRole("button", { name: "Options" }));
    key("ArrowDown");
    const share = screen.getByRole("menuitem", { name: "Share" });
    expect(share).toHaveFocus();

    key("ArrowRight");
    expect(
      screen.getByRole("menu", { name: "Share options" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Copy link" })).toHaveFocus();
    key("ArrowDown");
    expect(screen.getByRole("menuitem", { name: "Email" })).toHaveFocus();

    key("ArrowLeft");
    expect(
      screen.queryByRole("menu", { name: "Share options" }),
    ).not.toBeInTheDocument();
    expect(share).toHaveFocus();
    // Parent menu is still open
    expect(
      screen.getByRole("menu", { name: "Course actions" }),
    ).toBeInTheDocument();
  });

  it("has no axe violations when open", async () => {
    const { trigger } = renderMenu();
    fireEvent.click(trigger);
    // jsdom cannot compute colours, and a component rendered on its own has no
    // page landmarks, so those page-level rules are left to the Playwright checks.
    const results = await axe(document.body, {
      rules: {
        "color-contrast": { enabled: false },
        region: { enabled: false },
      },
    });
    expect(results).toHaveNoViolations();
  });
});
