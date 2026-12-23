# buppan

A mobile-first concert merch planner for fans and friends.

Built with Vue 3, TypeScript and Vite.

## Development

Use the Node.js version in [.node-version](.node-version).

```sh
npm ci
npm run dev
```

Run `npm test` to check the catalog, purchase limits and totals.
Run `npm run build` to type-check the project and generate static files in `dist/`.
Run `npm run preview` to serve the build locally.

## Product images

Each card loads its own thumbnail. The `image` field on a product or variant points to
the larger file used in the selection sheet and zoom view. Sizes of the same shirt
share a colour image.

The Hong Kong images for products 01–15 were extracted from the official posters
offline. Small images were upscaled 2× with [waifu2x](https://github.com/nagadomi/waifu2x)
before WebP encoding. Fine print in those previews may differ from the originals.

## License

The source code is licensed under [MIT](LICENSE).

The [MyGO!!!!! 9th LIVE Hong Kong key visual](https://asiaworld-expo.kktix.cc/events/mygo-9th-live-2027),
[Hong Kong merchandise posters](https://x.com/EUPD_official/status/2131237539654549608),
[Kobe key visual](https://x.com/bang_dream_mygo/status/2121196389338099863),
[Kobe merchandise sheet](https://x.com/Bushi_goods/status/2121152771118465122/photo/2),
and Bushiroad Store product images for [9th LIVE](https://bushiroad-store.com/pages/mygo_9th)
and [神戸再景編](https://bushiroad-store.com/pages/mygo_9th-kobe)
are ©BanG Dream! Project. These third-party images are excluded from the MIT license.
