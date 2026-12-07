/** pagelayout/header.tpl of media: logo, main menu, color mode, search and user menu (anonymous). */

import { useEffect, useState, type ReactElement } from 'react';
import { aliasHref } from '../lib.js';
import type { MenuItem, PageData } from '../types.js';

const LOGO = '/extension/sevenx_themes_media/design/media/images/site-logo.svg';

export function SiteLogo({ page }: { page: PageData }): ReactElement {
  return (
    <a className="site-logo" href={aliasHref(page.prefix, '')} title={page.siteName}>
      <img src={LOGO} alt={page.siteName} />
    </a>
  );
}

function menuClass(index: number, last: number, item: MenuItem): string | undefined {
  const c = [index === 0 ? 'firstli' : '', index === last ? 'lastli' : '', item.active ? 'active' : ''].filter(Boolean).join(' ');
  return c === '' ? undefined : c;
}

export function MainMenu({ items }: { items: MenuItem[] }): ReactElement {
  const last = items.length - 1;
  return (
    <nav className="main-navigation" id="mainNavigation" role="navigation">
      {items.length > 0 && (
        <ul className="nav navbar-nav">
          {items.map((item, i) => (
            <li key={item.id} id={`menu-item-main_menu-location-id-${item.id}`} className={menuClass(i, last, item)} data-location-id={item.id}>
              <a href={item.href}>{item.name}</a>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}

type Mode = 'light' | 'dark' | 'darker' | 'system';
const MODES: Mode[] = ['light', 'dark', 'darker', 'system'];
const MODE_LABEL: Record<Mode, string> = { light: 'Color mode: Light', dark: 'Color mode: Dark', darker: 'Color mode: Darker', system: 'Color mode: Follow system' };

/** The color mode button: the same storage (localStorage exp-media-theme, cookie exp_media_theme) as media's script. */
function ColorMode(): ReactElement {
  const [mode, setMode] = useState<Mode>('system');
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem('exp-media-theme');
      if (stored && (MODES as string[]).includes(stored)) setMode(stored as Mode);
    } catch {
      /* storage blocked: keep following the system */
    }
  }, []);
  const next = () => {
    const value = MODES[(MODES.indexOf(mode) + 1) % MODES.length] ?? 'system';
    setMode(value);
    try {
      window.localStorage.setItem('exp-media-theme', value);
    } catch {
      /* ignore */
    }
    document.cookie = `exp_media_theme=${value}; path=/; max-age=31536000; samesite=lax`;
    const dark = value === 'dark' || value === 'darker' || (value === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', value === 'system' ? (dark ? 'dark' : 'light') : value);
    document.documentElement.setAttribute('data-theme-choice', value);
  };
  return (
    <div className="header-theme">
      <button type="button" className="header-theme-toggle" id="exp-theme-toggle" title={MODE_LABEL[mode]} data-label-light={MODE_LABEL.light} data-label-dark={MODE_LABEL.dark} data-label-darker={MODE_LABEL.darker} data-label-system={MODE_LABEL.system} onClick={next}>
        <svg className="header-theme-icon header-theme-icon-light" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" />
        </svg>
        <svg className="header-theme-icon header-theme-icon-dark" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
        </svg>
        <svg className="header-theme-icon header-theme-icon-darker" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
          <path d="M17 2l.9 2.1L20 5l-2.1.9L17 8l-.9-2.1L14 5l2.1-.9zM21 8.5l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" />
        </svg>
        <svg className="header-theme-icon header-theme-icon-system" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
        </svg>
        <span className="sr-only header-theme-label">{MODE_LABEL[mode]}</span>
      </button>
      <span className="sr-only" id="exp-theme-status" role="status" aria-live="polite"></span>
    </div>
  );
}

function SearchBox({ page }: { page: PageData }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <div className={open ? 'header-search open' : 'header-search'}>
      <button type="button" className="searchbox-toggle" title="Search" aria-expanded={open} aria-controls="site-wide-search" onClick={() => setOpen(!open)}>
        <i className="icon-search" aria-hidden="true"></i>
        <span className="sr-only">Search</span>
      </button>
      <form className="navbar-search" method="post" action={aliasHref(page.prefix, 'content/search')} id="site-wide-search" role="search">
        <label htmlFor="site-wide-search-field" className="sr-only">Search</label>
        <input className="search-query" type="search" name="SearchText" id="site-wide-search-field" placeholder="Search" />
        <button type="submit" className="search-submit">Search</button>
        <link rel="stylesheet" href="/design/standard/stylesheets/front_search.css" />
        <div className="exps-suggest" id="site-search-suggest" hidden data-suggest-box="" data-suggest-prefix="exps-suggest" data-suggest-url={aliasHref(page.prefix, 'content/sitesuggest')} data-suggest-min="3" data-text-all="View all results" data-text-count="%count results" data-text-count-one="One result" data-text-found="%count suggestions" data-text-none="No suggestions" data-text-failed="The suggestions could not be loaded.">
          <ul className="exps-suggest-list" id="site-search-suggest-list" role="listbox" aria-label="Suggestions"></ul>
        </div>
        <p className="exps-suggest-status exps-sr-only" id="site-search-suggest-status" role="status" aria-live="polite"></p>
        <script src="/design/standard/javascript/page/search_suggest.js" defer></script>
      </form>
    </div>
  );
}

function UserMenu({ page }: { page: PageData }): ReactElement {
  const [open, setOpen] = useState(false);
  const p = page.prefix;
  return (
    <div className="header-user" id="header-user">
      <button type="button" className="header-user-toggle" id="header-user-toggle" aria-expanded={open} aria-controls="header-user-menu" title="User menu" onClick={() => setOpen(!open)}>
        <i className="icon-user" aria-hidden="true"></i>
        <span className="sr-only">User menu</span>
      </button>
      <div className="header-user-menu" id="header-user-menu" hidden={!open}>
        <ul className="header-user-links">
          <li><a href={aliasHref(p, 'user/login')} data-exp-um="login">Sign in</a></li>
          <li><a href={aliasHref(p, 'user/register')} data-exp-um="register">Register</a></li>
          <li><a href={aliasHref(p, 'shop/basket')} data-exp-um="basket">Cart</a></li>
        </ul>
        <ul className="header-user-links header-user-site">
          <li><a href={aliasHref(p, `content/view/sitemap/${page.node.pathArray[2] ?? page.node.locationId}`)} data-exp-um="sitemap">Sitemap</a></li>
          <li><a href={aliasHref(p, `content/view/tagcloud/${page.node.pathArray[2] ?? page.node.locationId}`)} data-exp-um="tagcloud">Tag cloud</a></li>
        </ul>
      </div>
    </div>
  );
}

export function Header({ page }: { page: PageData }): ReactElement {
  const [navOpen, setNavOpen] = useState(false);
  return (
    <header className={navOpen ? 'site-header nav-open' : 'site-header'}>
      <div className="header-content container">
        <SiteLogo page={page} />
        <button className="mainnav-toggle" aria-label="Menu" aria-controls="mainNavigation" aria-expanded={navOpen} onClick={() => setNavOpen(!navOpen)}>
          <span className="hamburger" aria-hidden="true"></span>
        </button>
        <MainMenu items={page.mainMenu} />
        <ColorMode />
        <SearchBox page={page} />
        <UserMenu page={page} />
      </div>
    </header>
  );
}
