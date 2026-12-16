# CommerceHub product images

## Current gallery implementation

The sections below this update describe the earlier single-photo and filesystem implementation. For the current version, new uploads use ManagedImages.Content in SQL Server. Retain the prior StoreImageFiles migration and keep any existing files available. The gallery migration preserves existing SQL bytes and legacy path references. It does not import or delete files.

After checking the target database and taking a backup, run from the repository root

```powershell
dotnet ef migrations list --project CommerceHub.Api
dotnet ef database update 20261216034804_ProductImageGallery --project CommerceHub.Api
```

Existing products start with their single photo at position zero. The lowest DisplayOrder is primary. Unique positions from zero through four enforce the limit in SQL. Other slots stay unique per account. Downgrading to the old unique index will fail while a product has multiple images.

### Seller requests

- GET /api/vendor/products/{id} includes ordered imageIds. Lists return the primary imageId and omit gallery contents. GET /api/vendor/products/{id}/images returns imageIds and updatedAtUtc. GET /api/vendor/images/{guid} serves authorized bytes.
- PUT /api/vendor/products/{id}/images accepts multipart count, previousUpdate (empty for a never-edited listing), and image0 through image4 up to count. Each position contains an existing GUID for this product or a JPEG/PNG file. Send the complete desired set. Put the primary first, move IDs to reorder, omit IDs to remove and substitute a file to replace. Count zero clears the set.
- Example for a two-photo gallery after an edit. Send count 2, the latest product timestamp, image0 with the old second photo ID and image1 with a new file. This promotes the second photo and replaces the original primary.
- The legacy seller and admin single-photo writes act on the primary only. The existing catalog exposes published product photos under its existing visibility rules.

### Failure and cache behavior

The form saves product fields first and remembers the returned ID while open. Gallery uploads use one atomic request. A failed file prevents all gallery changes. Correct the indicated position and retry the gallery without resubmitting the product. A lost gallery response can be retried with the same files and IDs. Stale conflicting changes require reopening the listing. Progress shows preparation and request activity, without byte percentages.

The seller Photo component uses session-scoped expo-image memory and disk cache keys. Replacements get new GUIDs. Removed images leave the rendered set. Cache eviction follows the device cache policy. Local previews bypass caching.

### Verification

Run dotnet run --project CommerceHub.Checks -c Release on Windows with LocalDB. In seller-mobile run npx tsc --noEmit and npm run lint. On a phone, try five photos, change the primary, swipe and tap thumbnails, interrupt the gallery request, retry, check the listing card, then sign out and switch sellers.

## Historical single-image implementation

## 1. Existing functionality reused

The existing seller create screen and detail editor both render ProductForm. They share Expo ImagePicker, ImageManipulator, expo-image, the seller JWT session, useSave, the API helper and the existing managed-image services. Product.imageId is a projected reference. The customer application already uses the anonymous image endpoint, and the admin portal already proxies authenticated requests.

## 2. New functionality

Sellers can select a photo above the name field, see a square preview, change the selection, cancel the picker, undo a replacement or mark an existing image for removal. Saving asks for confirmation once. The default is to leave the image unchanged. Original form validation, the detail page’s standalone camera and gallery controls and the existing routes remain available.

## 3. Modified files

| File | Purpose |
| --- | --- |
| seller-mobile/src/components/product-form.tsx | Local preview and removal state, validation, sequential writes, partial failure and retry. |
| seller-mobile/src/components/image-editor.tsx | Shared picker, resize and compression, size check, multipart data and standalone editor. |
| seller-mobile/src/lib/seller.ts | Add a confirmed asynchronous operation to useSave and hold its lock until completion. |
| seller-mobile/src/app/product/[id].tsx | Show one editor at a time and refresh the product after saving. |
| seller-mobile/src/components/centre.tsx | Reuse the authenticated Photo for compact previews and show a placeholder on load failure. |
| CommerceHub.Api/Controllers/VendorImagesController.cs | Check an optional previousUpdate on image writes. |
| CommerceHub.Api/Controllers/AdminImagesController.cs | Advance the product timestamp on admin image changes. |
| admin-web/src/app/dashboard/users/[id]/editor.tsx and vendor.tsx | Protected inventory thumbnails and edit previews with fallback icons. |
| CommerceHub.Checks/Program.cs and browser.cjs | Image lifecycle, authorization, stale updates and admin rendering checks. |

## 4. New files

This report is the only new repository file for the image enhancement. The seller browser exercise used a temporary Playwright script outside the repository.

## 5. API contract

No new routes. POST /api/vendor/images/product accepts multipart productId and either file or remove=true. The form also supplies previousUpdate from the product response. An empty value represents a new product with a null timestamp. A stale value returns 409. Older clients may omit the field. The admin image route updates the same product timestamp when an admin changes its photo.

## 6. Database

