# Tradeframe — Netlify + MongoDB Atlas (free-tier edition)

This is a separate edition of your React trading journal. It uses **MongoDB Atlas Free (M0)** for the journal and Netlify for hosting, serverless functions, Identity and screenshot storage. It does not require Netlify Database or a PostgreSQL migration.

Start a **new personal GitHub repository and new Netlify project** for this edition so that your other projects stay intact. Your new journal starts empty. You can copy an existing journal through the built-in JSON backup importer.

The MongoDB Free cluster has a 0.5 GB storage limit. Netlify Functions, hosting, Identity and Blobs are subject to your account’s free-tier availability and quotas. Check both dashboards for usage. Do not enable paid upgrades or automatic charging if you want to keep costs at zero.

## 1. Create a free MongoDB Atlas cluster

1. Open [MongoDB Atlas](https://cloud.mongodb.com/) and sign up or sign in.
2. Create a project called **Tradeframe**. Create a database deployment using the **Free** tier (also called M0). If Mumbai is available on the Free tier, you can choose it, or pick a nearby available region. Confirm that the price is zero. Skip paid backups or other optional paid features.
3. In the cluster connection wizard, or under **Security → Database Access**, create a database user. Choose a dedicated username such as `tradeframe_app` and a strong, unique random password. The database user is separate from your Atlas login.
4. Give the user the built-in **readWrite** role scoped to the database named `tradeframe`. In the Database Access settings, edit the user if the wizard granted broader privileges. Avoid Atlas admin or access to all databases. Restrict the user to this cluster if Atlas offers that option.
5. Under **Security → Network Access** (or the IP access list in the connection wizard), grant access to the addresses from which the Netlify functions will connect. Netlify's ordinary serverless functions use changing outbound addresses. A fixed allowlist is preferable when available. On the free tier, the practical option may be **Allow access from anywhere** (`0.0.0.0/0`). This allows network connections from any IP and increases exposure. Use a separate project, a dedicated restricted database user, TLS and strong credentials. Never disable TLS or publish the connection string. Remove this access if you stop using the deployment.
6. In the cluster view choose **Connect → Drivers → Node.js**. Copy the supplied connection string. Replace its password placeholder with the dedicated database user's password. If the password contains reserved URL characters such as @, : or /, percent-encode those characters in the password portion. A long randomly generated alphanumeric password is simpler to enter. Use the cluster address Atlas provided.

Example format only (do not copy these sample values as credentials)

```text
mongodb+srv://tradeframe_app:YOUR_PASSWORD@YOUR_CLUSTER.mongodb.net/?retryWrites=true&w=majority
```

Keep the connection string private. You will paste it directly into a server-side Netlify environment variable. You do not need to create collections manually. The service creates indexes on the first authenticated request and automatically uses the database named `tradeframe`.

## 2. Upload the new source to GitHub

1. Extract the ZIP to a new folder on your PC.
2. Open [Create a new repository](https://github.com/new). Use your **personal GitHub account**, choose `trade-journal-mongo` or another new name and set visibility to **Private**. Leave Add README off and create the repository.
3. In the empty repository, click **uploading an existing file**. Open the extracted folder in File Explorer. Press Ctrl+A to select its contents and drag the selected files and folders into GitHub. Commit the upload.
4. In the root of the repository, check that `package.json`, `package-lock.json`, `netlify.toml`, `index.html`, and the folders `src`, `public`, `server`, `netlify`, `tests` and `vendor` are visible. Include the dotfiles such as `.gitignore`.

Do not upload the ZIP itself. Do not commit a real `.env` file, your connection string, screenshot backups or trade records. This edition has no `netlify/database` folder. If you choose to replace an older repository later, remove the old SQL migration directory as well as updating the files. A fresh repository avoids stale build settings and leaves earlier projects untouched.

## 3. Deploy the website on Netlify

1. Sign in at [Netlify](https://app.netlify.com/). Stay on your Free plan if it provides the required services.
2. Choose **Add new project → Import an existing project**. Connect GitHub and select the new repository. Use the main branch.
3. The included `netlify.toml` sets the following values. Leave the base directory empty.

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Functions directory | `netlify/functions` |
| Node.js | 22 |

4. Before deployment (or under **Project configuration → Environment variables** afterwards), add these two variables:

| Key | Value |
| --- | --- |
| `MONGODB_URI` | Your complete Atlas Drivers connection string, including the real password |
| `TRADEFRAME_OWNER_EMAIL` | The email address you will use to sign in |

If scope or context selectors appear, make the variables available to **Functions** and the **Production** context. Mark the MongoDB URI secret if the option appears. Do not add a VITE_ prefix. Never paste the secret into GitHub or share it in a screenshot. You can keep all scopes if your plan does not provide scope selection.

5. Deploy. If variables were added after deployment, trigger a fresh production deploy in **Deploys**. Check the log for a successful build and the two functions, `journal` and `photo`. There is no Netlify Database initialization in this edition. Leave Netlify Database disabled.

## 4. Invite yourself

1. Open the new Netlify project's **Identity** area and select **Enable Identity**.
2. Go to **Identity → Registration → Registration preferences → Configure**, choose **Invite only** and save. Do this before sending the invitation.
3. In **Identity → Users**, invite the exact address used in `TRADEFRAME_OWNER_EMAIL`.
4. Open the invitation from your inbox. Confirm it opens your new production site over HTTPS. Choose a unique password of at least 12 characters. Use **Forgot password?** for future password resets.
5. Bookmark the production URL shown on the project's overview. Open the same URL on your phone and PC. Sign in with the same invited account on each device.

Visitors can see the sign-in screen. Both journal APIs check your Netlify Identity session and the owner email on the server. Your records are tied to the Identity user ID. Export a backup before changing accounts. Deleting and recreating the Identity user can disconnect you from the old records.

## 5. Copy your current journal

1. Open your existing Tradeframe journal. Wait for the latest changes to save. In **Journal settings → Backups**, choose **Back up**. If you have the original local version, choose **Back up** in its settings on the same browser and device where you saved the trades.
2. Keep the downloaded JSON file somewhere private. It includes the current trades, checklist data and screenshots. A CSV export omits screenshots. Prior revisions and unsent drafts stay with the old journal.
3. In the new Netlify journal choose **Import backup** or **Journal settings → Backups → Import backup**. Select the JSON file. Compare the trade, checklist and screenshot counts before confirming.
4. Choose **Import journal**. If there are already trades in the new journal, back it up first. **Replace cloud journal** replaces the active Netlify data on all connected devices. It does not merge two journals.
5. Stay online until you see **Saved to cloud**. On your phone, reopen the Netlify URL, sign in and compare a trade's P&L, R result, notes and screenshots with the original. Keep the old journal and JSON backup until you have verified the copy.

## Everyday use

- **My Checklist** opens first. Record the 4H and 1H fair value gaps, price location, lower-timeframe structure and the 65 EMA. Use the lower-timeframe FVG and 8/21 EMA options to record entry support. The displayed bias summarizes your selections. The app has no live market feed.
- **Trade Journal** keeps your entries, stops, targets, exits, net P&L, review notes and charts. Paste a screenshot into the trade form on desktop or choose an image on your phone. PNG, JPEG and WebP images can be up to 5 MiB each.
- **Dashboard** and **Analytics** summarize saved trades. Open a journal entry for its risk and reward figures and review prompts.
- Wait for **Saved to cloud** before switching devices. The app checks for updates when the tab becomes active and about every 30 seconds while visible. Close an edit form before expecting another device's changes to appear.
- If two devices edit the same revision, choose **Download my copy** first. Then choose **Load cloud journal** and review the local draft under **Recent saves**. This prevents an older edit from silently replacing a newer one.
- Use **Journal settings → Recent saves** to review and restore earlier versions. Storage keeps the current revision and up to 20 earlier saves. Several checklist changes can use several revisions. Keep regular private JSON backups for longer retention.

## Privacy and storage

Journal records live in MongoDB Atlas in compressed snapshots. The collection retains up to 21 snapshot bodies (one current plus twenty prior saves). Very small revision records are kept after their bodies are removed to protect cross-device writes. Screenshot images remain in private Netlify Blobs under the authenticated user's ID. Deleting a trade leaves its image objects in storage so earlier saves can still show them. Incomplete multi-part uploads are held in MongoDB and automatically cleared by its TTL index after about one day. The app creates collections and indexes when the owner first opens the journal.

Free Atlas clusters may be paused after 30 days without activity. Resume the cluster in the Atlas dashboard if this happens. Neither service promises unlimited or permanent free storage. Export regular private JSON backups.

Pending edits may be saved locally in the browser for recovery. Use trusted devices, sign out when finished and keep exported JSON files private. Browser drafts and downloaded backups are not encrypted by this app. No hosting provider or browser can promise permanent retention.

## Troubleshooting

| What you see | What to check |
| --- | --- |
| No invitation arrives | Verify the email under Identity → Users and check spam. Request a new invitation if the link expired. |
| Owner or setup error | Compare the invited email with the Functions environment variable and redeploy after changes. |
| Login works but the journal does not open | Use the production URL. Confirm both functions deployed, the Atlas cluster is running, the database user has readWrite access to tradeframe, the connection string is correct and the network access list permits Netlify. Check the function logs and both account quotas. |
| Save pending | Stay on the page, check the connection and choose Retry. Download a backup before closing if possible. |
| Previously saved trades are missing | Check the site URL and account. A new Netlify project begins empty. Import the JSON backup once. |
| The import counts look wrong | Cancel the import. Confirm that you exported JSON from the browser or account holding your latest trades. |

## Developer checks

Use a current Node.js 22 release, at least 22.14, and npm. From the repository root run

```sh
npm ci
npm run check
```

The checks run the automated tests and build the Vite client. The cloud tests use a BSON-backed in-memory test double by default. To run the identical suite against a real MongoDB server, start a disposable MongoDB instance, then set the test URI to that instance before running the checks.

PowerShell example

```powershell
$env:MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017'
npm run check
```

With the test URI set, the tests create and remove an isolated randomly named test database and exercise the real MongoDB server using the Node driver. Identity and Blob storage are simulated in both modes. Without a test URI, the tests verify app logic, BSON serialization and unique-index conflict handling with the test double, but cannot verify server behavior. Never point the tests at a production cluster. Real MongoDB testing and actual Atlas connectivity, Netlify invitation email and cloud synchronization still need verification. The preparation environment could not start a local MongoDB server.

`npm run dev` serves the React interface alone. For local work with Functions, use Netlify CLI's `netlify dev` with a separate development project. Copy `.env.example` to `.env` for local configuration and use a separate local or development database and Blob store. Keep actual user data out of tests.

## Netlify documentation

- [Deploy functions](https://docs.netlify.com/build/functions/get-started/)
- [Enable Identity](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/get-started/)
- [Set registration and send invitations](https://docs.netlify.com/manage/security/secure-access-to-sites/identity/registration-login/)
- [Netlify credit-based plans](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/)
- [Atlas Free cluster](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/)
- [Atlas database connection](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/)
- [Atlas IP access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/)
- [Netlify network connectivity](https://docs.netlify.com/manage/security/private-connectivity/)

