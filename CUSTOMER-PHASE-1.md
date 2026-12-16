# CommerceHub customer storefront | Phase 1

**Completed and verified at the API boundary.** The integration suite publishes through the real vendor endpoint, clears the Authorization header and finds that product in the seller’s public catalog. It also exercises the inactive → republished transition. Tests use an isolated temporary LocalDB database. No live listings were changed.

**Device verification remains open.** Android export checks the bundle. It does not exercise gestures, actual SecureStore persistence, Expo Go connectivity or iOS rendering.

## 1. Reused functionality

The customer project is `mobile`, the seller project is `seller-mobile`, and the Next.js portal is `admin-web`. The same ASP.NET Core API, SQL Server database, EF Core context, Identity roles, JWT validation, managed images and vendor publication workflow serve the storefront. The existing login and signup screens, expiry timer, native SecureStore key, API timeout and `EXPO_PUBLIC_API_URL` configuration remain in use. Browser sessions remain in memory.

## 2. User experience

- Guests land on Home. A search control opens Explore. A discovery banner links to the marketplace and a two-column feed shows recently added products. Each card uses the stored price in RM, public store name, stock status and product image when available. Missing images have a neutral icon. Loading skeletons, retry, empty states and pull-to-refresh are shared.
- Explore debounces changes for 350 ms. It supports name and description search, inclusive price bounds, newest and both price orders, clearing filters and infinite scrolling. Store pages scope these controls to the selected vendor and show the public description.
- Product details display the available photo, description, MYR price, stock and store link. Add to Cart and Buy Now are disabled. Cart and Orders explain their upcoming functionality.
- Profile offers guest login and registration or customer identity, account details and logout. A guest opening the account route redirects to login. Logout clears the customer session and keeps browsing available. Customer self-service editing has no existing API.

## 3. Modified files

| File | Change |
| --- | --- |
| `mobile/src/app/_layout.tsx` | Public tabs, detail routes, guest-only auth screens, restoration gate and Query provider. |
| `mobile/src/app/(tabs)/index.tsx`, `explore.tsx` | Replace starter content with shared discovery UI. |
| `mobile/src/components/app-tabs.tsx` | Five Expo Router tabs following the seller app’s icon pattern. Removed the obsolete two-tab web override `app-tabs.web.tsx` so web uses the same navigator. |
| `mobile/src/providers/auth-provider.tsx` | Check Customer membership on login and restoration, clear invalid sessions, preserve expiration. |
| `mobile/src/lib/api.ts` | Normalize base URL, expose HTTP status and propagate query cancellation through the existing timeout controller. |
| `mobile/src/hooks/use-color-scheme.web.ts` | Hydration-safe snapshot for the existing web theme hook. |
| `mobile/package.json`, `mobile/package-lock.json` | Query, icons and lint packages. |
| `CommerceHub.Checks/Program.cs` | Expand existing HTTP, SQL Server and Identity checks. |
| `.github/workflows/ci.yml` | Add customer lint and session tests to the existing mobile job. Run the Windows-specific integration fixture on a Windows runner. |

## 4. New files

| File | Purpose |
| --- | --- |
| `CommerceHub.Api/Controllers/CatalogController.cs` | Public query model, DTOs, shared visibility rules and five GET routes. |
| `mobile/src/lib/catalog.ts` | Typed public responses, query keys, request construction and infinite pagination. |
| `mobile/src/lib/session.ts`, `mobile/tests/session.test.mjs` | Testable restoration, expiry, role and logout logic with Node tests. |
| `mobile/src/components/discovery.tsx`, `shop.tsx`, `planned.tsx` | Shared list, filters, cards, states, design styles and placeholders. |
| `mobile/src/app/(tabs)/cart.tsx`, `orders.tsx`, `profile.tsx` | Three additional tabs. |
| `mobile/src/app/product/[id].tsx`, `mobile/src/app/seller/[id].tsx`, `mobile/src/app/account.tsx` | Details, public store and customer account screens. |
| `mobile/eslint.config.js` | Expo flat lint configuration. |
| `CUSTOMER-PHASE-1.md` | This report and test guide. |

## 5. Public endpoints

