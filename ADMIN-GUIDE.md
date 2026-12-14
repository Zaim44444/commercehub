# CommerceHub admin analytics and user management

## 1. What changed

The dashboard keeps the six all-time cards. The recent registrations table has been replaced by a daily user registration line and a product creation bar chart. The 7, 30 and 90 day links change both charts. The membership and status donuts remain current snapshots.

Users can be searched by name or email, filtered by role and account state, sorted by name or registration time, and paged. View details opens a single account with role-specific sections. Administrators can confirm account status, role and product availability changes. Multi-role accounts have a tab for each assigned role.

## 2. New files

Paths are relative to the repository root. Files already present in the working tree before this enhancement are listed under changes even if still untracked by Git.

| File | Purpose |
| --- | --- |
| CommerceHub.Api/Contracts/Admin/AdminContracts.cs | Query validation, change requests and response records for counts, daily points, pages, accounts and inventory |
| CommerceHub.Api/Controllers/AdminControllerBase.cs | Shared JWT Admin requirement, current database membership check and write transaction |
| admin-web/src/lib/admin-api.ts | Server-only authenticated GET requests, expiration and forbidden redirects, detail 404 handling |
| admin-web/src/components/ui/card.tsx | shadcn card primitives used in charts and details |
| admin-web/src/components/ui/chart.tsx | shadcn responsive Recharts container, themes and tooltip primitives |
| admin-web/src/app/dashboard/charts.tsx | Interactive charts, period calculations, legends and empty states |
| admin-web/src/app/dashboard/loading.tsx | Dashboard skeleton |
| admin-web/src/app/dashboard/error.tsx | Retry failed requests while retaining dashboard navigation |
| admin-web/src/app/dashboard/users/loading.tsx | Account list and detail loading fallback |
| admin-web/src/app/dashboard/users/shared.tsx | Types, status controls, badges, dates and pagination |
| admin-web/src/app/dashboard/users/[id]/page.tsx | Account details, breadcrumbs and available role sections |
| admin-web/src/app/dashboard/users/[id]/sections.tsx | Role controls and separate Admin, Vendor and Customer presentations |
| admin-web/src/app/dashboard/users/[id]/role-tabs.tsx | Keyboard-accessible Base UI tabs for multi-role users |
| admin-web/src/app/dashboard/users/[id]/not-found.tsx | Missing account and return link |
| CommerceHub.Checks/CommerceHub.Checks.csproj | Standalone .NET integration runner referencing the API |
| CommerceHub.Checks/Program.cs | Disposable LocalDB fixture, isolated API host and HTTP assertions |
| CommerceHub.Checks/browser.cjs | Optional production browser tests with temporary session and controlled failures |
| ADMIN-GUIDE.md | This guide |

## 3. Existing files updated

| File | Change |
| --- | --- |
| CommerceHub.Api/CommerceHub.Api.csproj | Explicit compatible cryptography package reference |
| CommerceHub.Api/Controllers/AdminDashboardController.cs | Added Admin counts, typed responses and daily registration queries |
| CommerceHub.Api/Controllers/AdminUsersController.cs | Filtered list, user detail, inventory, roles and status writes |
| admin-web/package.json and admin-web/package-lock.json | Recharts and its resolved dependency tree |
| admin-web/src/app/dashboard/layout.tsx | Administration navigation grouping |
| admin-web/src/app/dashboard/navigation.tsx | Analytics icon, selected link and keyboard focus styling |
| admin-web/src/app/dashboard/page.tsx | Current totals, date selection, trends and distributions |
| admin-web/src/app/dashboard/users/page.tsx | Search form, filters, stable page links and account actions |
| admin-web/src/app/dashboard/users/actions.ts | Validated server actions for status, role and product updates, followed by dashboard revalidation |
| admin-web/src/app/dashboard/users/user-status-button.tsx | Reusable confirmation, cancellation, pending and error behavior |

The existing root error boundary still handles layout failures. Existing local changes in ApplicationDbContext.cs and globals.css were left alone.

## 4. API reference

All paths start with /api/admin. Use the existing authenticated Admin session. JSON properties use camel case.

