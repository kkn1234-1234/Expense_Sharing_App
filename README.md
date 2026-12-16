<p align="center">
  <img src="frontend/public/icon-192.png" width="72" height="72" alt="">
</p>

<h1 align="center">TabMates</h1>
<p align="center">Split shared bills, see who owes whom, and keep personal spending private.</p>

<p align="center">
  <a href="docs/TabMates-walkthrough.mp4">Watch the 66-second demo</a> ·
  <a href="docs/TabMates-Guide.pdf">Setup and testing guide</a> ·
  <a href="#run-with-mysql-workbench">Run locally</a> ·
  <a href="docs/API.md">API reference</a>
</p>

![TabMates desktop dashboard showing monthly income, expenses, category breakdown, recent purchases and budget progress](docs/images/dashboard.png)

## One dinner, two bills

Four friends split a ₹1,200 dinner. Only three take the ₹300 cab home. In TabMates, each bill has its own payer and participants. **Jo pays ₹300 for dinner. The three riders each pay ₹400 in total.** Expand any name to check the calculation.

| Choose who shared the ride | Check outstanding balances | Track personal budgets |
| :---: | :---: | :---: |
| ![Ravi paid for the cab and Jo is excluded from the three equal shares](docs/images/split.png) | ![Friday dinner group showing four outstanding balances and repayment controls](docs/images/balances.png) | ![Monthly spending limits and remaining amounts across seven categories](docs/images/budgets.png) |

*Screenshots from the React app using fictional data. The mobile views show the Android web layout.*

**Shared groups** support guest invitations, weighted splits, chat, reminders and partial repayments. A recipient confirms the payment before the outstanding balance changes. TabMates records payments made elsewhere and never transfers funds.

**Personal accounts** support 32 home currencies, recurring bills, spending reports and savings goals. Group members cannot see your private transactions.

