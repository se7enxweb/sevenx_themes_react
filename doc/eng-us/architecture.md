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
| `full_ng_contact_form.tpl`, `content/views/payload/ng_contact_form.tpl`, `content/datatype/collect/*.tpl` | `src/content/ContactForm.tsx`: posts to the kernel's `content/action` with media's field names (ids from the API's `Content.formFields`), by `fetch()` like media's embed form script, a normal post when the request shield asks for its browser check, and without JavaScript |
| `user/forgotpassword.tpl` (the empty form) | `src/module/ForgotPassword.tsx` (`moduleRoute()` in `src/lib.ts`) |
| `node/view/sitemap.tpl`, `node/view/tagcloud.tpl` | `src/module/Sitemap.tsx`, `src/module/TagCloud.tsx` (`nodeViewRoute()` in `src/lib.ts`) |
| `user/login.tpl` (the empty form, with `user/parts/passkey_login.tpl`) | `src/module/Login.tsx` (drawn for one session) |
| `user/edit.tpl` (the profile) | `src/module/Profile.tsx` (drawn for one session) |
| `user/register.tpl` (with media's `ezstring`, `ezuser` edit templates and `mailpreferences/parts/signup.tpl`) | `src/module/Register.tsx` (drawn for one session) |
| `shop/basket.tpl`, `shop/wishlist.tpl` | `src/module/Basket.tsx`, `src/module/Wishlist.tsx` (drawn for one session) |
| `shop/userregister.tpl` (with `shop/country/edit.tpl`), `shop/confirmorder.tpl`, `shop/orderview.tpl` (with `shop/accounthandlers/html/ez.tpl`) | `src/module/Checkout.tsx` (drawn for one session) |
| `content/search.tpl` (the kernel's `content/front_search_page.tpl`), `content/views/search.tpl`, `search/ng_video.tpl`, `navigator/google.tpl` | `src/module/Search.tsx`, `src/module/Navigator.tsx`, data: `src/module/search.ts` |
| `pagelayout/header/user_menu.tpl` (signed in) | `src/pagelayout/Header.tsx` (`page.account`) |

## Pages of modules

A module's page has no content node, so `loadPage()` declines it. `moduleRoute()` lists the few that react_media
draws itself, by their exact address (no view parameters, no query string); `loadModulePage()` reads only what is
around them (menus, footer links, site info) and `Document` draws them with media's pagelayout, without a layout.
Their forms post to the kernel with media's action, field names and buttons, so they work without JavaScript and
every answer is the PHP page. A visitor with a session cookie gets them from PHP, whose forms then carry the
session's form token. Two of them are drawn for one session instead (below).

Each module page and node view is switched on by name in `site.config.json`, `enabledModules` (kept by
`exp:react:config`), one by one as it passes parity: `content/view/sitemap`, `content/view/tagcloud` (needs the
kernel's `tagCloud`), `user/forgotpassword`, `shop/cart` and `shop/basket` (the basket under both names: the kernel
serves `shop/basket` and the configured `BasketViewName` with the same view), `shop/wishlist`, `shop/userregister`,
`shop/confirmorder`, `shop/checkout` and `shop/orderview` (every `shop/orderview/<id>`). A page left out goes to PHP at
once, even when the page cache still has a copy of it.

The kernel keeps a basket per session. A visitor without a session cookie gets media's empty basket (cached like any
page). An anonymous visitor with a session gets the session's basket: the service reads it with the visitor's cookie
from `<prefix>/graphql/query` (the commerce basket of the web session; the call carries the service's own-request
signature), renders it for that request only (no page cache, no API cache, `private, no-store`), and its forms post to
the kernel as media's do. A signed-in visitor's basket and the wish list (a signed-in user's page) are read the same way together with the
user's header and form token (`accountForms { profile }`), which is written into every POST form, where the kernel's
ezformtoken writes it into the PHP page. Because ezformtoken refuses a signed-in session's POST without that token, the service first
reads it with the visitor's cookie from `<prefix>/graphql/token` (kernel 6.0.15; GET, private, no CORS) and sends it
in `X-CSRF-Token`; without that view the page goes to PHP. Everything else stays with PHP: a basket with a shipping line (the
handler's link is not in the API), a wish list without a signed-in session, and any answer of the end point that is
not what the page needs.

### The checkout

`shop/userregister`, `shop/confirmorder`, `shop/checkout` and `shop/orderview/<id>` are drawn for one session too, from
`accountForms { shop }` of the session end point (kernel 6.0.15 with `expShopWebSteps`). Opening one of these pages
does things in the kernel (the confirm order step updates the basket's prices and runs the shop's confirm order
operation, the checkout runs the checkout operation), so the kernel runs **the same code as the PHP view**
(`expShopWebSteps`, which the views call too) and answers what the view would draw:

- an order (`confirmorder`, `orderview`): `src/module/Checkout.tsx` draws media's `shop/confirmorder.tpl` and
  `shop/orderview.tpl`, with every amount and date formatted by the kernel as the templates do;
- a redirect: the service answers the same 302 to the address the kernel completed (`ezpKernelWeb::moduleRedirectAddress()`:
  the siteaccess, the URL alias), e.g. `confirmorder` without an order goes back to the basket, `checkout` to the receipt;
- a page the kernel drew itself (a workflow's page, "check out again", a cancelled checkout, an empty checkout): its
  HTML goes into `#main` as the PHP view puts it.

The forms (Continue, Confirm, Cancel) post to the kernel's views. An order view the session may not see, and an order
of another account handler than `ez`, go to PHP (the step runs once more there, as a reload of the page would).
A HEAD request to one of these pages goes to PHP (`CHECKOUT_KINDS`), so a link checker's probe runs the view once,
as PHP does for any HEAD, and never through the service as well. The site's service worker never stores or replays
`/shop/*` or `/<siteaccess>/shop/*`, and every answer is `Cache-Control: private, no-store`.
Tests never charge a payment: the unit tests stop at the order to confirm; the order view's gate uses one test order
of a throwaway member with the QA test product, confirmed through the manual payment path and removed afterwards.

### Pages drawn for one session

`user/login`, `user/edit` and `user/register` depend on the visitor's session, so they are drawn on every request and never kept
(`SESSION_KINDS` in `src/lib.ts`, `renderSession()` in `src/server.ts`). `loadSessionForms()` posts the kernel's
`accountForms` query to the session end point (`<prefix>/graphql/query`) **with the visitor's own cookie**, so the
kernel session stays the only truth:

- `user/login` (a visitor who is not signed in): the passkey challenge is issued into the visitor's session, and the
  kernel's `Set-Cookie` is passed on to the browser, which then signs in with the passkey against that session.
  "Remember me" and "Sign Up" follow the kernel's answer. A signed-in visitor gets the PHP page.
- `user/edit` (a signed-in visitor): the account facts, the links the profile offers, the header's signed-in user
  menu (`page.account`), and the session's form token in every POST form and in the head, as ezformtoken writes
  them. A visitor who is not signed in gets the PHP page, which sends to the sign-in page.
- `user/register` (a visitor with the kernel's session cookie who is not signed in): the attributes of the draft
  account the session keeps (`RegisterUserID`, made by the kernel as its view does), the optional e-mail and the
  buttons; the form posts to `user/register`, whose view finds its own draft. A first visit without the session
  cookie gets PHP's cookie check (the redirect to `user/register/2`).
- The answers are `Cache-Control: private, no-store`; a refusal of the session end point leaves the page to PHP.
- Every form posts to the kernel. A second sign-in step (two-factor) and every answer after a post stay on PHP pages.
- Social sign-in buttons are not drawn: with `[SocialLogin]` providers enabled, compare the page before using it.
- Switched on by name like the others (`user/login`, `user/edit`, `user/register` in `enabledModules`). It needs Exponential with
  `accountForms` (GraphQL "Account forms") and, for the sign-in page, the policy
  `graphql/query` for the Anonymous role in the siteaccess.

### Pages that stay with PHP

Only forms that need nothing from a session or data the API does not give are drawn otherwise. These stay with PHP:

| Page | Why |
|---|---|

## The search page

`content/search` and its view parameters (`/content/search/(text)/easter/(offset)/10`) are drawn here when
`enabledModules` names `content/search`; a query string there is ignored, as media ignores it. The page comes from the
search set's `search.page` (GraphQL `searchPage`, Exponential 6 kernel main from 2b5b93b717; the siteaccess lists
`search` in `rest.ini [ApiOperationSettings] EnabledSetList[]`): the same engine, sort order, page size, subtree,
filter bar, active filters and pager numbers as media, from the same kernel code. The fields media's search view shows
of each hit (intro, image, date) come from the content API; which of those fields a class has is not public, so the
service learns it the first time the class appears among the hits (one small query per field, kept for the life of the
process). The forms post to the kernel as media's do.

Search pages have a cache of their own: in memory only, 200 searches, fresh for `EXP_SSR_CACHE_TTL`, emptied by every
purge, never written to disk or warmed. A visitor with a session gets PHP (the hits follow the visitor's read rights).
The page goes to PHP as well when a hit's class is not in the content API, a class's fields cannot be learned, or a hit
is a Vimeo or Dailymotion video.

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
