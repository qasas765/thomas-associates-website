# Putting Safety Management in the App Store and on Google Play

This is the list of what is still yours to do. The app project is already in this folder. You do not need to write the screens. You do need an Apple membership, a signing certificate, screenshots, and the cloud keys from `README.md`.

The app name on the store is **Safety Management**. The seller is **Thomas Associates LLC**. The bundle id placeholder is `com.thomasassociatesllc.safetymanagement`. Change it before you upload only if Apple says that id is already taken, and change it in `capacitor.config.json` and both native projects together.

Do this only after `README.md` is done and you have signed in, created two companies, and seen that they cannot see each other.

## What you are allowed to charge

Apple's rule **3.1.3(c)** (and the matching Google Play rule for business software sold outside the store) lets you invoice companies yourself for a multi-company service like this. Safety Management does not sell a subscription inside the app, and it should stay that way. Send the company an invoice. Do not add an in-app purchase unless you want Apple to take a commission and review that purchase flow.

The sign-in screen already says the app does not sell subscriptions. Leave that sentence in. Reviewers look for it.

## 1. Apple Developer Program, as a company

Enroll as an **organization**, not as an individual. The seller name on the App Store will be the legal entity, which is what you want: Thomas Associates LLC.

Cost: **$99 USD per year** (Apple shows the local price at checkout). It renews every year. If it lapses, the app stops being available for download.

You need:

1. A **D-U-N-S number** for Thomas Associates LLC. It is a free nine-digit business id from Dun & Bradstreet. Look it up or request it from Apple's enrollment page: [developer.apple.com/support/D-U-N-S](https://developer.apple.com/support/D-U-N-S/). Apple's help says to allow **up to 5 business days** to receive the number, then **up to 2 business days** before Apple can see it. Use the legal name and the headquarters address, not a trade name.
2. The legal authority to sign for the LLC (you, as the owner).
3. A work email on your domain, such as an address at thomasassociatesllc.com. A free Gmail address is a common reason enrollment stalls.
4. The public website, which you already have.

