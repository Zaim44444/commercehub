# CommerceHub admin portal development report

## 1. Features completed

The navigation has five collapsible groups, a compact desktop rail and a mobile dialog. Dashboard keeps the six current totals and four charts. Analytics focuses on daily registrations. The 13 planned destinations share a Coming Soon page. Catalog and commerce workflows have no new business logic.

All Users, Administrators, Customers and Sellers share one searchable list. They support status filtering, sorting, pagination, avatars, multiple role badges, profile editing and confirmed status changes. A user can appear in several directories. Account details include verification, contact details, profile update time when known, session revocation and the latest 20 relevant audit events.

Admin controls include role grants and removal. Customer controls include profile, avatar and reasoned suspension. Sellers have editable business information, a logo and banner, selling controls and searchable inventory. Expand a listing to see its details, edit price and stock or manage its image. All changes use real Identity, store or product records. Only the test fixture creates sample records.

## 2. New files

Paths below are relative to the indicated folder.

### CommerceHub.Api

| File | Purpose |
| --- | --- |
| Controllers/AdminImagesController.cs | Authorized upload, replacement, removal and private download |
| Controllers/AdminSellersController.cs | Validate seller membership, edit store and listing data and control selling |
| Services/ImageContent.cs | Inspect actual image format, limit decoded dimensions and re-encode content |
| Models/AdminAudit.cs | Actor, target, action, time, reason and selected safe values |
| Models/ManagedImage.cs | Private image bytes and ownership |
| Models/VendorProfile.cs | Optional one-to-one store information and selling flag |
| Migrations/20261214081143_AddAdminUserManagement.cs | Reviewed schema upgrade and generated reverse operations |
| Migrations/20261214081143_AddAdminUserManagement.Designer.cs | EF model metadata for this migration |

### admin-web/src/app/dashboard

| File | Purpose |
| --- | --- |
| modules.ts | Shared group titles, icons, routes and planned flags |
| analytics/page.tsx | Reuses the dashboard trends endpoint and chart component |
| planned/[module]/page.tsx | Looks up known future destinations, returns 404 for unknown modules |
| images/[id]/route.ts | Proxies authenticated image downloads without giving JavaScript the session token |
| users/user-list.tsx | Shared role-scoped table, filters, totals and pagination |
| users/admins/page.tsx | Locks the listing to Admin |
| users/customers/page.tsx | Locks the listing to Customer |
| users/vendors/page.tsx | Locks the listing to Vendor and shows store status |
| users/[id]/editor.tsx | Shared form review, feedback, upload preview and removal |
| users/[id]/vendor.tsx | Store, branding, inventory filtering and individual product editors |

## 3. Existing files modified

| File | What changed |
| --- | --- |
| CommerceHub.Api/CommerceHub.Api.csproj | Added the image codec and Linux runtime |
| CommerceHub.Api/Contracts/Admin/AdminContracts.cs | New validation, store, profile, product, audit and contact DTO fields |
| CommerceHub.Api/Controllers/AdminControllerBase.cs | Adds explicit audit entries to the existing serializable transaction |
| CommerceHub.Api/Controllers/AdminUsersController.cs | Extended account projections, product filtering, profile editing, session revocation, suspension reasons, role changes and history |
| CommerceHub.Api/Controllers/VendorProductsController.cs | Rejects new listings while selling is disabled |
| CommerceHub.Api/Data/ApplicationDbContext.cs | Configures relationships, ownership and indexes |
| CommerceHub.Api/Migrations/ApplicationDbContextModelSnapshot.cs | Captures the resulting schema for subsequent EF diffs |
| CommerceHub.Api/Models/ApplicationUser.cs | Adds profile update time and session version |
| CommerceHub.Api/Program.cs | Checks session version and avoids restoring removed roles on every development restart |
| CommerceHub.Api/Services/JwtTokenService.cs | Adds the signed session version claim |
| CommerceHub.Checks/Program.cs | Creates a fresh database, runs migrations and exercises HTTP and database behavior |
| CommerceHub.Checks/browser.cjs | Exercises production UI, including mobile navigation, role directories, profile changes and suspension confirmation |
| admin-web/src/app/dashboard/layout.tsx | Retains the server Admin check and passes the display name into the portal |
| admin-web/src/app/dashboard/navigation.tsx | Responsive, collapsible sidebar and mobile menu |
| admin-web/src/app/dashboard/users/page.tsx | Supplies the All Users configuration to the shared list |
| admin-web/src/app/dashboard/users/shared.tsx | Extended account type and avatar fallback |
| admin-web/src/app/dashboard/users/actions.ts | Validates action choices and sends JSON or multipart data server-side |
| admin-web/src/app/dashboard/users/user-status-button.tsx | Requires a reason for suspension and moderation, reports saved changes |
| admin-web/src/app/dashboard/users/[id]/page.tsx | Profile, contact details, controls, filtered vendor section and history |
| admin-web/src/app/dashboard/users/[id]/sections.tsx | Customer and Admin sections, shared role management, seller components extracted |
| ADMIN-GUIDE.md | Updated implementation, verification and learning guide |