| Method and route | Contract |
| --- | --- |
| GET /dashboard/stats | Existing six totals plus totalAdmins. All accounts and products are included regardless of activity. |
| GET /dashboard/trends?days=30 | days must be 7, 30 or 90. Returns previousUsers, previousProducts and days, an ordered array of date, users and products. |
| GET /users | Returns items, page, pageSize, totalCount and totalPages. Optional search up to 100 characters, role Admin/Vendor/Customer, isActive true/false, sort newest/oldest/name/nameDesc, page 1 through 1000000 and pageSize 1 through 100. Defaults to newest and 20 per page. |
| GET /users/{id}?page=1 | Returns user and nullable inventory. Vendors receive activeProducts, inactiveProducts and products paged by 10. |
| PATCH /users/{id}/status | Send `{"isActive":false}` or true. Returns id and isActive. |
| PATCH /users/{id}/roles/{role} | Send `{"assigned":true}` or false. Returns id, role and assigned. |
| PATCH /users/{id}/products/{productId}/status | Send `{"isActive":true}` or false. Returns product id and isActive. Stock is unchanged. |

Success returns 200. Invalid input or forbidden self-changes return 400. Missing, invalid and inactive sessions return 401. Insufficient privileges return 403. Missing records and mismatched inventory ownership return 404. Conflicts such as removing a sole role return 409.

## 5. Database

No schema changes or migrations. The existing Identity tables, Users.CreatedAtUtc, Products.CreatedAtUtc, Products.UpdatedAtUtc, IsActive flags and VendorId relationship support the requested features. There is no migration command to run. The checks use EnsureCreated only on a fresh, randomly named test database and remove that fixture in a finally block. They do not migrate or reset the application database.

## 6. Dependencies

Recharts provides the chart rendering used by the shadcn chart component. The shadcn CLI also installed the card component as source. Existing Base UI powers the role tabs. NuGet reported NU1903 on the transitive Microsoft.Bcl.Cryptography package. An explicit 10.0.* reference follows the API's existing .NET 10 patch policy and resolved to 10.0.16 during verification. Playwright Core is optional and installed separately for browser checks.

## 7. How data moves

Open dashboard/users/page.tsx first. It reads the URL, validates filter choices and builds an API request. The server-only helper reads the HTTP-only session cookie. AdminUsersController applies the filters before counting and paging in SQL. The resulting DTO contains only display fields. For writes, ConfirmChange calls a server action, which validates the intended change, calls the API and refreshes the dashboard layout.

The trends endpoint treats midnight in Malaysia as the start of each day. The selected range includes today so far. The comparison covers the preceding full set of calendar days. Growth equals (current minus previous) divided by previous. A zero denominator has no defined percentage, so the UI shows the previous count alone. Days with no matching rows are filled with zero. Membership counts can exceed the user count because each assigned role is counted separately.

## 8. Problems encountered

The sandbox blocked registry and Google Fonts access. Authorized network runs fetched the dependencies and existing Geist fonts. An initial offline restore used a command-only NuGetAudit=false override and failed because packages were missing. That override was removed for the successful restores and builds. No audit settings were saved. The normal audited restore exposed the cryptography warning. Version 10.0.14 still triggered it, so the compatible 10.0 patch was updated. The browser test originally selected both a sentence and the retry button. It now targets the button by accessible role and name.

## 9. Security and performance

JWT role claims are checked on the server. The shared action filter checks the current active Admin membership again in SQL. For writes this check is inside a serializable transaction. Self-deactivation and self-role edits are forbidden. Every successful change therefore retains the acting active Admin, including when only one remains. Self checks use the database ID to handle case-insensitive SQL lookups. Only supported roles may be changed. The implementation also keeps at least one role per managed account and prevents removing Vendor while it owns products. Role grants can require a fresh login for new JWT claims.

SQL groups by date, status or role before returning counts. Filtering timestamps first limits the rows grouped. The list projection fetches roles with the page instead of calling Identity for each account. The ID tie-breaker keeps sorting deterministic. The vendor inventory query runs only for vendors. Account response DTOs omit password hashes, tokens and security stamps.

## 10. Verification results

