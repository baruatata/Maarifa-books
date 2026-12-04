"use client";

import { useState } from "react";

export function HeaderMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="header-menu-shell">
      <button
        type="button"
        className="header-menu-trigger"
        aria-label={open ? "Funga menyu" : "Fungua menyu"}
        aria-expanded={open}
        aria-controls="header-menu-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <span />
        <span />
        <span />
      </button>
      <div id="header-menu-panel" className={open ? "header-menu-panel is-open" : "header-menu-panel"} onClick={(event) => {
        if ((event.target as HTMLElement).closest("a,button")) setOpen(false);
      }}>
        {children}
      </div>
    </div>
  );
}
