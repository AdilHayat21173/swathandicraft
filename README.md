# Swati Handicraft (swatihandicraft.com)

Run locally:
    npm install
    npm run dev

Build for hosting:
    npm run build   (upload the `dist` folder)

Configure the host to serve `index.html` for storefront URLs such as `/shop` and `/product/51` so links can be opened directly.

Keep photos and videos in `src/data` and import them where they are used. Put featured WebM clips and poster images in `src/data/Hero` and import them in `src/data/featuredProducts.js`. Vite includes the media the site uses in the generated `dist` folder.

Edit content:
- Store phone, WhatsApp, email: src/data/site.js
- Categories and their pictures: src/data/categories.js
- Products and picture links: src/data/products.js
- Featured home products: src/data/featuredProducts.js

Product detail pages use `image` as the default photo. For a gallery, set `images` to the ordered list of imported photos. Add color swatches using `colors` entries with `name` and `swatch`. Add confirmed sizes using `sizes` entries with `label` and an optional `stock` count, at the product level or on a color entry. Use `price: null` for prices that need confirmation.
