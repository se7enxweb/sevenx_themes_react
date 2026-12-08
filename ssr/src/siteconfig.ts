/**
 * The site settings the service renders with (menus, site info, front page), read at run time from site.config.json
 * (written by `exp:react:config --siteaccess=<name>` from the siteaccess's INI), so one build serves any installation.
 * EXP_SSR_SITE_CONFIG names another file. Read again when the file changes.
 */

import { readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface MenuEntry {
  nodeId: number;
  displayId: number;
}

export interface SiteConfig {
  siteName: string;
  siteDescription: string;
  language: string;
  mainMenu: MenuEntry[];
  footerMenu: MenuEntry[];
  siteInfoRemoteId: string;
  footerLinksRemoteId: string;
  homeNodeId: number;
  cookiePolicyNodeId?: number;
  privacyPolicyNodeId?: number;
  /** The footer line, as the siteaccess translates it (exp:react:config). */
  footerNotice?: string;
  /**
   * Pages that need a newer kernel, switched on once it is live: "shop/basket" renders the session's basket through
   * the session end point (commerce set, graphql/query for the visitor). Off by default.
   */
  enabledModules?: string[];
}

const FILE = process.env['EXP_SSR_SITE_CONFIG'] || join(dirname(fileURLToPath(import.meta.url)), '..', 'site.config.json');
let cached: { mtime: number; config: SiteConfig } | null = null;

export function getSiteConfig(): SiteConfig {
  const mtime = statSync(FILE).mtimeMs;
  if (!cached || cached.mtime !== mtime) cached = { mtime, config: JSON.parse(readFileSync(FILE, 'utf8')) as SiteConfig };
  return cached.config;
}
