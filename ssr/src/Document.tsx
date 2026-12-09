/** pagelayout.tpl of media as a React document: rendered on the server, hydrated whole in the browser. */

import type { ReactElement } from 'react';
import { Layout } from './explayouts/Layout.js';
import { aliasHref, jsonForScript, pageWithoutNode } from './lib.js';
import { ErrorPage } from './module/ErrorPage.js';
import { ForgotPassword } from './module/ForgotPassword.js';
import { Search } from './module/Search.js';
import { Sitemap } from './module/Sitemap.js';
import { TagCloud } from './module/TagCloud.js';
import { Wishlist } from './module/Wishlist.js';
import { Basket } from './module/Basket.js';
import { ConfirmOrder, OrderView, UserRegister } from './module/Checkout.js';
import { Login } from './module/Login.js';
import { Profile } from './module/Profile.js';
import { Register } from './module/Register.js';
import { EditForm } from './module/EditForm.js';
import { CookieControl } from './pagelayout/CookieControl.js';
import { Footer } from './pagelayout/Footer.js';
import { Header } from './pagelayout/Header.js';
import type { DocumentData, PageData } from './types.js';

const ICONS = '/extension/sevenx_themes_media/design/media/images/favicon';
const LICENSE = 'https://www.gnu.org/licenses/old-licenses/gpl-2.0.html';

function breadcrumbJson(doc: DocumentData, page: PageData): string {
  // a module's page: no breadcrumb, and the web page without its address (media's pagelayout)
  // (the sitemap and the tag cloud are views of a node: its breadcrumb, as on the node's own page)
  if (page.module && page.module.kind !== 'sitemap' && page.module.kind !== 'tagcloud') {
    return jsonForScript({ '@context': 'https://schema.org', '@graph': [{ '@type': 'BreadcrumbList', itemListElement: [] }, { '@type': 'WebPage', license: LICENSE }] });
  }
  return jsonForScript({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', name: page.siteName, item: doc.canonical, position: 1 }] },
      { '@type': 'WebPage', url: doc.siteUrl, license: LICENSE },
    ],
  });
}

export function Document({ doc, page }: { doc: DocumentData; page: PageData }): ReactElement {
  // xrowmetadata's share_metadata(): a module's page has no node, so the site's name and no address or locale; a
  // node's view (sitemap, tag cloud) names the node and the node's own address
  const nodeless = pageWithoutNode(page.module);
  const share = nodeless
    ? { title: page.siteName, url: '', locale: '' }
    : { title: page.node.name, url: `${doc.siteUrl}${page.nodeHref ?? page.href}`.replace(/\/+$/, ''), locale: page.language.replace('-', '_') };
  const home = aliasHref(page.prefix, '');
  return (
    <html lang={page.language}>
      <head>
        {/* ezformtoken's head marks of a signed-in user's page (csrf-param, csrf-token) */}
        {page.account?.formToken && <meta name="csrf-param" content={page.account.formTokenField} />}
        {page.account?.formToken && <meta name="csrf-token" id={`${page.account.formTokenField}_js`} title={page.account.formToken} content={page.account.formToken} />}
        <meta charSet="utf-8" />
        <title>{doc.title}</title>
        <meta name="generator" content="Exponential powered by 7x" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=2" />
        <meta name="theme-color" content="#ffffff" />
        <meta name="description" content={doc.description} />
        {/* media's page head: the site description for every page, the page's own address as requested */}
        <meta property="og:site_name" content={page.siteName} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={share.title} />
        <meta property="og:description" content={doc.siteDescription} />
        <meta property="og:url" content={share.url} />
        <meta property="og:locale" content={share.locale} />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={share.title} />
        <meta name="twitter:description" content={doc.siteDescription} />
        <link rel="license" href={LICENSE} />
        <link rel="schema.dcterms" href="http://purl.org/dc/terms/" />
        <meta name="dcterms.license" content={LICENSE} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbJson(doc, page) }} />
        <link rel="canonical" href={doc.canonical} />
        <link rel="home" href={home} title={`${page.siteName} front page`} />
        <link rel="index" href={home} />
        <link rel="search" href={aliasHref(page.prefix, 'content/search')} title={`Search ${page.siteName}`} />
        <link rel="icon" href={`${ICONS}/favicon-32x32.png`} sizes="32x32" />
        <link rel="icon" href={`${ICONS}/favicon-128x128.png`} sizes="128x128" />
        <link rel="icon" href={`${ICONS}/favicon-192x192.png`} sizes="192x192" />
        <link rel="shortcut icon" href={`${ICONS}/favicon-192x192.png`} sizes="192x192" />
        <link rel="apple-touch-icon" href={`${ICONS}/favicon-180x180.png`} sizes="180x180" />
        {doc.headScripts.map((src) => (
          <script key={src} src={src}></script>
        ))}
        {doc.stylesheets.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
      </head>
      <body>
        <div className="skips">
          <a id="skip-to-main-content" href="#main" data-target-class="main-content-block" title="Skip to main content" tabIndex={0}>
            Skip to main content
          </a>
        </div>
        {page.module ? (
          <ModuleBody page={page} />
        ) : (
          <div id="page" role="main" data-path={JSON.stringify(page.node.pathArray.map(String))}>
            <Layout page={page} />
          </div>
        )}
        <CookieControl policyHref={page.cookiePolicyHref} />
        {/* the edit form's inside is not repeated in the data: client.tsx takes it from the document */}
        <script type="application/json" id="exp-react-data" dangerouslySetInnerHTML={{ __html: jsonForScript({ doc, page: page.editForm ? { ...page, editForm: { ...page.editForm, wrapperHtml: '' } } : page }) }} />
        {doc.clientScript && <script type="module" src={doc.clientScript}></script>}
      </body>
    </html>
  );
}