| GET route | Result |
| --- | --- |
| `/api/catalog/products` | Product page. |
| `/api/catalog/products/{id}` | Product with description. |
| `/api/catalog/sellers/{id}` | Seller identifier, public store name and description. |
| `/api/catalog/sellers/{id}/products` | Product page scoped to the seller. |
| `/api/catalog/images/{id}` | Validated public product image as PNG or JPEG. |

Both list routes accept `search` up to 150 characters, `minPrice` and `maxPrice` with up to 16 integral digits and two fraction digits, `sort` values `newest` (default), `priceAsc` or `priceDesc`, `page` from 1 to 1,000,000 and `pageSize` from 1 to 50 (default 20). Invalid, unknown, empty or repeated filters return 400. Unavailable resources return 404. Search follows SQL Server collation.

## 6. Examples

These requests need no bearer token. The empty response is an example for a search without matches.

```http
GET /api/catalog/products?search=no-match&minPrice=10&maxPrice=50&sort=priceAsc&page=1&pageSize=20
```

```json
{"items":[],"page":1,"pageSize":20,"totalCount":0,"totalPages":0}
```

For a nonempty response, use the first returned IDs. Run in PowerShell with the API running.

```powershell
$base = 'http://localhost:5119/api/catalog'
$page = Invoke-RestMethod "$base/products?sort=newest&pageSize=10"
if ($page.items.Count) {
  $item = $page.items[0]
  Invoke-RestMethod "$base/products/$($item.id)"
  Invoke-RestMethod "$base/sellers/$($item.sellerId)"
  Invoke-RestMethod "$base/sellers/$($item.sellerId)/products?page=1"
}
```

Illustrative detail using the test fixture after republication, with the generated seller identifier abbreviated.

```json
{"id":1,"name":"Item","priceText":"10.00","inStock":true,"sellerId":"<fixture vendor ID>","storeName":"Shop","imageId":null,"description":null}
```

`GET /api/catalog/products?minPrice=20&maxPrice=10` returns 400 with `{"message":"Minimum price exceeds maximum."}`. An image ID can be requested directly at the public image route.

## 7. Database

No migrations, schema changes, data backfills or new indexes. Products already have a VendorId index. Managed images have a unique user/slot/product index. Vendor profiles and Identity memberships have keyed lookups. The schema permits one product photo and has no category model. If production plans show expensive newest-first scans, evaluate a filtered index on CreatedAtUtc and Id for active, unarchived, unsuspended rows. Measure the impact on seller writes first.

## 8. Dependencies

Expo installed `@tanstack/react-query` for server state, `@expo/vector-icons` for Ionicons, and `eslint` plus `eslint-config-expo` for linting. No new backend package. npm reported eight audit findings during installation (one low, five moderate, one high and one critical). Their reachability and origin have not been established. Review the dependency paths before release. No forced dependency upgrades were applied.

## 9. Architectural trade-offs

The guest and customer views share one catalog. Only public results enter the in-memory query cache. Private identity stays in the auth provider. Startup waits for any saved token to be checked against the existing me endpoint. A slow backend can delay a returning user until timeout. Published zero-stock products remain discoverable as out of stock. A missing profile is allowed by the existing vendor rules and uses a neutral label. Store navigation uses the existing seller identifier without disclosing login details.

## 10. Security

Anonymous access is scoped to public GET actions. Eligibility requires active membership in Vendor and no disabled selling profile. Listings must be active, unsuspended and unarchived. Image retrieval rechecks listing ownership, slot and visibility and sends no-store and nosniff. Public projections exclude contact fields, exact inventory counts, credentials, audit data and internal flags. Existing admin and vendor checks remain intact. Multi-role users need Customer membership to sign in here. Frontend guards only control navigation. Future private operations must validate Customer membership and ownership on the server.

## 11. Performance

EF filters and projects before materialization with no tracking, asynchronous execution and request cancellation. Listing pages use a count and bounded rows, plus a seller eligibility check on scoped lists. Image bytes are fetched separately when displayed. The query does not issue a database request per product. A descending ID tie-breaker stabilizes equal prices and creation dates. Offset pages can still shift when records change between requests. Refresh to reconcile. Substring search and deep offsets should be profiled as the catalog grows.

## 12. Problems and resolutions

