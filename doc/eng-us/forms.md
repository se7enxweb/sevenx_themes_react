# Forms and validation

> Level: Intermediate · [All guides](index.md)

In a React app, a form is usually controlled state, a validation library and a `fetch` on submit. In react_media,
forms are plain HTML that post to the Exponential kernel, exactly as media's forms do. This page explains why,
which forms React draws, and how to add one in a fork.

## The rule: the kernel handles every post

The SSR service answers only `GET` and `HEAD`. A `POST` goes to PHP (`X-Exp-SSR-Reason: method`), where the kernel
checks the form, runs its workflows and answers with media's PHP page. React never sees the submitted data.

That gives you, for free: the kernel's validation and error messages, its form tokens, its permission checks, and
forms that work without JavaScript.

## Forms React draws today

| Form | Where | Posts to |
|---|---|---|
| Forgotten password (empty form) | `ssr/src/module/ForgotPassword.tsx`, switched on by `enabledModules` `user/forgotpassword` | `<prefix>/user/forgotpassword` |
| Sign-in (`loginform`) | `ssr/src/module/Login.tsx`, `enabledModules` `user/login` | `<prefix>/user/login` |
| Registration (`Register`, the session's draft account) | `ssr/src/module/Register.tsx`, `enabledModules` `user/register` | `<prefix>/user/register` |
| Profile (`Edit`) | `ssr/src/module/Profile.tsx`, `enabledModules` `user/edit` | `<prefix>/user/edit/<id>` |
| Site search box in the header | `SearchBox` in `ssr/src/pagelayout/Header.tsx` | `<prefix>/content/search` |

The forgotten password form, as React writes it:

```tsx
<form method="post" name="forgotpassword" action={aliasHref(page.prefix, 'user/forgotpassword')} className="embed-form">
  <label htmlFor="forgotpassword-email" className="form-label required">Email address</label>
  <input id="forgotpassword-email" className="form-control" type="email" name="UserEmail" autoComplete="email" required />
  <input className="btn btn-primary" type="submit" name="GenerateButton" value="Send me a link" />
</form>
```

The field names (`UserEmail`, `GenerateButton`) and the action are media's. Validation in the browser is the
native kind (`type="email"`, `required`); the kernel validates again. Every answer after the submit (link sent,
unknown address) is the PHP page.

## Forms that stay with PHP

| Page | Why |
|---|---|
| `content/search` results | view parameters, class ids, class groups and sort orders the API does not give |
| contact forms (`ng_contact_form`) | inputs are named after content attribute ids, which the API does not give |

A visitor who already has a session (cookie `eZSESSID...` or `is_logged_in`) gets the switched-on module pages from
PHP (`X-Exp-SSR-Reason: session form`), because only PHP can write the session's form token. Sign-in, registration
and profile are drawn per session instead: they read the token, the passkey challenge and the draft account from the
kernel's session end point with the visitor's cookie (see [Auth and sessions](auth-and-sessions.md)). Error answers
(empty fields, a wrong password, mismatching passwords, an invalid e-mail address) are PHP pages, the same as media's.

## Adding a form in your fork

1. Pick a form that needs nothing from the session: no form token, no draft object, no ids only PHP knows.
2. Copy media's template markup into a component: same `action`, `method`, field names and button names.
3. Add it to `MODULE_PAGES` in `ssr/src/lib.ts` and render it in `ModuleBody` in `ssr/src/Document.tsx`.
4. Switch it on in `site.config.json` `enabledModules`, compare with `exp:react:parity`, and keep the session rule.

Client-side validation libraries (React Hook Form, Zod) can enhance such a form after hydration, but must not
replace the native submit: without JavaScript the form still has to post.

## Pitfalls

- **Never put a form token in a cached page.** Pages are shared between visitors.
- **Do not submit with `fetch` to the kernel's module views**; they answer HTML pages, not JSON. For data writes
  from JavaScript, use the GraphQL mutations through `@exponentialcms/write`, as the inline editor does.
- Media's field names are part of the contract with the kernel; a renamed field is silently ignored.

## See also

- [Auth and sessions](auth-and-sessions.md)
- [Security](security.md)
- [Assumptions and limitations](assumptions-and-limitations.md)
- [Editing in place for developers](editing-in-place-for-developers.md)
