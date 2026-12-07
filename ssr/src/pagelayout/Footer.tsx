/** pagelayout/footer.tpl of media: logo, footer menu, social links, the footer links folder, the site notice. */

import type { ReactElement } from 'react';
import type { MenuItem, PageData } from '../types.js';
import { SiteLogo } from './Header.js';

function MenuLine({ items, kind }: { items: MenuItem[]; kind: 'additional_menu' | 'footer_links' }): ReactElement {
  const last = items.length - 1;
  return (
    <ul className="nav navbar-nav">
      {items.map((item, i) => (
        <li key={item.id} id={`menu-item-${kind}-location-id-${item.id}`} className={i === 0 ? 'firstli' : i === last ? 'lastli' : undefined} data-location-id={item.id}>
          <a href={item.href}>{item.name}</a>
        </li>
      ))}
    </ul>
  );
}

const SOCIAL = [
  ['facebook', 'Facebook'],
  ['twitter', 'Twitter'],
  ['instagram', 'Instagram'],
  ['linkedin', 'LinkedIn'],
] as const;

export function Footer({ page }: { page: PageData }): ReactElement {
  return (
    <footer className="site-footer">
      <div className="container">
        <SiteLogo page={page} />
        <div className="footer-menu">{page.footerMenu.length > 0 && <MenuLine items={page.footerMenu} kind="additional_menu" />}</div>
        <nav className="footer-social" role="navigation">
          <ul>
            {SOCIAL.map(([key, label]) => {
              const href = page.social[key];
              if (!href) return null;
              return (
                <li key={key}>
                  {/* media writes the attributes noreferrer and noopener (not rel); kept for the same DOM */}
                  <a href={href} aria-label={`Visit us on ${label}`} target="_blank" {...{ noreferrer: '', noopener: '' }}>
                    <i className={`icon-${key}`}></i>
                    <span className="tt">{label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
        {page.footerLinks.length > 0 && (
          <div className="footer-menu footer-links">
            <MenuLine items={page.footerLinks} kind="footer_links" />
          </div>
        )}
        <div className="footer-info">
          <a href={page.cookiePolicyHref} className="js-open-ng-cc d-block my-2">Cookie settings</a>
          <div>
            <div className="exp_richtext-field">
              <p>This demo site is built on Exponential 6.0.15+ and Exponential Layouts.</p>
            </div>
          </div>
          <address>
            Powered by <a href="https://se7enx.com">7x</a> &amp; <a href="https://exponential.earth">Exponential</a>
          </address>
        </div>
      </div>
    </footer>
  );
}