## 4. API reference

These routes use the existing Admin JWT requirement. The base URL for the table is `/api/admin`. The server action reads the HTTP-only cookie and forwards the bearer token.

| Method and path | Behavior |
| --- | --- |
| GET /dashboard/stats and /dashboard/trends?days=30 | Existing all-time counts and 7, 30 or 90 day comparisons remain available |
| GET /users | search, role, isActive, sort, page and pageSize. New avatar, verification and store fields. Role is Admin, Customer or Vendor. Sort is newest, oldest, name or nameDesc. |
| GET /users/{id} | Returns user, phoneNumber, updatedAtUtc, history and optional inventory. Use productSearch, available and page to filter seller inventory. |
| PATCH /users/{id}/profile | fullName, email, phoneNumber. Changing a contact resets its verification flag. Email remains the Identity username. |
| PATCH /users/{id}/sessions | Revokes all sessions for that account. No token is returned. |
| PATCH /users/{id}/status | isActive and a reason when suspending. Accepted reasons are Policy violation, Security review and User request. |
| PATCH /users/{id}/roles/{role} | assigned boolean. Changes revoke that user's sessions. |
| PATCH /users/{id}/store | storeName, description, businessEmail and businessPhone |
| PATCH /users/{id}/selling | isActive controls creation of new listings independently of account sign-in |
| PATCH /users/{id}/products/{productId} | product containing name, description, price and stockQuantity, plus reason and previousUpdate from the listing's updatedAtUtc |
| PATCH /users/{id}/products/{productId}/status | isActive and reason. For product writes the allowed reasons are Listing issue, Inventory correction and Policy violation. |
| POST /users/{id}/images/{slot} | Multipart file or remove=true. Slots are avatar, logo, banner and product. Only product requires productId. |
| GET /images/{imageId} | Private PNG or JPEG response. Browsers use the same-origin /dashboard/images/{id} proxy. |

The existing POST /api/vendor/products checks the selling flag. Vendor GET routes and response fields remain compatible. Admin list pages default to 20 accounts. Inventory uses ten products per page. Status codes include 400 for validation, 401 for invalid sessions, 403 for insufficient access, 404 for missing or mismatched resources, 409 for conflicts and 413 for oversized requests.

## 5. Entities and relationships

- Identity already stores name, email, phone, verification and role membership. No duplicate customer profile or address tables were needed.
- VendorProfiles.UserId is both its primary key and a foreign key to Users. Existing sellers without a profile keep permission to create products until explicitly disabled.
- ManagedImages.UserId references Users and ProductId optionally references Products. A unique index on owner, slot and product limits each position to one image.
- AdminAudits references the administrator, affected account and optional product. Indexes support recent history by actor or target. Foreign keys do not cascade delete audit records. An administrator's detail page combines changes they performed with changes to their account.
- Users.SessionVersion defaults to zero. Users.UpdatedAtUtc is nullable and reflects personal profile changes. Existing users have no invented update time.

## 6. Migration and data preservation

The previous schema could not persist store metadata, images, revocation versions or audit records. The forward migration only adds two columns, three tables, foreign keys and indexes. EF also records the migration ID. The generated Down method removes new data and must not be used as a routine rollback.

The complete chain ran first in an isolated LocalDB fixture. With explicit approval, the one pending migration was then applied to CommerceHubDb on (localdb)\MSSQLLocalDB. Counts before and after were 2 users, 2 products and 4 memberships. The migration list showed all three applied. No reset was performed. The counts are verification observations, never application defaults.

## 7. Dependencies

SkiaSharp and SkiaSharp.NativeAssets.Linux.NoDependencies use the compatible 3.119 patch line, resolved to 3.119.4 during this run. The first decodes and re-encodes images. The second provides Linux native binaries. The frontend continues using the existing shadcn components, Geist, Lucide, Base UI tabs and Recharts. No new web package or cloud service was added.

## 8. Design decisions

**Navigation.** Add an item to modules.ts and its route. The sidebar, compact rail and mobile menu read the same configuration. Each role page passes a fixed role into UserList. The API still independently authorizes every request.

**Storage.** Small images live in a separate SQL table for transactional replacement and simple local backups. A random GUID replaces the submitted file name. The application checks the declared type against the decoder, rejects oversized, malformed or animated inputs, caps each side at 3072 pixels, requires successful pixel decoding and re-encodes the output. Uploads are limited to 768 KiB and normalized images to 2 MiB. Preview URLs are released when replaced or unmounted. The browser receives a private, uncached response. To move to an object store, keep the image ID and authorization route and replace the byte storage behind the controller. A storage interface and cleanup job would be appropriate at that point.

