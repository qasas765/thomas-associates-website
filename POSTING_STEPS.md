# How to post the updated Thomas Associates site (no command line)

Your website files already live on GitHub at: https://github.com/qasas765/thomas-associates-website (sign in as qasas765).
Today that repo holds only 3 files: index.html, logo.jpg and headshot.jpg. The new site has several pages and folders, so you upload the whole folder.

## A. Put the new files on GitHub
1. On your computer, find the file thomas-associates-site.zip and unzip it (Windows: right-click > Extract All. Mac/iPhone: double-click). You get a folder named thomas-associates-site.
2. Open https://github.com/qasas765/thomas-associates-website in your browser and sign in.
3. Click "Add file" (top right of the file list), then "Upload files".
4. Open the unzipped folder. Select EVERYTHING inside it (index.html, the about, contact, css, how-to-bid, images, js, privacy, safety, services folders, and the other files). Drag it all into the GitHub upload box. (Drag the contents, not the outer folder, so index.html sits at the top level.) Folders upload fine in a desktop browser. Wait until every file shows in the list.
5. Scroll down to "Commit changes". Type a message such as "Professional site update with contact form". Leave "Commit directly to the main branch" selected. Click "Commit changes".
6. Check the repo page: you should now see index.html plus the folders about, contact, css, images, and so on. The old index.html is replaced automatically. (The old logo.jpg and headshot.jpg at the top can stay. They are no longer used.)

## B. Make it go live (Vercel)
7. Go to https://vercel.com and sign in. Open your project for thomasassociatesllc.com. Click "Settings", then "Git".
8. If it says "Connected Git Repository: qasas765/thomas-associates-website", you are done with setup. Vercel starts a new deployment by itself within a minute of your commit. Click "Deployments" to watch it. When it says "Ready", the site is live. Open https://thomasassociatesllc.com/ and refresh.
9. If the Git section is empty or shows a different repo (the site was posted by hand before): click "Connect Git Repository", choose GitHub, pick thomas-associates-website, and Connect. Then go to "Deployments", click the three dots on the newest one, and choose "Redeploy" if nothing starts. Leave the settings alone: Framework "Other", no build command, output folder blank.
10. If you would rather start fresh: in Vercel click "Add New..." > "Project", pick "Import" next to thomas-associates-website, leave all settings as they are, click "Deploy". Then open the new project > Settings > Domains, add thomasassociatesllc.com and www.thomasassociatesllc.com. If the domain is still attached to the old project, remove it there first (old project > Settings > Domains > Remove), then add it to the new one. Your DNS stays on Vercel, so nothing else changes.
11. Alternative with no GitHub: in your Vercel project, upload the unzipped folder through the Vercel CLI or ask your son. The GitHub steps above are the easiest browser-only path.

## C. Turn on the contact form email (one time, about 2 minutes)
12. After the site is live, open https://thomasassociatesllc.com/contact/ and send ONE real test message to yourself (fill in your name, email and a short message, click Send message).
13. FormSubmit does not deliver that first message. It sends an activation email to darrell.thomas1962@icloud.com. Open your iCloud mail (check Junk too) and look for a message from FormSubmit with a button "Activate Form". Click it.
14. Send the test message again. It should now arrive in your iCloud inbox as "New inquiry from the Thomas Associates LLC website". From then on every message arrives. Add noreply@formsubmit.co to your iCloud contacts so it never lands in Junk.
15. Your iCloud address is not shown anywhere on the site. Visitors only see the form and your phone number, (309) 428-4140.