Start at [developer.apple.com/programs/enroll](https://developer.apple.com/programs/enroll/). Apple may ask for formation papers and may phone a second person to confirm you can bind the company. That review is separate from the D-U-N-S wait. Plan on it taking longer than a single afternoon.

Do not enroll the company as an individual "Darrell Thomas" and hope to rename it later. Transferring an app between accounts is a separate, slow process.

## 2. Google Play, if you want Android in the same launch

Cost: **$25 USD once**, paid to Google when you create the Play Console account. Google also asks for a government id and a payment card in the same legal name. If the names do not match, Google can keep the fee. Details: [play.google.com/console/signup](https://play.google.com/console/signup).

Create the account for Thomas Associates LLC if Google's form allows an organization. Complete identity verification before you upload.

## 3. How to build the iOS app

Apple will only accept an app that was signed on their system. Signing needs either a Mac with Xcode, or a cloud Mac.

### Option A — a Mac you control

1. Install Xcode from the Mac App Store (free, large).
2. On the Mac, install Node.js 22 or newer. This project uses Capacitor 8, which runs on Node 22. Capacitor 9 needs Node 24, so do not upgrade the Capacitor packages unless you also upgrade Node.
3. Copy this project to the Mac. In Terminal:

```bash
cd safety/app
npm install
npm run cap:sync
npm run cap:open:ios
```

4. Xcode opens. Select the App target. **Signing & Capabilities**: Team = Thomas Associates LLC. Bundle Identifier = `com.thomasassociatesllc.safetymanagement`. Let Xcode create the signing certificate.
5. Plug in an iPhone, pick it as the run destination, and press Run. Confirm the camera prompt, a photo, a PDF, and an offline inspection.
6. **Product → Archive**, then **Distribute App → App Store Connect → Upload**.

`npm run cap:sync` copies the web files into the iOS and Android projects. Run it again any time `js/config.js` or the screens change, before you archive.

### Option B — no Mac, use Codemagic

Codemagic rents a Mac in the cloud and can upload to TestFlight.

Prices checked against Codemagic's pricing page in December 2026: an individual account includes **500 free Mac minutes a month** on an M2 machine, then **$0.095 a minute**. A team account pays for every minute (no free 500) at the same rate, plus **$49 a month** for each extra build that runs at the same time. One iOS build of this app is often on the order of 10–20 minutes. The free minutes are enough to ship a few builds a month for a single person. Confirm the current numbers at [codemagic.io/pricing](https://codemagic.io/pricing) before you turn on billing.

Ionic Appflow used to be the other common choice for Capacitor. Ionic stopped selling new Appflow subscriptions in February 2025. Do not start a new account there.

What you still must do in Codemagic, even though the code is here:

1. Create an Apple **Distribution** certificate and an **App Store** provisioning profile for `com.thomasassociatesllc.safetymanagement` (Codemagic can help generate these once the Apple account is approved).
2. Create an App Store Connect API key (Users and Access → Integrations → App Store Connect API) so the build can upload. Store the `.p8` file in Codemagic's encrypted settings, not in git.
3. Point Codemagic at this repo, working directory `safety/app`, and a build script of:

```bash
npm install
npm run cap:sync
```

Then Codemagic's iOS signing step archives `ios/App/App.xcworkspace`.

Android on Codemagic uses a Linux builder (**$0.045 a minute** on the same price list, and the free minutes do not cover Linux). You can also build Android on any computer, including a Windows PC. See section 6.

## 4. App Store Connect fields

Create the app at [appstoreconnect.apple.com](https://appstoreconnect.apple.com) after the membership is approved.

| Field | What to enter |
| --- | --- |
| Name | Safety Management |
| Subtitle | Inspections, training, and actions |
| Bundle ID | com.thomasassociatesllc.safetymanagement |
| SKU | safetymanagement |
| Primary language | English (U.S.) |
| Category | Business |
| Price | Free (you invoice the company yourself) |
| Privacy Policy URL | https://thomasassociatesllc.com/privacy/safety-management/ |
| Support URL | https://thomasassociatesllc.com/contact/ |
| Marketing URL | https://thomasassociatesllc.com/safety/ |
| Copyright | 2026 Thomas Associates LLC |
| Age rating | Answer the questionnaire honestly. No unrestricted web, no gambling, no user-to-user chat. Workplace incident notes can mention an injury. That usually lands in a 4+ or similar workplace category, not Kids. |
| App Privacy | Use `APP_STORE_PRIVACY.md` and click through the form. |
| Sign-in information for review | A demo company you create for the reviewer, plus the password. Put it in App Review Information. Do not use a customer's real data. |
| Notes for review | See the paragraph below. |

Suggested note for the reviewer:

> Safety Management is a business app that companies license from Thomas Associates LLC and pay for by invoice, under guideline 3.1.3(c). The app does not offer in-app purchases. Sign in with the account in this form. It is an admin of an empty demo company. You can create an inspection, attach a photo, download a PDF, and use Account → Delete account to remove the login. Records are stored per company. A second company cannot see the first.

Export compliance: the iOS project sets **ITSAppUsesNonExemptEncryption** to false because the app only uses ordinary HTTPS. When App Store Connect asks, answer that you do not use non-exempt encryption. You are not applying for a special export license.

## 5. Screenshots and TestFlight

You need screenshots from a real device or the Xcode simulator, in Apple's required sizes. For a current iPhone that is the 6.7-inch and 6.5-inch (or whatever App Store Connect lists on the day you submit — the form shows the exact pixels). Take at least three:

1. The dashboard of a company that has a real (not lorem) inspection in progress, with the company name visible. Do not submit a screenshot that says "Your Company" in every field if you can fill a sample company **that you delete before customers join**. Do not put a real client's data in the screenshots.
2. An inspection with Pass / Fail and the reference line visible.
3. A PDF or a photo attached to a finding.

iPad screenshots are required only if you turn iPad on. The project runs on iPhone and iPad. If you support iPad, add a 13-inch iPad set too.

**TestFlight** (App Store Connect → TestFlight) is how you install the build on your own phone before review. Upload the archive, wait for processing (often 10–30 minutes, sometimes a few hours), add yourself as an internal tester, and install from the TestFlight app. External testers require a short Beta App Review.

When the build is on TestFlight and you have walked through sign-in, an offline inspection, a photo, a PDF, and account deletion on a phone, submit for review. Review is commonly about a day and sometimes several days. If they reject it, the message in Resolution Center is the thing to answer. Do not ship a new binary that removes account deletion or the privacy link.

## 6. Google Play

After `npm run cap:sync`, the Android project is `safety/app/android`.

On a computer with Android Studio:

1. Open that `android` folder.
2. Build → Generate Signed Bundle / APK → **Android App Bundle**.
3. Create a keystore and store the password somewhere safe. If you lose it you cannot update the app.
4. Upload the `.aab` in Play Console. Complete the data-safety form with the same answers as `APP_STORE_PRIVACY.md`. Content rating: business / workplace tool. Privacy policy URL: the same Safety Management policy.

The first production release goes through a review. A closed testing track is the safer first upload.

## 7. Checklist before you press Submit

- [ ] `js/config.js` has the Safety Management project URL and the anon key, and the service_role key is nowhere in the project.
- [ ] Email confirmation and password reset work to a real inbox.
- [ ] Two companies cannot see each other (you tried).
- [ ] Account → Delete account works (you tried on a throwaway user).
- [ ] Privacy policy URL opens on a phone without signing in.
- [ ] Camera, photo library, and notification sentences match what the app does.
- [ ] Screenshots do not show a customer's private incident.
- [ ] The reviewer account and password are in App Review Information, and that account is an admin of a company.
- [ ] You are enrolled as Thomas Associates LLC, not as a personal developer name, if the seller line should read the LLC.