**Admin writes.** Follow the path from users/[id]/editor.tsx to users/actions.ts to the controller. Confirmations help the operator review changes. The API validates the write even when called directly. Product edits reuse CreateProductRequest. The API returns numeric price for compatibility and priceText for exact decimal input. Comparing previousUpdate to the stored timestamp rejects stale edits.

## 9. Problems and fixes

- The first native package copy encountered low disk space. It succeeded on retry. Later build commands requested hard links where possible. Keep free space available for the SDK, native libraries and SQL Server.
- ESLint caught synchronous preview state updates inside an effect. Selection now creates the preview, and the effect handles cleanup.
- An initial no-build EF check used an assembly built before migration generation. After rebuilding, EF reported no model differences and emitted the expected upgrade SQL.
- EF reports that the local 10.0.14 tool is behind the 10.0.16 runtime. This was a warning. Next ignored a separate lockfile outside the repository.
- The first permission review for isolated SQL tests timed out. The retry succeeded. No validation checks were disabled.

## 10. Security

AdminControllerBase checks the signed role and the current database membership. The serializable transaction retains the acting active administrator through the write. Self-deactivation and self-role changes are blocked using canonical account IDs. This leaves at least the acting administrator active after any permitted status or role change. The development bootstrap now runs only when no Admin membership exists.

Each JWT carries the current session version. Previously issued tokens without the claim belong to version zero. Incrementing the account version invalidates those sessions on their next authenticated request. Session revocation also marks live refresh-token rows revoked. A role change, suspension or another administrator changing a login email invalidates affected sessions.

Audit writes commit with the underlying operation. Selected fields include actor and target IDs, action, UTC time, reason, product prices, stock and availability. Profile changes log field names instead of personal contact values. No raw request body, password, credential, file content or token goes into history. There is no API to edit or delete history. A privileged SQL operator could still modify records. Production deployments should restrict database permissions separately.

## 11. Performance

SQL filters the query before counting and paging. The ID tie-breaker makes sorting stable. The list projects role and image metadata in the query. It does not load file bytes, product collections or per-account role requests. Inventory and store queries only run for a vendor. History is limited to the newest 20 events. Search uses substring matching. Measure SQL plans on larger data before adding more indexes. Image requests are private and currently require a separate authorized download per displayed image.

## 12. Verification results

| Check | Result |
| --- | --- |
| ASP.NET Core Release build | Passed with zero warnings and errors on the final build |
| EF upgrade script and pending model check | Passed after rebuilding. Only additive changes in Up. |
| SQL Server LocalDB integration suite | Passed on a new randomly named database using real migrations, with cleanup in finally |
| Authentication and authorization | Passed missing, inactive, revoked and non-Admin access tests, blocked self-deactivation and removal of the sole Admin's own role |
| Account workflows | Passed combined search, role and status filters, sort, paging, multi-role details, profile validation, activation and reasoned suspension |
| Images | Passed malformed and oversized rejection, upload, replacement, stale image ID, removal and unauthorized download |
| Seller management | Passed ownership, store editing, product search, price and stock changes, stale update rejection, selling disable and enable, vendor reads and creation |
| Audit | Passed actor, reason, product change, history response and contact-value exclusion checks |
| Frontend | TypeScript passed in admin-web, mobile and seller-mobile. ESLint and Next production build passed. |
| Chrome | Passed desktop and mobile chart rendering, narrow width, dark-class layout, collapsible navigation, all directories, profile editing, preview and private avatar upload/download/removal, planned module, inventory, tabs, confirmation, empty/loading/error/retry states |
| CI | Reviewed .github/workflows/ci.yml and ran corresponding build and type checks locally. Hosted Ubuntu/Node 24 run was not executed. |

The Chrome runner uses a temporary Admin cookie issued by the isolated test host. It does not enter a real user's password. No physical Expo devices, production infrastructure, Linux native image execution, parallel administrator race stress test or full accessibility audit were exercised. There were no unresolved failures in the final local runs.

## 13. Running the project

Use PowerShell at the repository root, with the existing local SQL Server and JWT secrets configured. The migration has already been applied to the approved development database. Restart any API process still running the previous build before testing.

```powershell
dotnet restore CommerceHub.Api
dotnet build CommerceHub.Api -c Release --no-restore
dotnet run --project CommerceHub.Api --launch-profile http
```

In another terminal from the repository root, run the following. On an existing checkout with dependencies installed you can skip npm ci.

