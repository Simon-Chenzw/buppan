# buppan

A mobile-first concert merch planner for fans and friends.

Built with Vue 3, TypeScript and Vite.

## Installation and offline use

Open [buppan.gokoruri.com](https://buppan.gokoruri.com/) online and tap the
profile icon. Choose **添加到主屏幕** to install. On iPhone or iPad, use
Safari's **分享 → 添加到主屏幕**. Open the installed app online before the
show and wait for **所有场次均可离线选购和出图** in **个人设置**.

The first visit caches the app and all listed merchandise photos (about
23 MB). You can then reopen the list or shop, import a saved link and
generate images offline. Live rates and external sites need a connection.
If the browser evicts files, reconnect and tap **重试** in settings.

Open **个人设置 → 清除缓存和数据** to free up space. Only **离线缓存**
is selected by default. This keeps your lists and settings. Tap **重新缓存**
or reopen the app online to download the files again. Selecting **本机数据**
permanently removes all shows' lists, friends, saved rates and settings
for this site in this browser and generates a new default name. You can
select either option or both before confirming.

When a new version finishes downloading, choose **立即更新** or **稍后**
on the list. You can also check for updates in **个人设置**. A failed
download leaves the current version available. Only the tab that requests
the update reloads immediately.

If updates repeatedly fail, save edits in open tabs and visit
[/update/](https://buppan.gokoruri.com/update/) in the same browser while
online. This page loads independently of the cached app. Tap **修复并更新**
and return to the home page once the update completes. Repair keeps local
lists and settings. If a file fails verification, the previous app remains
available and the repair page shows which file failed.

Cloudflare Workers serves the custom domain and the original
`buppan.simonchenzw.workers.dev` address. They have separate browser storage.
Existing lists stay at the address where you created them. New links and QR
codes from either production address use the custom domain.

Cloudflare branch and version previews at `*-buppan.simonchenzw.workers.dev`
load images on demand. Each preview keeps its own local lists and settings.
It skips service worker registration and the offline download. When an older
preview receives this update, its worker removes its offline files and
unregisters. Reload once to see the new page if the previous one is still open.

## Shows and local lists

The home page lists shows in chronological order. It highlights the next
merchandise sale that has yet to start. Show and sale times use the venue's
local time. Select a show to open **我的清单** at `/event/<id>`. Use the
back arrow in the header to return to the directory.

| Show | List | Merchandise |
| --- | --- | --- |
| Yokohama | `/event/mygo-9th-yokohama` | 01–43, protein bars and capsule toys |
| Kobe | `/event/mygo-9th-kobe` | 01–37 and two capsule toy collections |
| Hong Kong | `/event/mygo-9th-hk` | 01–25 |

Each Japanese stop has one list for both days. Open **物贩须知** for each
day's sale hours, show time and venue rules. Items retain the numbers on
each venue's poster even when they share a photo. In Kobe, the two capsule
machines share a limit of 20 medals per transaction. The poster gives prices
per play without specifying medals per play, so the app displays the medal
limit and prices the selected plays.

Tap **去商城选购** or **继续选购** to open the catalog at `/event/<id>/shop`. Each change
updates your personal list immediately. Expand **已选** at the bottom of the
shop to check quantities, adjust them or clear your own list. Tap an item in
the tray or in your list to open its details at the selected variant. Use
**−** and **+** to adjust any size or style, then tap **确认选择**. Collapse
the tray to continue browsing at the same position. **查看我的清单** takes
you back to the list. The app does not place an order.

Once a list contains items, its bottom bar keeps **采购图** and **分享**
in the same positions on both tabs. The third button opens the catalog
(**继续选购**) on your own list or opens **添加清单**
on the group list.

IndexedDB stores the profile, last selected show, friends, individual lists
and purchase preferences for each event in the current browser. List
format v3 starts fresh and skips v1 and v2 local lists. Preview and production URLs
have separate storage. Clearing site data removes these lists. If storage is
unavailable, the app keeps changes only until the page reloads and shows a warning.

Concert IDs in [the event registry](src/events/index.ts) are permanent URL segments and list keys.
Group dates that offer the same merchandise under one event. Each entry in
`performances` has its own `rulesUrl` and ISO 8601 timestamps with explicit
venue offsets for `showStartsAt`, `saleStartsAt` and `saleEndsAt`.
Keep variant IDs stable within a concert and increment `catalogVersion` when
revising its catalog. Lists store quantities by variant ID. The app recomputes
prices and checks purchase limits when it loads a list. Database and list format
versions are tracked separately in [storage.ts](src/storage.ts).

## Shopping for friends

Switch between **我的清单** and **代购清单** using the tabs on a show's page.
Tap **添加清单** to scan a QR code, paste or upload an image, enter a
link or token, or shop for a friend. Enter a local name or accept the
suggestion, then tap **帮朋友选购**. Open a friend's
list to rename the friend or remove their order. Tap **补选商品** or a
line item to edit a copy of that order in the shop. Choose **加入代购**
for a new friend or **保存修改** for an existing order. Until then the
group total uses only confirmed orders. Cancelling a changed draft asks
whether to discard the edits. If interrupted, resume the draft under
**代购清单**. The browser stores drafts separately by show and friend.
If the original order changed, the draft can only be kept as a separate
order or discarded.
The **一起买** switch at the top of the roster controls whether the combined
total, purchase image and share image include your own items.

The bottom bar shows the combined total. When buying for multiple people,
expand **商品分配** to see who ordered each variant. Tap a name to open
that person's list. If a purchase limit or packaging rule requires separate
transactions, the summary flags the affected items and keeps the full quantity.
Tap the split warning by the total to see the relevant limits in **商品分配**.
When separate transactions are required, the app hides the combined gift
estimate. Each transaction earns gifts separately.

## Currency estimates and gifts

The order total and gift thresholds use the show's original currency. In
[Hong Kong](https://x.com/EUPD_official/status/2134936936242425905/photo/3),
each full HK$200 in a single order earns a random clear card while supplies
last. The catalog and list show the estimated gift count and the amount
until the next gift. In Yokohama, each sealed box of eight protein bar packs
earns one postcard while supplies last. Loose packs do not earn postcards.
The Kobe CD and Blu-ray promotion does not apply to the listed goods.

The browser locale suggests a display currency. Tap the total in the bottom
bar of the catalog or list to choose another currency, enter a manual
rate or turn off conversion. Manual rates take priority for each currency pair. Automatic
mode requests the pair from [Frankfurter](https://frankfurter.dev/) without
sending the list, name or amount. The last successful rate and its date are
cached in the browser's IndexedDB. If a request fails, the app marks a cached
estimate with **缓存**. Tap the amount to check the date. Without a rate,
only the original total appears. No exchange rate table is bundled with the app.

## Purchase images

Tap **采购图** in **我的清单** for your own items or in **代购清单**
for the combined order. The combined image follows the **一起买** switch.
It adds up identical variants before formatting the image.

Purchase and share images combine styles or sizes into one row only when
the entire set is selected at the same quantity and unit price. Five styles
at two each take one row and count as ten items. If one style has three,
all five appear on separate rows. Partial sets, different packaging and
products with multiple colours and sizes also keep separate rows.

The browser generates one PNG per list. It keeps the full layout up to
1080 pixels wide and scales very long lists down to fit mobile canvas limits.
Scroll vertically to review the image. Each purchase row shows the item
number, photo, variant, name and quantity. The order count and total in the
show's currency appear once at the bottom. Buyer names, links, individual
prices and gift estimates stay off the image. Only rows that exceed a
per-order limit show the applicable limit.
Tap **查看原图** to zoom in or **保存图片** to download. On supported phones,
press and hold the image to save it to your photo library.

## Sharing a list

Tap **分享** on either list. The header shows
the concert, your name, the total in the show's currency and a QR code.
Each row shows a product photo, name, variant and quantity. A complete set
with equal quantities takes one row and shows the number of sets.

- From **我的清单**, anyone who scans the code can review
  and import a snapshot of your personal order.
- From **代购清单**, the image combines quantities and shows your name as
  the organizer even if **一起买** is off. The code opens the show's shop.
  Friends' names and individual orders stay private.

Tap **分享图片** to send the entire list as one PNG via your device's
share sheet, or **保存图片** to download it.

Changing the name in the share sheet automatically saves it to your profile
for all shows in this browser. You can also set it from the profile button.
The highlighted field indicates that you are using the default name.
Clearing the field restores the random 60-bit alias stored in IndexedDB for this
browser and site. The alias is shared across shows and resets when site data
is cleared. It uses no device attributes. Names can collide and do not verify
anyone's identity.

### Asking a friend to buy for you

Go to **我的清单 → 分享 → 代购链接** to copy a link or save a QR code.
Links and QR codes contain only your own order.
Anyone with the link can read this snapshot. Later edits do not change it.
The buyer opens the link, scans the code or pastes the link under
**代购清单 → 添加清单**.
The full link selects the right event. To paste just the code after
`#list=`, first open that event's group list.
The buyer can set a local name and confirm the order. Their personal list
stays intact. Anonymous orders get a suggested name based on the show
and contents. An identical order opens without adding quantities. When a
name matches, the buyer can add a separate friend or review the changes
before replacing an order. Multiple matches require an explicit choice.
Resolve any unfinished edits for that friend before replacing their order.
Adding or replacing an order highlights that friend in the group list.

The browser generates the QR code locally. In `/event/<shareId>#list=<code>`,
the path identifies the show by its first local `YYMM` and a short keyword
(`2607mygoyh`, `2611mygokb` or `2701mygohk`). The base64url fragment contains the sender,
quantities and a two-byte CRC-16/CCITT-FALSE checksum. The checksum covers
the event path, sorted variant IDs and payload to catch copying errors and
prevent mismatched catalogs from assigning counts to the wrong items. Anyone can create a
valid checksum, so confirm the sender and items before saving.

Default names pack all 60 random bits into eight bytes including the tag.
Custom names use a one-byte length and UTF-8 text. Quantities use sparse
index/count pairs or packed counts in sorted variant ID order. Share links
carry no version fields. Use them promptly with the same catalog on both
devices. Older versioned codes are unsupported. The receiver checks limits
and calculates prices, gifts and exchange rates locally.

## Development

Use the Node.js version in [.node-version](.node-version).

```sh
npm ci
npm run dev
```

Run `npm test` to check the catalog, purchase limits, group lists, totals, gifts, currencies, purchase images, sharing and storage.
Run `npm run build` to type-check the project and generate static files in `dist/`.
Run `npm run preview` to serve the build locally. Test offline behavior on
localhost or HTTPS with a production build. The development server skips
service worker registration. Vite generates `dist/sw.js` from the build
outputs. A release reuses unchanged files and validates new downloads
against their build hashes before activation.
When hosting elsewhere, serve `index.html` for direct visits to `/event/*`.
Older `/shop` links use the last selected show and also need this
rewrite.

## Clothing sizes

Open an item's **尺码参考** in the shop to compare height (cm) and weight (kg).
**本款尺寸** lists the seller's garment measurements, including flat chest width.
**同类款试穿** shows examples from a different garment. **同类款建议** gives
that garment's suggested ranges. Follow the source links to check the fit.

Set `sizeGuide` per product in the event JSON. Use `market` for the edition
(`JP`, `CN` or `HK`) and `url` for the seller's page. Add `standard` only when
the seller identifies one. The app keeps the printed sizes across markets.
Optional `measurements` are flat dimensions in cm. The seller's `bodySizes`
rows (`size`, `height`, `weight`) take priority over a comparison selected by
`reference` from [sizeReferences.ts](src/events/sizeReferences.ts).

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
[Yokohama key visual](https://x.com/bang_dream_mygo/status/2049685178755522689),
[Yokohama merchandise sheets](https://x.com/bang_dream_mygo/status/2078630982241124505),
[capsule toy photos](https://x.com/bushi_creative/status/1870306972014391493),
[Kobe key visual](https://x.com/bang_dream_mygo/status/2121196389338099863),
[Kobe merchandise sheets](https://x.com/Bushi_goods/status/2121152771118465122),
and Bushiroad Store product images for [9th LIVE](https://bushiroad-store.com/pages/mygo_9th)
and [神戸再景編](https://bushiroad-store.com/pages/mygo_9th-kobe)
are ©BanG Dream! Project and their respective rights holders. Additional
product images come from [Good Smile Company](https://www.goodsmile.com/ja/product/1147309),
[Rakuten Books](https://books.rakuten.co.jp/rb/18376634/) and
[Bushiroad's Weiß Schwarz announcement](https://prtimes.jp/main/html/rd/p/000008451.000014827.html).
These third-party images are excluded from the MIT license.
