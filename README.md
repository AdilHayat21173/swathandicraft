# Swati Handicraft (swatihandicraft.com)

Run locally:
    npm install
    npm run dev

Build for hosting:
    npm run build   (upload the `dist` folder)

Keep photos and videos in `src/data` and import them where they are used. Put featured WebM clips and poster images in `src/data/Hero` and import them in `src/data/featuredProducts.js`. Vite includes the media the site uses in the generated `dist` folder.

Edit content:
- Store phone, WhatsApp, email: src/data/site.js
- Categories and their pictures: src/data/categories.js
- Products and picture links: src/data/products.js
- Featured home products: src/data/featuredProducts.js