- Release API build passed with zero warnings and errors after the dependency update.
- The repository had no existing automated test suite for the API or admin site. The new integration runner passed 30 HTTP checks on real SQL Server LocalDB. It uses test-only records and validates status codes and selected response fields. It covers missing tokens, non-Admin and revoked claims, disabled accounts, date ranges, combined filters, name sorting, paging, multiple roles, invalid requests, ownership, role changes, activation and deactivation.
- TypeScript, ESLint and the Next.js production build passed. The three dashboard routes are dynamic. Next ignored an unrelated lockfile outside the project.
- Headless Chrome rendered all four charts and exercised date selection, a delayed loading state, desktop and 375-pixel layout widths, empty search results, clear filters, user details, role tabs, vendor inventory, cancellation and confirmed deactivation, and recovery from a simulated 503. The test supplies a short-lived cookie directly. It does not test the sign-in form.
- The existing .github/workflows/ci.yml builds the API in Release and runs npm ci and npm run build for the site. The local npm ci dry run passed. Local verification used Windows and Node 22. The hosted Ubuntu and Node 24 workflow was not run. Mobile projects and workflow files were unchanged. These new LocalDB checks require Windows and do not run automatically in the existing workflow.

## 11. Concepts to practice

1. **Projection** means choosing the fields an API sends. Compare Account with ApplicationUser and identify what stays private.
2. **Deferred execution** means IQueryable describes a query until CountAsync or ToListAsync executes it. Follow how the same filters feed both the count and the list.
3. **Many-to-many relationships** explain why one user can appear in several role segments. Compare the role membership sum with the active plus inactive sum.
4. **Transactions** let the API check permissions and change related state as one operation. Think through two admins attempting to disable each other.
5. **Server and client components** have different jobs. The server reads credentials and fetches data. Only charts, role tabs and interactive controls need browser state.
6. **Integration testing** exercises real middleware, JWT verification, serialization and EF translation. Change a filter assertion locally to see which regression the check would catch.

## 12. Limits and follow-up

- There is no order, spending, activity history or user modification date in the existing schema. None are shown. Product prices use the stored number without guessing a currency.
- Trends count creation dates of rows still present. Hard deletions would change historical totals. Today is incomplete and should be interpreted accordingly.
- The development startup code in CommerceHub.Api/Program.cs grants Admin and Vendor to its configured test account. A restart can reassign those roles in Development. Review that seed before using permanent role management in a shared development environment.
- Consider an audit trail and stronger approval for administrator grants before wider rollout. Load-test simultaneous role changes and check SQL plans before adding indexes. Substring search and deep offset pagination can become expensive on large datasets.
- Add a Windows CI job for the LocalDB checks or port the fixture to a SQL Server service for Linux. The tests do not stress concurrent writes or perform a full accessibility audit.

## 13. Commands

Run in PowerShell from the repository root. Keep the existing local SQL Server, Identity and JWT configuration. The development profile expects the pre-existing test account described in Program.cs.

```powershell
dotnet restore CommerceHub.Api
dotnet build CommerceHub.Api -c Release --no-restore
dotnet run --project CommerceHub.Api --launch-profile http
```

In another terminal, use the existing admin-web/.env.local setting for COMMERCE_API_URL or set it for this session. On a fresh checkout run npm ci before starting the dev server.

```powershell
Set-Location admin-web
$env:COMMERCE_API_URL = "http://localhost:5119"
npm.cmd ci
npm.cmd run dev
```

Open /login on the local Next.js server, sign in as an Admin and open /dashboard. Use /dashboard/users to manage accounts. For verification, run the following from the repository root with the site dependencies installed. The production build needs access to Google Fonts.

```powershell
Push-Location admin-web
npx.cmd tsc --noEmit --incremental false
npm.cmd run lint
npm.cmd run build
Pop-Location
dotnet run --project CommerceHub.Checks -c Release
```

Optional browser run after building the site. Requires Windows LocalDB, Chrome and Node. Run from the repository root. The test starts its own loopback servers, so it does not need your application session.

```powershell
npm.cmd install --prefix "$env:TEMP\CommerceHubBrowserChecks" playwright-core
$env:NODE_PATH = "$env:TEMP\CommerceHubBrowserChecks\node_modules"
dotnet run --project CommerceHub.Checks -c Release -- --browser
```
