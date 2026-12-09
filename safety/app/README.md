# Safety Management — cloud setup

Safety Management is the inspection and training app in this folder. Each company is its own tenant. This file is the setup for the database. The App Store and Google Play steps are in `SUBMISSION.md`.

Use a **separate Supabase project** for this app. The website already has a Supabase project for the contact-form lead list (`public.leads`). Safety records do not belong in that database. A separate project keeps company inspections, photos, and logins away from the public website, and a mistake in one place cannot expose the other. The SQL below also uses its own schema, named `safety`, so it does not touch `public.leads` if you ever run it in the same project by mistake.

The app is written to use only the **anon key** (Supabase also calls this the publishable key). That key is allowed in the app. The **service_role** key must never be put in `js/config.js`, in the iOS or Android project, or in git.

## Cost

Supabase's Free plan is enough to try the app. Free projects can pause after about a week with little use, which would make the app fail for a customer. Before you sell this to a company, use the Pro plan (from $25 a month as of late 2026, including one small database). Check the current price at [supabase.com/pricing](https://supabase.com/pricing).

## 1. Create the project

1. Sign in at [supabase.com](https://supabase.com) with an account Thomas Associates LLC controls.
2. New project. Name it Safety Management. Pick a region close to your customers (for example the United States). Save the database password in a password manager. You will not paste it into the app.
3. Wait until the project finishes starting.

## 2. Run the migration

1. In the project, open **SQL Editor → New query**.
2. Open this file on your computer and copy the whole thing:

   `supabase/safety/migrations/20261209140000_safety_management.sql`

3. Paste it into the SQL editor and run it. It should finish without an error.
4. You should see a schema named `safety` with tables `companies`, `members`, `invites`, and `entries`, and a private storage bucket named `safety-files`.

Do not run `safety/app/test/sql/00_local_stub.sql` on the hosted project. That file is only for a local database that does not already have Supabase's auth tables.

## 3. Expose the schema

The app talks to the `safety` schema, not `public`.

1. **Project Settings → Data API** (on older dashboards this is **API → Exposed schemas**).
2. Add `safety` to the list of exposed schemas. Leave `public` as it is.
3. Save.

## 4. Turn on email sign-in

1. **Authentication → Sign In / Providers → Email**. Leave Email enabled.
2. For the first real customers, turn **Confirm email** on and set up custom SMTP (Authentication → Emails) so reset messages come from your own address. Supabase's built-in mail is only for trying things out and is easy to hit the limit on.
3. **Authentication → URL configuration**. Set Site URL to `https://thomasassociatesllc.com/safety/app/`.
4. Add these redirect URLs:
   - `https://thomasassociatesllc.com/safety/app/`
   - `https://thomasassociatesllc.com/safety/app/#/recovery`
   - `capacitor://localhost`
   - `http://localhost`
   - `https://localhost`

## 5. Put the anon key in the app

1. **Project Settings → Data API**. Copy the Project URL and the **anon** key. Do not copy the service_role key.
2. Edit `safety/app/js/config.js`:

```js
window.SM_CONFIG = {
  supabaseUrl: "https://YOUR-PROJECT.supabase.co",
  supabaseAnonKey: "YOUR-ANON-KEY"
};
```

3. Deploy the website as you usually do (push to the branch Vercel builds). The key is public by design. The database rules, not the key, decide who can read a row.
4. Rebuild the iOS and Android apps after this change (`SUBMISSION.md`). The installed app has a copy of this file baked in.

Until both values are filled in, the page at `/safety/app/` still opens and stores records only in that browser. It does not create accounts. A new company still starts with empty lists and zero counts.

## 6. Check it yourself

1. Open `https://thomasassociatesllc.com/safety/app/` (or the page on your computer).
2. Create an account with a real email you can open. Sign in.
3. Start a company. The dashboard counts should be 0 and the lists should be empty. Nothing is preloaded.
4. In a private window, create a second account and a second company. Add a site in the first company. The second account must not see it.
5. As the first admin, open Company and invite the second email as a viewer. That person should see the records and should not be able to change them.
6. Turn on airplane mode, complete an inspection, turn the network back on, and confirm the inspection appears after "Synced".
7. Add a photo to a finding. Download the PDF.
8. Open Account, type DELETE, and delete the test account. Signing in again should fail, and a company that only that person belonged to should be gone.

## What the database enforces

- A person only receives rows for companies they belong to.
- Viewers cannot write. Inspectors can edit records. Admins can invite, change roles, and delete the company.
- Writes go through database functions that reject a change when someone else saved that same record first. The app keeps the server copy and lets the person put theirs back.
- Photos and SDS files live in the private `safety-files` bucket. The path starts with the company id, and storage rules check membership.
- Delete account removes the login. Companies where that person is the only member are deleted. The app removes that company's photos and SDS files through the Storage API first, then the database function removes the rows. The database does not delete `storage.objects` directly, because hosted Supabase rejects that.

## If you already ran the first migration

Hosted Supabase returns HTTP 403, "Direct deletion from storage tables is not allowed," from Delete account and Delete company. Run this second file in the SQL editor the same way as the first. It only replaces those two functions:

`supabase/safety/migrations/20261209180000_delete_without_storage_sql.sql`

Then deploy the app that calls the Storage API before those functions. It is safe to run the file more than once.

## If account deletion fails after you run the SQL

Supabase occasionally adds a new auth table. If Delete account returns an error, open the SQL editor, look at the message, and delete the matching rows for that user from the new `auth` table before `auth.users`, or send the error to whoever maintains the app. Do not "fix" it by putting the service_role key in the app.
