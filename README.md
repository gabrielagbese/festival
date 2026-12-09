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

On Vercel, connect a **private** Blob store to the project. The integration supplies `BLOB_READ_WRITE_TOKEN`. Set the server-only `CMS_PASSWORD` to a generated password of at least 24 characters (for example, use `openssl rand -hex 24`). Set `CMS_BLOB_READ_WRITE_TOKEN` only when pointing the studio at a separate private store. Use a separate store for Preview if Preview editors will publish test content.

For a loopback-only test login, run `CMS_DEV_PASSWORD=admin npm run dev -- --hostname 127.0.0.1`. For regular local development, set `CMS_PASSWORD` in `.env.local`, run `npm install` and `npm run dev`, then visit `http://localhost:3000/cms`. The development server stores editorial changes in the Git-ignored `data/cms/` directory. To test a private store locally, set its token and run `npm run build` followed by `npm start`.