/** media's pagelayout around a module's page (no layout): the header, the page, the footer inside #page. */
function ModuleBody({ page }: { page: PageData }): ReactElement {
  const kernelHtml = page.module?.shopStep && page.module.shopStep.order === null ? (page.module.shopStep.html ?? '') : null;
  return (
    <>
      <Header page={page} />
      <div id="page" role="main">
        {kernelHtml !== null ? (
          // a checkout page the kernel drew itself (a workflow's page, check out again, a cancelled checkout; '' for
          // an empty one): its content as the PHP view puts it into the page
          <div id="main" className="main-content-block" dangerouslySetInnerHTML={{ __html: kernelHtml }} />
        ) : (
        <div id="main" className="main-content-block">
          {page.module?.kind === 'userregister' && page.module.shopAccount && <UserRegister page={page} form={page.module.shopAccount} />}
          {page.module?.kind === 'confirmorder' && page.module.shopStep?.order && <ConfirmOrder page={page} order={page.module.shopStep.order} />}
          {page.module?.kind === 'orderview' && page.module.shopStep?.order && <OrderView order={page.module.shopStep.order} />}
          {page.module?.kind === 'forgotpassword' && <ForgotPassword page={page} />}
          {page.module?.kind === 'error' && page.module.error && <ErrorPage page={page} error={page.module.error} />}
          {page.module?.kind === 'basket' && <Basket page={page} />}
          {page.module?.kind === 'wishlist' && <Wishlist page={page} />}
          {page.module?.sitemap && <Sitemap page={page} map={page.module.sitemap} />}
          {page.module?.tagCloud && <TagCloud cloud={page.module.tagCloud} />}
          {page.module?.kind === 'login' && page.login && <Login page={page} form={page.login} />}
          {page.module?.kind === 'profile' && page.profile && <Profile page={page} profile={page.profile} />}
          {page.module?.kind === 'register' && page.register && <Register page={page} form={page.register} />}
          {page.module?.kind === 'search' && <Search page={page} />}
          {page.module?.kind === 'edit' && page.editForm && <EditForm form={page.editForm} />}
        </div>
        )}
        <Footer page={page} />
      </div>
    </>
  );
}