No schema changes, migrations or data backfills. Integration tests use a dedicated disposable LocalDB database.

## 7. Storage and display

SQL Server stores the normalized image bytes in ManagedImages.Content. The unique combination of UserId, Slot and ProductId associates one product photo with the seller and listing. A replacement receives a new GUID. Product queries return imageId without embedding image bytes.

- Seller product rows in Dashboard, Products and Inventory use Photo, as do the detail and editing views. GET /api/vendor/images/{id} requires the owner’s JWT.
- The customer grid, Home, Explore, search, details and storefront use the existing customer Photo and GET /api/catalog/images/{id}. The server checks ownership, publication, moderation, archive state, active seller, Vendor membership and selling eligibility on every request.
- Admin inventory and moderation use /dashboard/images/{id}. The Next.js handler reads the session cookie and calls GET /api/admin/images/{id} with the admin token.

## 8. Dependencies

None added. The system gallery picker grants access to the selected photo. Camera access still uses the existing permission request. Photo preparation errors and permission failures appear in the editor.

## 9. Creation and retry

The picker scales the longest edge to at most 1280 pixels, encodes JPEG at quality 0.72 and checks the encoded size. The temporary Base64 value is discarded after validation. The picker retains the local URI for preview and uploads the file as multipart data. The existing form validates name, description length, price and quantity. After confirmation, POST /api/vendor/products returns the new ID and timestamp. The form skips the image request when empty. Otherwise it retains that response and uploads the photo. The detail route fetches the saved record.

A failed second request leaves the product saved. The screen shows the product ID, allows an image retry or a different file, and offers a route to the saved product. The retry skips the committed product request. The lock prevents another save during either write.

## 10. Editing

PATCH /api/vendor/products/{id} checks the original updatedAtUtc. The next image request uses the returned timestamp. Unchanged photos generate no image write. Removal requires an explicit action. A stale retry cannot replace a more recent edit. Open the saved product to review a conflict. The existing completion callback reloads details and the latest timestamp.

## 11. Security and performance

The server still checks seller role, ownership, active status, selling restrictions and moderation. SkiaSharp validates actual JPEG or PNG content, matching media type, successful decoding, dimensions up to 3072 per side, single frame and upload size up to 768 KiB. Validation occurs before the serializable transaction replaces the previous row. Invalid writes leave the previous image available.

Mobile uses placeholders and aspect-preserving sizing. Protected image responses remain private with no-store. A new ID prevents stale replacement URLs. Seller screens reload through their existing focus hook. The separate customer process already invalidates TanStack queries on foreground and supports pull-to-refresh. No seller mutation can directly clear a different device’s memory cache. An open customer screen may need a refresh.

## 12. Problems and resolutions

The original save callback returned immediately. The new operation awaits both writes. An optional timestamp closes the gap between them for updated clients. Browser checks now compare resolved URLs because Next.js can render absolute image sources. Build retries allowed access to the existing remote fonts and Hermes compiler.

## 13. Verification

The admin browser suite passed against the temporary SQL Server fixture, including authenticated product thumbnail and moderation preview rendering. Guest retrieval was tested at the HTTP API boundary. The customer UI was inspected and type-checked without a live device walkthrough.

Release API build, LocalDB integration suite, admin production build, both mobile TypeScript and Expo lint checks and Android and iOS seller Hermes exports passed. The temporary seller browser check used a real PNG and mocked HTTP responses. It exercised selection, cancellation, preview, removal, a forced upload failure, the disabled save control, exactly one creation across retry, refreshed image requests, text-only editing, replacement, undo and deletion.

## 14. Manual acceptance

1. Start the configured API and both Expo projects on different ports. Confirm each project’s EXPO_PUBLIC_API_URL is reachable from the phone. Use Expo Go compatible with the projects’ SDK 58.
2. In the seller app, choose Add product. Pick a portrait image, cancel a replacement and verify the preview stays. Enter valid details and save once. Check detail, Products, Inventory and recent products.
3. In the guest app refresh Home, find the product through Explore and search, then open details and the seller store. Compare the image. In admin, open the vendor inventory and expand View and edit.
4. Edit only the price and confirm the original photo stays. Replace the photo, refresh all three apps, then remove it and verify placeholders. Test undo before saving.
5. In a test environment, fail only the image POST after successful creation. Retry and verify the same ID and one listing. Repeat with a competing admin edit to confirm stale retries return 409.
6. Unpublish the listing and confirm its public image URL returns 404. Repeat with a restricted seller. Restore test settings afterward.

## 15. Limitations

One photo per listing. The two network calls are separate commits, so a new product can briefly appear without its photo. Retry state lives in the mounted form. After closing it, reopen the saved product to add the photo. A lost response to the initial creation itself is ambiguous without server-side idempotency. Check the catalog before starting over. Physical Expo Go permissions and rendering on iOS and Android still require device acceptance.
