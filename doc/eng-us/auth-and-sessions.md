# Auth and sessions

> Level: Intermediate · [All guides](index.md)

React tutorials usually add a JWT, an auth context and protected routes. react_media has none of these: sign-in,
sessions and permissions stay with the Exponential kernel, and the SSR service renders only public content. This
page explains the model and its consequences.

## The service is anonymous

The SSR service reads the GraphQL API without any visitor's identity. Optionally it sends a public read key
(`EXP_SSR_API_KEY`), which changes only the rate limit it is counted against, not what it may read. Every rendered
page therefore shows what an anonymous visitor may see, and can be cached and shared.

Make the key with one command (a dry run without `--apply`):

```bash
./console exp:graphql:public-key --siteaccess=react --apply
```

It creates a read-only role, group and user and shows the key once. Put it in the service's environment, never in a
repository or the browser bundle.

## Signed-in visitors

The kernel signs people in (the sign-in page is PHP's unless `user/login` is switched on, and every post goes to the
kernel). After that, the browser sends the session cookie with every request:

- **Content pages** are still served by React, from the same cache, but marked `Cache-Control: private, no-store`
  so no shared cache keeps the copy.
- **The forgotten password form and the search page** go to PHP for a visitor with a session
  (`X-Exp-SSR-Reason: session form`): the form carries the session's form token, and the hits follow the visitor's
  read rights.
- **Pages drawn for one session** (`SESSION_KINDS` in `ssr/src/lib.ts`): the basket, a signed-in user's wish list,
  and, when switched on, `user/login`, `user/edit` and `user/register`. `renderSession()` in `ssr/src/server.ts` reads
  them from `<prefix>/graphql/query` **with the visitor's own cookie** (the call carries the service's own-request
  signature), writes the session's form token into every POST form, passes the kernel's `Set-Cookie` on, and answers
  `private, no-store`, never cached. A visitor the page does not fit (a signed-in visitor on the sign-in page, a
  visitor who is not signed in on the profile or wish list) gets PHP (`signed in`, `not signed in`, `no session yet`).
- `hasSession()` in `ssr/src/lib.ts` decides: a cookie named `eZSESSID...` or `is_logged_in`.

## Editors

`ssr/src/client.tsx` loads the editor chunk only when the kernel's `is_logged_in=true` cookie is present. The editor
then works with the visitor's own session:

1. It fetches the same page from PHP (`X-Exp-SSR: off`) and reads `<meta name="csrf-token">`.
2. It calls `<prefix>/graphql/query` with `credentials: 'include'` and the `X-CSRF-Token` header.
3. It asks `{ currentUser { anonymous } }` and stops if the session is anonymous.

Nothing on the page holds a key; the kernel checks every write against the editor's policies. See
[Editing in place for developers](editing-in-place-for-developers.md).

## Personal content

Cached pages hold none: no "Hello, name", no basket count. Personal content appears only on the pages drawn for one
session (above): the session's basket, the wish list, and the profile with the header's signed-in user menu
(`page.account`). The header's user menu links to `user/login`, `user/register` and the basket page; the basket is
React, the two user pages are React only when switched on.

## In your fork

- To show personal data, load it in the browser after hydration with the visitor's session (see
  [Hooks and API data](hooks-and-api-data.md)), never in `loadPage()`.
- Do not add an auth layer in Node: the kernel's policies already apply to every API call, and a second system will
  disagree with it sooner or later.
- If a page must differ for signed-in visitors, send it to PHP (decline it), or render it uncached.

## Pitfalls

- A cookie check in Node is a routing hint, not a permission check.
- Passkeys and two-factor sign-in belong to the kernel's session. React's sign-in page asks the session end point for the passkey challenge with the visitor's cookie and posts to the kernel; the second step (two-factor) stays on PHP.

## See also

- [Forms and validation](forms.md)
- [Security](security.md)
- [Request shield and signing](request-shield-and-signing.md)
- [Editing in place for developers](editing-in-place-for-developers.md)