```powershell
Set-Location admin-web
npm.cmd ci
$env:COMMERCE_API_URL = "http://localhost:5119"
npm.cmd run dev
```

Open http://localhost:3000/login and sign in with a configured administrator account. The development bootstrap expects the existing test account when there are no Admin memberships.

### Reviewing and applying the migration on a separate development checkout

Verify that the configured database is the intended target. Check the migration list before updating. Only run the final command with approval when the target migration is pending and no newer migrations have been applied.

```powershell
Set-Location CommerceHub.Api
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet tool restore
dotnet ef dbcontext info
dotnet ef migrations list
dotnet ef migrations script AddProducts AddAdminUserManagement
dotnet ef database update 20261214081143_AddAdminUserManagement
```

### Running tests

Run from the repository root. The API checks use Windows SQL Server LocalDB. Production builds need access to the existing Geist fonts. The optional browser run requires Chrome and Playwright Core.

```powershell
dotnet run --project CommerceHub.Checks -c Release

foreach ($site in @("admin-web", "mobile", "seller-mobile")) {
  Push-Location $site
  npx.cmd tsc --noEmit --incremental false
  Pop-Location
}
Push-Location admin-web
npm.cmd run lint
npm.cmd run build
Pop-Location

npm.cmd install --prefix "$env:TEMP\CommerceHubBrowserChecks" playwright-core
$env:NODE_PATH = "$env:TEMP\CommerceHubBrowserChecks\node_modules"
dotnet run --project CommerceHub.Checks -c Release -- --browser
```

## 14. Current limits

- No secure password-reset email service, customer addresses, seller verification or approval workflow exists. No reset tokens are displayed. Email verification is read-only.
- Disabling selling blocks new seller product creation. Account access and each listing's availability remain independent. There is no checkout or order module to enforce a sales restriction against.
- One avatar, store logo, banner and one image per product are supported. The images belong to the private portal. Mobile image delivery and galleries are outside this implementation.
- History starts with this migration. The account screen displays a maximum of 20 events. There is no platform-wide audit browser or historical backfill.
- Confirmation dialogs are UI safeguards. Direct API clients must enforce their own review experience. The API independently checks permissions, ownership, validation, allowed reasons and stale listing updates.
- The development bootstrap is for local use. Before any production launch, configure deliberate initial Admin provisioning and recovery.

## 15. Updated backlog

| Priority | Work |
| --- | --- |
| High | Secure account recovery, administrator step-up authentication, concurrent access-change tests and audit retention policy |
| High | Seller verification requirements and a documented policy for existing listings while selling is disabled |
| Medium | Windows CI test job or portable isolated SQL Server runner, accessibility testing and responsive table improvements |
| Medium | Address management, image thumbnails, storage adapter and inventory search performance measurements |
| Future | Catalog groups, orders, payments, payouts, refunds, promotions, reviews, violations, platform audit viewer and settings |

## 16. Recommended next development tasks

1. Add a Windows CI job that builds the site, runs CommerceHub.Checks and publishes failures without storing bearer tokens. The current Linux workflow only builds and type-checks.
2. Implement verified email delivery, rate limits, expiring one-use password reset links and session invalidation. Exercise the complete flow in a development mail sandbox.
3. Test two administrators trying to suspend one another concurrently. Confirm one remains active and that a deadlock victim receives useful retry guidance.
4. Define seller approval and catalog visibility rules before accepting orders. Decide whether disabled sellers' existing listings should remain visible, be hidden or become unavailable at checkout.

## 17. Learning guide

**Trace one profile edit.** Start at users/[id]/page.tsx. The Editor component opens a confirmation dialog and sends FormData to saveForm in users/actions.ts. The server action sends only supported fields to AdminUsersController.Profile. Identity normalizes the email and username during UpdateAsync. An audit entry and the profile change share a transaction. revalidatePath refreshes affected server-rendered pages.

**Understand role membership.** UserList supplies the directory role. The Members query identifies matching users. Accounts projects every assigned role, so a seller who is also a customer appears in both directories with both badges.

**Understand session revocation.** Compare JwtTokenService.CreateToken with OnTokenValidated in Program.cs. A valid signature proves the token was issued by the API. Matching the user's current version also establishes that the session has not been revoked. Incrementing the version invalidates older tokens without keeping a copy of each JWT.

**Understand database consistency.** In AdminControllerBase, the permission check and changes execute inside one transaction. A failed operation rolls back the changes and associated audit entries. In AdminSellersController.EditProduct, comparing the last update protects one operator's work from a stale form opened by another.

**Understand verification.** CommerceHub.Checks/Program.cs covers real SQL translation, authorization, serialization and database writes. browser.cjs checks what an administrator can actually do in a production build. Both layers matter. For practice, find the assertions that distinguish a forbidden request, a missing resource and a stale edit.