Built with [React and Vite](frontend/), [Spring Boot and Java 21](backend/), and [MySQL 8](backend/src/main/resources/schema.sql). The [Android web app](#android) uses the same backend.

## What to open

- **backend/** is the Java 21 Spring Boot Maven project. Open this directory as the backend workspace.
- **frontend/** is the React + Vite project with mobile install files and Playwright tests.
- **docs/** contains the guide, walkthrough, Workbench queries, API, review and deployment notes.
- **scripts/** contains the isolated Windows test runner. **deploy/** contains optional Docker deployment files.

## Run with MySQL Workbench

Double-click **Run-TabMates.cmd** in this folder. Keep the console open and visit [TabMates](http://127.0.0.1:5180) when Vite starts. If TabMates is already running, open that address directly. Stop the launcher with Ctrl+C before restarting.

Both services use the same existing MySQL 8 server. Workbench is the client for inspecting its tables. The server must be running, even when Workbench is closed.

| Setting | Value |
| --- | --- |
| Host | 127.0.0.1 |
| Port | 3306 |
| Schema | expense_sharing |
| Local MySQL user | root |
| Transport | TLS required |

The local password is in the ignored .local/workbench.key file on the configured computer. Keep that folder private. The ZIP excludes credentials. A fresh copy prompts for the password unless DB_PASSWORD is set. Do not use the MySQL login to sign in on the website. Use a dedicated restricted database user for deployment.

1. Open your local MySQL connection in Workbench and refresh **Schemas**.
2. Expand **expense_sharing → Tables**. The application runs [schema.sql](backend/src/main/resources/schema.sql) automatically. It only creates missing tables. The schema itself must already exist.
3. Run [Workbench.sql](docs/Workbench.sql) to inspect members, balances, transactions, budgets, goals and recurring bills. These queries do not change data.
4. If starting on another machine, install JDK 21, Maven 3.9, Windows PowerShell, Node 22+ and MySQL 8. Create the empty expense_sharing schema in Workbench. Run the launcher. The launcher rebuilds the Java and React app before starting it. For troubleshooting see .local/auth.log and .local/ledger.log.

## Separate VS Code terminals

Open the whole project folder. Pick the quick launcher above OR the two terminals below. Each terminal starts at the project root. Command Prompt and Windows PowerShell both work.

Terminal 1 starts both Spring Boot processes with the same JWT key. Keep it open.

```powershell
cd backend
.\run.cmd
```

After the ready message, use Terminal 2. Install dependencies on the first run or after a lockfile change.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Use http://127.0.0.1:5180/ and keep both windows open. To preview installation and offline help, replace the dev command with `npm.cmd run build` followed by `npm.cmd run preview`.

## Android

Use the production preview (the quick launcher does this) and Chrome USB port forwarding from device port 5180 to 127.0.0.1:5180. Visit http://localhost:5180/ on the phone. For remote use, serve the app and its API over trusted HTTPS. Use the browser’s home-screen installation menu when available. The PWA needs the server for data and authentication. Its service worker only caches offline help.

For disposable demo data only on trusted Wi-Fi, keep the backend running and use `npm.cmd run phone` from frontend after npm ci. Select the private Wi-Fi address and visit the printed http://address:5181/ link on your phone. This exposes the app and API over unencrypted HTTP until stopped. Use USB or HTTPS for private data. Read the PDF for detailed steps.

## Share an expense

Open **Groups → New group**. Enter a name and a comma-separated list of friends. You are included automatically. Guest names must be unique. Groups keep the organizer’s currency and support up to 30 people.

1. **Add bill** lets you choose who paid and who participated. Use 1 share each or assign more shares to someone who owes a larger portion. A payer can pay on behalf of others without participating.
2. **Balances** shows each pair’s open amount. Expand a name under Everyone’s share to see the bills behind the number. The group ledger stays separate from personal accounts.
3. **People** lets the organizer issue a private code for each guest. The guest signs in, opens **Groups → Join with code**, and claims the existing guest entry. Each code expires after seven days, works once and is invalidated by a replacement. Share it privately with the intended guest. Members can see the entire group history and chat.
4. **Remind** creates an in-app reminder. The recipient sees it after joining and signing in. **Chat** refreshes every eight seconds while visible. Group notices refresh every twenty seconds.
5. **Settle up** supports partial repayments. A debtor reports an external payment and the recipient confirms or declines it. The recipient can also record money already received. Organizers represent unlinked guests. No funds are transferred by this application.
6. **History** preserves bills and repayments. Organizers or authors can void incorrect bills and re-enter them. Confirmed payments remain in the ledger.
7. The browser-only quick splitter is separate. Use Groups to retain shared balances. For a local demonstration use two separate browser profiles at the same address. A localhost address is only accessible on the host machine.

## Try it

1. Click **New here? Create account** and register with your name, email and a new app password.
2. Choose **Add account** and enter your opening balance. Saved entries are tied to your signed-in account.
3. Add income or expenses. Open an entry to edit or delete it. Accounts with linked records cannot be removed. Move those entries to another account first.
4. Change months with the arrows. Dashboard balance includes opening balances and recorded entries through the selected month. Accounts shows balances through today. Daily spending shows the current month through today. Monthly shows six months.
5. Set one limit per expense category per month. Goals track manually allocated savings and do not withdraw money from accounts.
6. Add weekly, monthly or yearly bills. The bell includes overdue bills and the next seven days. Mark paid posts one expense today and advances one occurrence. It never initiates a bank payment. Calendar opens a Google Calendar draft with the title, date and recurrence for you to save. In-app notices do not send background emails.
7. Search and filter Transactions, then export the visible month as CSV. Reports offers a print view and a balance estimate after one payment per upcoming or overdue bill. Use the browser print dialog to save PDF.

## Eight tools to try

| Where | What to do |
| --- | --- |
| Dashboard → Split a bill | Add up to 20 people. Give someone two shares for a double portion. Rounding distributes leftover cents across the largest remainders. Copy the breakdown, then review your own portion before saving. Split participants are temporary. This does not collect payments or track reimbursements. |
| Dashboard → Plan to payday | Choose the next payday and an amount to keep untouched. See the daily spending estimate after all pending bills through the day before payday. Overdue occurrences count too. |
| Plan to payday → What if | Enter a possible purchase. Compare the remaining daily amount with and without the purchase, without changing records. |
| Transaction → Enter a foreign receipt | Choose a source currency and enter the actual rate as home currency per unit. Only the converted value is saved. A Frankfurter reference rate loads automatically where available. You can override it with a card or receipt rate. Only currency codes are sent to the rate provider. |
| Transaction → Save | A matching name, date, account, amount and transaction type trigger a duplicate confirmation. This is a client-side warning. |
| Reports → Spending calendar | Choose a month, then tap any day to see individual purchases and open them for editing. |
| Reports → Price watch | Review increased charges with the same description, category and account, approximately a week, month or year apart. Matches are estimates across the full history. |
| Goals → Target date | Set a date to see how much to save each week based on the remaining balance and weeks. Update the saved amount as you go. |

Use one home currency per member. The app supports amounts up to two decimal places. A new member can pick one of 32 home currencies. International date formatting uses the browser locale and calendar days use the member's time zone.

## Verify

Run the Windows test script from the project root with powershell.exe -NoProfile -File .\scripts\verify.ps1. It builds the frontend and backend and expects Chrome. Set JAVA_HOME to JDK 21.

- Run `./scripts/verify.ps1` for an isolated MySQL 8 server on port 33318 using the same schema file. The script uses MYSQL_BIN if provided. The tests use API ports 18181 and 18182, plus UI port 4173. The script shuts down its temporary server and cleans up its disposable test data.
- The Playwright suite covers the browser, persistence across login, isolation, JWT rejection, role checks, input validation, payment idempotency, monthly rollover, budget constraints, CSV download, group invitations, access control, partial repayments, concurrent confirmations, group chat and dinner splits. Screenshots go to frontend/test-results.

## Architecture

React and Vite call two independently started Spring Boot processes through same-origin routes. They share one Maven artifact, selected by the service property. Auth runs on 8281 and signs eight-hour JWTs. Ledger runs on 8282 and verifies ownership from the signed subject. Spring Data JPA uses MySQL in the main configuration. Recharts renders graphs. No external analytics or bank credentials are used.

See [API and data model](docs/API.md), [deployment](docs/DEPLOYMENT.md) and [review guide](docs/REVIEW.md).