- The seller restore action leaves listings inactive. Tests verify 404 before explicit republication.
- Sandbox restrictions blocked registry access, Windows LocalDB startup and Hermes. The authorized retries succeeded using the same tooling.
- Existing generated Expo types lacked the new paths. Starting Metro regenerated them. The new lint checks also identified synchronous state changes in effects. Hydration now reads a snapshot and expiry runs through the existing timer.
- Catalog data can remain visible on an open screen after moderation until refetch. Details and stores refresh on mount, the app invalidates public data on foreground, and lists support pull-to-refresh. Server checks apply to every request.

## 13. Verification

- Release API build passed with zero errors and warnings.
- Windows LocalDB HTTP suite passed, including migrations, existing admin and vendor checks, ownership, images, role restrictions, search, price filters, equal-price pagination, invalid requests, hidden products, disabled sellers, customer registration, login and authenticated me.
- Three Node session tests passed. They simulate saved token data, current account responses and storage cleanup.
- Customer and seller TypeScript checks and customer Expo lint passed. Android Expo export produced a Hermes bundle. The GitHub-hosted workflow, physical device flows, iOS and admin browser UI were not run.

## 14. Run locally

Use the existing configured SQL Server database, development bootstrap account, JWT settings and .NET 10. Use Node 24 as in CI. Run each group from the repository root in a separate terminal.

```powershell
dotnet run --project CommerceHub.Api --launch-profile http --urls http://0.0.0.0:5119
```

Use that LAN binding only on a trusted development network. Use HTTPS for real credentials. Confirm both apps’ existing .env files supply `EXPO_PUBLIC_API_URL` with the API origin reachable from the phone. Use the host computer’s LAN hostname or address and port 5119, without an /api suffix. Check /health from the phone. Restart Metro after environment changes.

```powershell
Set-Location mobile
npm ci
npx expo start --port 8081
```

```powershell
Set-Location seller-mobile
npm ci
npx expo start --port 8082
```

Repeat checks from the root on Windows with LocalDB available.

```powershell
dotnet build CommerceHub.Api -c Release
dotnet run --project CommerceHub.Checks -c Release
Set-Location mobile
node --test tests/session.test.mjs
npx tsc --noEmit
npx expo lint
npx expo export --platform android
Set-Location ../seller-mobile
npx tsc --noEmit
```

## 15. Expo Go acceptance walkthrough

1. On a phone with SDK 58-compatible Expo Go, open the seller QR code. Use an enabled test vendor. Set a public store name and description. Publish an identifiable product with an image, MYR price and positive stock.
2. Open the customer QR code with no saved session. Verify Home appears without login. Refresh and compare the listing to the seller entry. Check two columns on a narrow phone.
3. Open the product and store. Verify seller contacts are absent. Search for the product within the store and confirm other stores’ items are absent.
4. In Explore, type quickly, try exact price bounds, reverse sorting, clear filters and test no matches. With more than 20 visible products scroll into page two. Disconnect and retry after reconnecting.
5. Set stock to zero, refresh and check out-of-stock text. Unpublish the test product and refresh. Verify it disappears and its detail URL returns 404. Republish it.
6. Open Profile, register, log in, close and reopen the project. Verify restoration and account details. Sign out and reopen. Confirm guest access remains and the account route requires login. Check expired credentials and a Vendor-only account. Confirm Cart and Orders have placeholders and purchasing controls remain disabled.

## 16. Engineering concepts

TanStack Query stores server responses by key. The list key includes seller, search, prices and sort. The infinite query tracks page numbers inside that key. Two mounted consumers requesting the same key share work. Changing a filter selects a separate result. The cache treats data as fresh for 30 seconds, retries a network or server failure once, and skips retries for client errors. Freshness alone does not start polling. This replaces repeated effect code for loading, cancellation, stale responses, retry and pages. Local state still owns text input and the debounce timer.

The API illustrates public DTO projections, reusable authorization predicates, deterministic pagination and database-backed HTTP integration testing. No Redis or separate service was introduced.

## 17. Remaining backlog

Device acceptance, dependency audit triage and production query measurements remain. Categories and galleries require future data-model work. Customer profile editing requires an authorized customer API. Cart persistence, checkout, orders, payments and processing remain unimplemented.

## 18. Recommended next phase

After device acceptance and dependency review, implement a customer-owned cart. Validate current seller eligibility, visibility, stock and prices on each server mutation. Add cross-account isolation tests and clear customer-specific cache entries on logout before introducing private queries.
