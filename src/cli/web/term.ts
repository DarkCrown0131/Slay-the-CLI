// Browser terminal driver: the TerminalPort implementation that runs the same
// app loop inside a page. xterm.js owns the screen and turns key presses into
// the byte sequences parseKeys already understands, so nothing above this file
// knows it is not a real terminal.

import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import type { TerminalPort } from "../term/terminal";

export interface WebTerminal extends TerminalPort {
  /** re-measure the container and resize the underlying xterm */
  fit(): void;
  /** the raw xterm instance, for focus and paste handling */
  raw: Terminal;
}

export function webTerminal(container: HTMLElement): WebTerminal {
  const term = new Terminal({
    fontFamily: 'Consolas, "Cascadia Mono", "Sarasa Mono SC", "Microsoft YaHei", monospace',
    fontSize: 16,
    lineHeight: 1.0,
    letterSpacing: 0,
    cursorBlink: true,
    cursorStyle: "block",
    scrollback: 2000,
    convertEol: false,
    allowTransparency: false,
    theme: {
      background: "#000000",
      foreground: "#d0d0d0",
      cursor: "#d0d0d0",
      selectionBackground: "#264f78",
    },
  });
  const fitAddon = new FitAddon();
  term.loadAddon(fitAddon);
  term.open(container);

  const encoder = new TextEncoder();
  const overflows = (): boolean => {
    const el = term.element;
    if (!el) return false;
    const cs = getComputedStyle(container);
    const available =
      container.clientHeight -
      (parseFloat(cs.paddingTop) || 0) -
      (parseFloat(cs.paddingBottom) || 0);
    return el.getBoundingClientRect().height > available + 0.5;
  };
  const fit = (): void => {
    try {
      fitAddon.fit();
    } catch {
      // a zero-sized container throws; the next resize will fix it
      return;
    }
    // FitAddon round-trips through whole cells, so the last row can still hang
    // half outside the box; drop rows until the screen really fits.
    for (let i = 0; i < 3 && overflows() && term.rows > 1; i++) {
      term.resize(term.cols, term.rows - 1);
    }
  };
  fit();

  // The page backdrop (scroll gutter, area under the last row) has to follow
  // the palette the app picked, or a white frame would float on black.
  const setLook = (background: string | null): void => {
    const light = background !== null;
    const bg = background ?? "#000000";
    term.options.theme = {
      background: bg,
      foreground: light ? "#1c1c1c" : "#d0d0d0",
      cursor: light ? "#1c1c1c" : "#d0d0d0",
      selectionBackground: light ? "#bcd6f2" : "#264f78",
    };
    document.body.style.backgroundColor = bg;
    document.documentElement.style.backgroundColor = bg;
    document.body.dataset.theme = light ? "light" : "dark";
  };
  setLook("#000000");

  return {
    raw: term,
    isTTY: () => true,
    cols: () => (term.cols > 0 ? term.cols : 80),
    rows: () => (term.rows > 0 ? term.rows : 24),
    write: (s) => {
      term.write(s);
    },
    onData: (cb) => {
      term.onData((data) => {
        cb(encoder.encode(data));
      });
    },
    onResize: (cb) => {
      term.onResize(() => {
        cb();
      });
    },
    setup: () => {
      term.reset();
      term.focus();
    },
    // the page is not a shell session: quitting leaves the last frame up
    restore: () => {},
    setLook,
    fit,
  };
}
