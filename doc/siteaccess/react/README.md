# A test siteaccess with the design react_media

Add a siteaccess next to the media site, on the same content, that uses `react_media`:

1. Copy the media site's siteaccess: `settings/siteaccess/site/` to `settings/siteaccess/react/`.
2. In `settings/siteaccess/react/site.ini.append.php`, replace `[DesignSettings]` with the one in
   [site.ini.append.php](site.ini.append.php) here.
3. In `settings/override/site.ini.append.php`:

   ```ini
   [ExtensionSettings]
   ActiveExtensions[]=sevenx_themes_react

   [SiteAccessSettings]
   AvailableSiteAccessList[]=react
   ```

   With `MatchOrder=uri;host` the siteaccess answers at `https://<host>/react/`.
4. Clear the INI and template caches, in this order: `--clear-tag=ini`, then the template,
   template-override and design_base caches, then the content cache.

Until the SSR service runs, `react_media` has no templates of its own, so the design chain renders the
siteaccess with `media`: the page looks exactly like the media site. That is also what happens when the
Node.js service is down.
