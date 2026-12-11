This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Festival content studio

Open `/cms` to edit the home page, sponsors, gallery and edition pages. Use **New page** to create a promotion at `/<year>`, a festival at `/festival/<slug>`, or a workshop at `/workshop/<slug>`. Published pages appear in the site navigation. The existing 2026 promotion continues to take ticket orders through Tix Africa.

**Save draft** keeps edits in the studio. **Publish** updates the public site, and **Unpublish** takes a custom page offline while keeping its draft. To replace a picture or sponsor logo, open its image field, upload the replacement, then publish. Uploads accept images up to 4 MB and convert them to WebP. Festival archive images are bundled in `public/images/cavic/`. The studio serves new uploads through the site's `/media/cms/` URLs backed by Vercel Blob in production. To reuse a bundled image in the studio, enter its site path.

On Vercel, connect a **private** Blob store to the project. The integration supplies `BLOB_READ_WRITE_TOKEN`. Set the server-only `CMS_PASSWORD` to a generated password of at least 24 characters (for example, use `openssl rand -hex 24`). Set `CMS_BLOB_READ_WRITE_TOKEN` only when pointing the studio at a separate private store. The studio uses the project’s Turso database for sessions, drafts and published records. Set `CMS_DATABASE_URL` and `CMS_DATABASE_AUTH_TOKEN` for a dedicated database. Give Preview a separate database and private Blob store before using it for test publishing. The first load imports the existing CMS documents from Blob. Published content is also backed up to a separate private Blob object.

For a loopback-only test login, run `CMS_DEV_PASSWORD=admin npm run dev -- --hostname 127.0.0.1`. For regular local development, set `CMS_PASSWORD` in `.env.local`, run `npm install` and `npm run dev`, then visit `http://localhost:3000/cms`. The development server stores editorial changes in the Git-ignored `data/cms/` directory. To test a private store locally, set its token and run `npm run build` followed by `npm start`.

### Google sign-in for the studio

1. In [Google Auth Platform](https://console.cloud.google.com/auth/clients), create a **Web application** OAuth client. Add `https://www.cavicfestival.africa/api/cms/google/callback` under **Authorized redirect URIs**. If the app is in Testing, add your approved editors as Google test users.
2. In Vercel, set `CMS_GOOGLE_CLIENT_ID` and `CMS_GOOGLE_CLIENT_SECRET` from the OAuth client. Set `CMS_GOOGLE_EMAILS` to a comma-separated list of approved Gmail or Google Workspace email addresses, and `CMS_GOOGLE_ORIGIN` to `https://www.cavicfestival.africa`.
3. Deploy the site and open `/cms`. Once Google is configured, the studio uses Google sign-in. Removing an address from the allowlist and redeploying revokes that editor’s studio session. Set `CMS_AUTH_MODE=google` to keep password sign-in disabled if Google credentials are missing during a rotation.

To test Google locally, register `http://localhost:3000/api/cms/google/callback` with a development OAuth client and set `CMS_GOOGLE_ORIGIN=http://localhost:3000` alongside that client's credentials and allowlist. The loopback-only test password is still available when you set `CMS_DEV_PASSWORD`.


Each page has its own revision. If another editor saves the same page, review their latest saved content before loading it or keeping your edits. **Save draft** enables a signed-in preview. **Published versions** restores a previous publication to a draft for review. A custom page can change its URL or be deleted after it is unpublished. The media library lets editors reuse uploaded images and remove images that are absent from drafts, publications, and saved versions.

Run `npm run test:cms`, `npm run lint`, and `npm run build` to check the studio before deploying.

The studio’s **Analytics** tab shows Vercel traffic, deployments, domains, Speed Insights status, and the number of uploads in the CMS. Set the four `CMS_VERCEL_*` variables in `.env.example` for live API reads. With an authenticated, linked Vercel CLI, run `npx tsx scripts/sync-vercel-analytics.ts` to import a local snapshot. For a production snapshot, run the same command with `--production` and supply the private CMS Blob token in the environment. The tab displays the snapshot’s collection time.
