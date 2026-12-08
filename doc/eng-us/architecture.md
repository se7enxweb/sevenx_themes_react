# Architecture and development

## The parts

- **The design `react_media`** (`design/react_media`): empty on purpose. A siteaccess lists it before `media`, so
  every template, stylesheet, image and font comes from media, and media is the fallback for every page.
- **The SSR service** (`ssr/`): TypeScript (strict), React 19, built with Vite into one file per entry
  (`dist/server.js`, `dist/lib.js`) plus the browser bundle (`dist/client/assets/`). Data comes only from the
  Exponential GraphQL API through `@exponentialcms/client` and `@exponentialcms/layouts`.
- **The command** `exp:react:parity` (`bin/php/reactparity.php`, `classes/expreactparitydom.php`).

## A request

1. `parseRequestPath()` splits the address into the URL alias inside the siteaccess and its view parameters.
2. `loadPage()` reads the node, the menus and the site info in one query, and the page's layout (zones, blocks and
   their items; the shared layout's header and footer through zone linking) in another. A page whose class has no
   component is declined as soon as the node is known.
3. `Document` renders the whole HTML document: media's head (the stylesheets media links, read from media's own
   page head), the layout's zones and blocks with media's markup, the cookie control and the data for hydration.
4. In the browser, `client.tsx` hydrates the document; interactive parts (main menu, color mode, search, user menu,
   the sushi bar, the cookie control) work through React. Without JavaScript the page is complete.

## Mapping media's templates

One component per media template, with media's class names and markup:

| media | react_media |
|---|---|
| `pagelayout.tpl`, `pagelayout/header*.tpl`, `footer.tpl`, `cookie_control.tpl` | `src/Document.tsx`, `src/pagelayout/*` |
| `explayouts/layout.tpl`, `zone.tpl`, `block/*.tpl` | `src/explayouts/Layout.tsx` |
| `content/views/<view>/<class>.tpl` (item views) | `src/content/views.tsx` |
| `node/view/full/full_<class>.tpl` | `src/content/full.tsx` (`FULL_VIEWS`) |
| `user/forgotpassword.tpl` (the empty form) | `src/module/ForgotPassword.tsx` (`moduleRoute()` in `src/lib.ts`) |
| `node/view/sitemap.tpl`, `node/view/tagcloud.tpl` | `src/module/Sitemap.tsx`, `src/module/TagCloud.tsx` (`nodeViewRoute()` in `src/lib.ts`) |

## Pages of modules

A module's page has no content node, so `loadPage()` declines it. `moduleRoute()` lists the few that react_media
draws itself, by their exact address (no view parameters, no query string); `loadModulePage()` reads only what is
around them (menus, footer links, site info) and `Document` draws them with media's pagelayout, without a layout.
Their forms post to the kernel with media's action, field names and buttons, so they work without JavaScript and
every answer is the PHP page. A visitor with a session cookie gets them from PHP, whose forms then carry the
session's form token.

Each module page and node view is switched on by name in `site.config.json`, `enabledModules` (kept by
`exp:react:config`), one by one as it passes parity: `content/view/sitemap`, `content/view/tagcloud` (needs the
kernel's `tagCloud`), `user/forgotpassword`, the basket under its view name (`shop/basket` or `shop/cart`, shop.ini
`BasketViewName`), `shop/wishlist`. A page left out goes to PHP at once, even when the page cache still has a copy of
it.

The kernel keeps a basket per session. A visitor without a session cookie gets media's empty basket (cached like any
page). An anonymous visitor with a session gets the session's basket: the service reads it with the visitor's cookie
from `<prefix>/graphql/query` (the commerce basket of the web session; the call carries the service's own-request
signature), renders it for that request only (no page cache, no API cache, `private, no-store`), and its forms post to
the kernel as media's do. The wish list is a signed-in user's page: the service reads it and the session's form token
(`accountForms { profile { formToken } }`) the same way and writes the token into every POST form as `ezxform_token`,
where the kernel's ezformtoken writes it into the PHP page. Everything else stays with PHP: a signed-in visitor's
basket (its forms need the form token), a basket with a shipping line (the handler's link is not in the API), a wish
list without a signed-in session, and any answer of the end point that is not what the page needs.

Only forms that need nothing from a session or from data the API does not give are drawn here. These stay with PHP:

| Page | Why |
|---|---|
| `user/login` | every display issues a new passkey challenge (`passkey_options`); the redirect address, the "Sign Up" button (a policy check) and the social sign-in come from the session and the kernel |
| `user/register` | the fields are the attributes of the session's draft account (`ContentObjectAttribute_*_<id>`) |
| `content/search` | the search is view parameters; the type filter needs class ids, class groups and their order, and the sort orders, none of which the API gives; the API's results are best match first, media's newest first |
| contact forms (`ng_contact_form`) | the inputs are named after content attribute ids (`ContentObjectAttribute_ezstring_data_text_<id>`), which the API does not give (the `forms` feature set names fields by identifier) |

To port a page type: add its fields to the query in `src/data.ts`, its component to `FULL_VIEWS`, run
`npm run build`, compare with `exp:react:parity`, then deploy.

## Develop

```bash
cd ssr
npm run deps
npm run typecheck && npm test && npm run build
EXP_SSR_LISTEN=127.0.0.1:7399 EXP_SSR_SITE_URL=https://www.example.com EXP_SSR_PATH_PREFIX=/react node dist/server.js
curl -s http://127.0.0.1:7399/react/ | head
```

The extension's CI lints the PHP on every version composer.json admits, checks the version and license metadata,
and type-checks, tests and builds the service on Node.js 22 and 24.
