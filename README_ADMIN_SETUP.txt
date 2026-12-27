JADARA GOLDEN TRAVEL & TOURISM — ADMIN DASHBOARD V1
===================================================

Admin URL: https://jadaragolden.pages.dev/admin/
Public site: https://jadaragolden.pages.dev

WHAT THIS PACKAGE ADDS
----------------------
- Secure administrator login using individual email/password accounts.
- First-time Super Admin setup (restricted to jadaragolden@gmail.com by default).
- Roles: Super Admin, Manager, Staff and Read-only.
- One-time, 24-hour administrator invitation links.
- Optional authenticator-app two-factor authentication (TOTP).
- Dashboard overview, activity log, inquiries, bookings, customers and travel packages.
- Public website inquiries are also saved to D1 while the existing WhatsApp flow remains available.
- Cloudflare Pages Functions backend and security headers.

IMPORTANT: THE DATABASE TABLES HAVE ALREADY BEEN CREATED
--------------------------------------------------------
You confirmed that the Jadara D1 SQL query executed successfully. Do NOT run the migration SQL again. The migration file is included only for reference/version control.

BEFORE UPLOADING THE CODE: ADD TWO CLOUDFLARE SECRETS
----------------------------------------------------
In Cloudflare Dashboard:
1. Open Workers & Pages > jadaragolden > Settings.
2. Find Variables and Secrets (sometimes shown under Builds & deployments / Functions settings).
3. Add the following as encrypted Secrets for the Production environment.

A) BOOTSTRAP_SECRET
B) TOTP_ENCRYPTION_KEY

Generate a separate random value for each secret in Windows PowerShell. Run this block once, copy the output as BOOTSTRAP_SECRET, then run it again and copy the second output as TOTP_ENCRYPTION_KEY:

$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$b = New-Object byte[] 32
$rng.GetBytes($b)
[Convert]::ToBase64String($b)

The output is a private secret. Do not paste it into website files, GitHub, or public messages. TOTP_ENCRYPTION_KEY must be the Base64 output of exactly 32 random bytes.

Optional plain-text variable:
SETUP_ALLOWED_EMAIL = jadaragolden@gmail.com
(The application already uses this address by default if the variable is not set.)

UPLOAD TO YOUR EXISTING GITHUB REPOSITORY
-----------------------------------------
Extract this ZIP. Its contents are arranged for the ROOT of your existing jadara-golden-travel repository.

1. Replace the existing root files:
   - index.html
   - styles.css
   - script.js
2. Add these root items:
   - _headers
   - _redirects
   - functions/   (entire folder, including all subfolders)
   - admin/       (entire folder)
   - migrations/  (reference SQL only; do not execute it again)
3. Keep the Cloudflare Pages project settings as they are: production branch main, no build command, output directory root (/ or .).
4. Commit the changes to the main branch and wait for Cloudflare Pages deployment to succeed.

FIRST SUPER ADMIN SETUP
-----------------------
1. Open https://jadaragolden.pages.dev/admin/
2. The first-time setup form should appear while there are no administrator accounts.
3. Enter your name, jadaragolden@gmail.com, the BOOTSTRAP_SECRET value, and a strong password of at least 12 characters.
4. Submit the form. This creates the first Super Admin and signs you in.
5. After successful setup, remove BOOTSTRAP_SECRET from Cloudflare Production Secrets and redeploy. This is a one-time setup key and is no longer needed.

TWO-FACTOR AUTHENTICATION
-------------------------
After signing in, open Security > Set up two-factor authentication. Add the displayed secret to an authenticator app, then enter its current six-digit code. The secret is encrypted before it is stored in D1. Keep TOTP_ENCRYPTION_KEY configured; losing it will prevent verification of existing authenticator secrets.

INVITING STAFF
--------------
Open Administrators > Invite an administrator. Enter the person's email and role. Copy the generated invitation URL and send it privately. The invited person sets their own password; the link expires after 24 hours and can be used once. The application currently generates the invitation link but does not send email automatically.

ROLE PERMISSIONS
----------------
- Super Admin: full access, staff invitations and account activation/deactivation.
- Manager: manage inquiries, bookings and travel packages.
- Staff: manage inquiries and booking requests.
- Read-only: view records and dashboard statistics.

NOTES / CURRENT LIMITATIONS
---------------------------
- Booking records can be created in the admin dashboard. Website inquiry submissions are saved to D1 and continue opening WhatsApp.
- Customer records are currently created from website inquiries and can be viewed in the dashboard.
- Package management supports create, edit and delete in the admin dashboard.
- The package manager does not yet publish package cards onto the public website; that is a later integration step.
- Invitation emails are not sent automatically; the Super Admin shares the one-time URL.
- Use HTTPS (Cloudflare Pages provides it). Do not share administrator passwords or secret values.
