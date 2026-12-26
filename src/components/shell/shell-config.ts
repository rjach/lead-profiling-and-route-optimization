/** Names and limits shared by the pre-paint script in the root layout and the shell components. */
export const SIDEBAR_COOKIE = "rounds_sidebar";
export const SIDEBAR_RAIL = "rail";
export const SIDEBAR_OPEN = "open";
export const THEME_STORAGE_KEY = "rounds-theme";
export const DETAIL_WIDTH_STORAGE_KEY = "rounds.detail-width";
export const DETAIL_WIDTH_DEFAULT = 380;
export const DETAIL_WIDTH_MIN = 320;
export const DETAIL_WIDTH_MAX = 720;

/**
 * Browser chrome colour per theme. Mirrors --bg in globals.css; written as rgb() because
 * `theme-color` does not accept oklch() everywhere.
 */
export const THEME_COLOR = { light: "rgb(251 250 248)", dark: "rgb(18 18 16)" } as const;

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Runs in <head> before the first paint: applies the remembered sidebar state and detail panel
 * width, so nothing jumps when React hydrates. In development it also honours `?theme=dark|light`
 * and `?sidebar=rail|open`, which is how screenshots of each state are taken.
 *
 * @param allowQueryOverrides - Whether the `?theme` and `?sidebar` overrides are active
 * @returns Source of the inline script
 */
export function getBootScript(allowQueryOverrides: boolean): string {
  const overrides = allowQueryOverrides
    ? `var q=new URLSearchParams(location.search),t=q.get("theme"),s=q.get("sidebar");` +
      `if(t==="dark"||t==="light")localStorage.setItem("${THEME_STORAGE_KEY}",t);` +
      `if(s==="${SIDEBAR_RAIL}"||s==="${SIDEBAR_OPEN}")document.cookie="${SIDEBAR_COOKIE}="+s+"; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax";`
    : "";
  return (
    `(function(){try{var d=document.documentElement;${overrides}` +
    `var m=document.cookie.match(/(?:^|; )${SIDEBAR_COOKIE}=([^;]*)/);` +
    `if(m&&m[1]==="${SIDEBAR_RAIL}")d.setAttribute("data-sidebar","${SIDEBAR_RAIL}");` +
    `var w=parseInt(localStorage.getItem("${DETAIL_WIDTH_STORAGE_KEY}"),10);` +
    `if(w>=${DETAIL_WIDTH_MIN}&&w<=${DETAIL_WIDTH_MAX})d.style.setProperty("--detail-w",w+"px")` +
    `}catch(e){}})()`
  );
}

/** Reads the remembered sidebar state in the browser. */
export function readSidebarCollapsed(): boolean {
  const match = document.cookie.match(new RegExp(`(?:^|; )${SIDEBAR_COOKIE}=([^;]*)`));
  return match?.[1] === SIDEBAR_RAIL;
}

/** Remembers the sidebar state for a year. */
export function writeSidebarCollapsed(collapsed: boolean): void {
  const value = collapsed ? SIDEBAR_RAIL : SIDEBAR_OPEN;
  document.cookie = `${SIDEBAR_COOKIE}=${value}; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
}

/** Clamps a detail panel width to the allowed range. */
export function clampDetailWidth(width: number): number {
  return Math.min(DETAIL_WIDTH_MAX, Math.max(DETAIL_WIDTH_MIN, Math.round(width)));
}

/** Reads the remembered detail panel width, or the default. */
export function readDetailWidth(): number {
  try {
    const stored = Number.parseInt(localStorage.getItem(DETAIL_WIDTH_STORAGE_KEY) ?? "", 10);
    return Number.isFinite(stored) ? clampDetailWidth(stored) : DETAIL_WIDTH_DEFAULT;
  } catch {
    return DETAIL_WIDTH_DEFAULT;
  }
}
