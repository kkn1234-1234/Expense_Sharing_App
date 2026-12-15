# API and relational model

Use JSON. Public registration and login return token, name, email, admin, currency and zone. Registration optionally accepts currency (an uppercase three-letter code from the selector) and zone (IANA identifier). Defaults are INR and Asia/Kolkata. A Goal can include an optional date in YYYY-MM-DD format. Protected calls require Authorization with Bearer followed by a space and the token. This client stores the session in sessionStorage. Signing out clears the browser token. Existing tokens remain valid until expiration.

| Method | Route | Request and response |
| --- | --- | --- |
| POST | /api/auth/register | name, email, password. Creates a regular member and returns a session |
| POST | /api/auth/login | email, password. Returns a session |
| GET | /api/auth/stats | Admin only. Returns members count |
| GET | /api/items | Array of the signed-in member's items |
| POST | /api/items | New item. Returns saved item with id and version |
| PUT | /api/items/{id} | Full item with current version and same kind. Returns updated item |
| DELETE | /api/items/{id} | Empty success response. Accounts with linked entries are protected |
| POST | /api/items/{id}/pay?version=0 | Use the reminder's current version. Returns the posted Expense. Reload items for the advanced due date |
| GET | /health | Direct service readiness check |

Success uses HTTP 200. Invalid entries, duplicates, inaccessible records and stale updates return 400. Missing or invalid JWTs return 401. The administrator endpoint returns 403 to regular members. Email addresses are trimmed and lowercased. Passwords must contain at least eight characters and fit 72 UTF-8 bytes.

## Example records

Create the Account first. Replace ACCOUNT_UUID with its returned id.

```json
[
 {"kind":"Account","label":"Cash","amount":500},
 {"kind":"Income","label":"Consulting","amount":2500,"date":"2026-12-01","category":"Freelance","account":"ACCOUNT_UUID"},
 {"kind":"Expense","label":"Lunch","amount":125.50,"date":"2026-12-02","category":"Food & Dining","account":"ACCOUNT_UUID"},
 {"kind":"Budget","label":"Transport","amount":800,"date":"2026-12-01","category":"Transport"},
 {"kind":"Goal","label":"Trip","amount":20000,"saved":1500},
 {"kind":"Reminder","label":"Wi-Fi","amount":999,"date":"2026-12-31","account":"ACCOUNT_UUID","category":"Bills","cadence":"Monthly"}
]
```

Send each object separately. Cadence is Weekly, Monthly or Yearly. Expense categories are Food & Dining, Transport, Shopping, Bills, Entertainment, Health, Housing, Travel and Other. Income categories are Salary, Freelance, Investments and Other. Only opening balances may be zero or negative. Dates are ISO calendar dates.

## Tables

Spring SQL initialization creates missing tables from backend/src/main/resources/schema.sql. Hibernate validates the mappings. MySQL enforces membership, same-owner account links and unique monthly budgets. The API verifies account type and JWT ownership.

| Table | Columns and constraints |
| --- | --- |
| member | id UUID string primary key, email unique required, name, hash BCrypt, admin boolean |
| member_region | member_id primary key referencing member.id, currency CHAR(3), zone VARCHAR(80). Members without a row retain INR and India Standard Time. |
| item | id UUID string primary key, owner_id indexed member id, version BIGINT, kind, label, category, account linked Account UUID, date DATE, amount and saved DECIMAL(15,2), cadence, anchor integer, budget_key |
| item unique index | owner_id plus budget_key. Only budgets populate the month-category key |

The anchor preserves the original day after a short month. Paying a reminder and advancing its date share a transaction. Version checks reject repeated submissions. Currency sums use integer paise in the client and BigDecimal in Java.

To promote a verified registered account, an authorized database operator can run the following against the authentication database, substituting the actual email. Sign out and back in. Admin access only exposes a member count.

```sql
UPDATE member SET admin = TRUE WHERE email = 'verified@example.org';
```

## Group API

The ledger service checks JWT membership on every group read and mutation. Only the organizer can add guests or manage invitations. Group identifiers and person identifiers are separate UUIDs. All money in these endpoints uses integer hundredths of the group currency. A share of ₹300 is represented by 30000. The API checks the sum and participant membership. Every state change locks the group row before checking its current balance.

| Route | Operation |
| --- | --- |
| GET /api/groups | List linked groups with title, currency and notices |
| POST /api/groups | Create with title and optional names array |
| POST /api/groups/join | Claim an unlinked guest with code |
| GET /api/groups/{id} | Read me, owner, people, events and pairwise debts |
| POST /api/groups/{id}/person | Add guest using title |
| POST /api/groups/{id}/invite or /revoke | Supply person ID to rotate or cancel a guest code |
| POST /api/groups/{id}/expense | body, date, sender (payer ID), cents and shares mapping person IDs to hundredths |
| POST /api/groups/{id}/payment | sender (debtor), recipient (creditor), cents |
| POST /api/groups/{id}/reminder | sender (debtor), recipient (creditor) identifying the open debt |
| POST /api/groups/{id}/confirm, /reject, /dismiss or /void | Supply event ID in the event field |
| POST /api/groups/{id}/chat | Supply body up to 1000 characters |
| GET /api/auth/google | Public client configuration, empty when disabled |
| POST /api/auth/google | Exchange code and verifier for a signed-in session |

sharing_group stores owner and currency. group_person maps persistent nicknames to optional members, with invitation digests and expiry. group_event stores bills, repayments, chat and reminders with current status and author. group_share stores individual amounts for each expense. google_identity maps Google subject identifiers to members. No personal ledger entries are exposed to the group.
