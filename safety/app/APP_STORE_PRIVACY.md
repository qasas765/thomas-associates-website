# Apple privacy nutrition labels — Safety Management

Fill these in App Store Connect → the app → App Privacy. Answer for the **iOS app**, not for the marketing website. The public policy is:

https://thomasassociatesllc.com/privacy/safety-management/

The labels below match the app in this repo as of December 9, 2026. If you later add analytics, crash reporting, or a new field, answer the form again before you ship that version.

## Tracking

**No.** The app does not track people across other companies' apps or websites, and it does not share data with data brokers. Do not turn on tracking.

The website's Vercel visit counter is not part of the iOS or Android build.

## Data types to declare

For each type below: **used for App Functionality**, **linked to the user's identity**, **not used for tracking**.

| Data type | What it is in this app | Collected |
| --- | --- | --- |
| Contact Info → Email Address | The sign-in email | Yes |
| Contact Info → Name | Names the company types for employees, the inspector, and the safety manager | Yes, when the company enters them |
| Contact Info → Phone Number | Company phone and safety manager phone, if entered | Yes, optional |
| Contact Info → Physical Address | Company and site addresses, if entered | Yes, optional |
| User Content → Photos or Videos | Photos attached to a finding or incident, and the company logo | Yes, only when someone adds one |
| User Content → Other User Content | Inspection answers, notes, signatures, training dates, corrective actions, incident descriptions, chemical names, equipment | Yes |
| Identifiers → User ID | The account id created at sign-up | Yes |
| Sensitive Info → Health | Only if a company writes an injury into an incident note. The app does not read HealthKit or any health sensor. | Yes, as text the company chooses to type. Declare it so the label is not understating incident notes. |
| Health & Fitness (HealthKit) | Not used | No |
| Location | Not collected | No |
| Contacts (the phone's address book) | Not collected | No |
| Browsing History, Search History | Not collected | No |
| Financial Info, Purchases | The app does not sell anything | No |
| Diagnostics → Crash Data, Performance Data | No crash SDK is in the app | No, unless you later turn on a crash tool |
| Usage Data → Product Interaction | Not collected by the app | No |

"Linked to the user" is yes because the records sit in an account and a company. They are not anonymous.

## Purposes

Use **App Functionality** only. Do not check Analytics, Product Personalization, or Third-Party Advertising.

## Third parties

Supabase hosts the accounts, the database, and the photo files. In App Store Connect that is a service provider processing data for you, not a tracker. You do not need a separate "data broker" entry. You do need the privacy policy URL above, which names Supabase.

Password-reset email is sent by that same account system.

## Permissions the app asks for

| iOS prompt | When | Why |
| --- | --- | --- |
| Camera | The person taps Add photo | Attach a picture of a finding or incident |
| Photo library | They choose an existing picture instead of the camera | Same purpose |
| Notifications | They tap Turn on due-inspection reminders | A local reminder for an inspection that is due or overdue |

The exact sentences are in the iOS project's Info.plist (`NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSPhotoLibraryAddUsageDescription`).

## Account deletion

App Store rule 5.1.1(v) requires deletion inside the app. It is **Account → Delete account**. The person types DELETE. The app removes photos and SDS files for every company where that person is the only member, using their own sign-in. Then `safety.delete_my_account` removes the login and those company records. Companies that still have other people are left in place, and the person loses access.

## Kids

Not made for children. Age rating should not say the app is for kids. Incident notes can mention an injury; that is workplace recordkeeping, not a children's category.
