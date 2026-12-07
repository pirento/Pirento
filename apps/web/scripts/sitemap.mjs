// Writes public/sitemap.xml from the catalog, so every product and service page is listed; and, when the Play Store
// app's details are set, public/.well-known/assetlinks.json, which lets that app open the site full screen (a TWA).
import {mkdirSync, writeFileSync} from 'node:fs';
import {PRODUCTS, SERVICES} from '@pirento/shared';

const SITE = 'https://pirento.com';
const paths = [
  '/',
  '/products',
  '/legal/services',
  '/verify',
  '/start-business',
  '/status',
  ...PRODUCTS.map((p) => `/${p.slug}`),
  ...SERVICES.map((s) => `/services/${s.slug}`),
];
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}
</urlset>
`;
writeFileSync(new URL('../public/sitemap.xml', import.meta.url), xml);
console.log(`sitemap.xml: ${paths.length} URLs`);

// The Android app is a Trusted Web Activity: Android checks this file against the app's signing key. Both come from
// the Play Console once the app exists, so nothing is written until they are set.
const {TWA_PACKAGE, TWA_CERT_SHA256} = process.env;
if (TWA_PACKAGE && TWA_CERT_SHA256) {
  const dir = new URL('../public/.well-known/', import.meta.url);
  mkdirSync(dir, {recursive: true});
  const links = [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: TWA_PACKAGE,
        sha256_cert_fingerprints: TWA_CERT_SHA256.split(','),
      },
    },
  ];
  writeFileSync(new URL('assetlinks.json', dir), JSON.stringify(links, null, 2) + '\n');
  console.log(`assetlinks.json: ${TWA_PACKAGE}`);
}
