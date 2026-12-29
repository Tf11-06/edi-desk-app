# Setting up Google Sheets

Google Sheets is optional: Excel and CSV downloads work without it. Turning it on is a one-time setup in a Google Cloud project, done once by whoever runs a copy of EDI Desk. The people using the app don't do any of this; they click **Connect Google** in Settings.

It takes about 20 minutes. You'll end up with four values for the app's settings file: a client ID, a client secret, an API key and a project number. No key files are downloaded or stored.

## What the app asks Google for

Only non-sensitive permissions, so the app can be published for everyone with no Google review:

- `openid`, `email`, `profile`: who is signing in.
- `drive.file`: only the spreadsheets the app creates, or that the person picks in Google's own file picker. The app can't see or list anything else in anyone's Drive.

Choosing an existing spreadsheet uses the **Google Picker**: Google's file chooser, which opens over the app. Picking a file there is what gives the app access to that one file.

## Before you start

- A Google account that can create Google Cloud projects.
- The web address the app runs at, for example `https://edi.example.com`, or `http://localhost:3417` for local testing. Below, this is called **your app address**.

## 1. Create a project

1. Go to <https://console.cloud.google.com/projectcreate>.
2. Name it `EDI Desk` and click **Create**.
3. Make sure the new project is selected in the project picker at the top of the page.
4. Open <https://console.cloud.google.com/home/dashboard> and copy the **Project number**. This is your app ID for the file picker.

## 2. Turn on the two Google APIs

1. Open <https://console.cloud.google.com/apis/library/sheets.googleapis.com> and click **Enable**.
2. Open <https://console.cloud.google.com/apis/library/picker.googleapis.com> and click **Enable**.

## 3. Set up the consent screen

This is the screen people see the first time they connect Google.

1. Open <https://console.cloud.google.com/auth/overview> and click **Get started**.
2. **App name:** `EDI Desk`. **User support email:** your email.
3. **Audience:** choose **External**, unless everyone who will use it is in your own Google Workspace (then **Internal**).
4. **Contact information:** your email. Agree to the policy and click **Create**.
5. Open **Data access**, click **Add or remove scopes**, tick `.../auth/drive.file` ("See, edit, create and delete only the specific Google Drive files you use with this app"), click **Update**, then **Save**.
6. Open **Branding** and add your homepage, privacy policy and terms of service links.
7. Open **Audience** and click **Publish app**. Because every permission above is non-sensitive, it goes straight to **In production** with no review. (For a quick local trial you can stay in **Testing** and add yourself as a test user, but Google signs testers out every 7 days.)

## 4. Create the client ID and secret

1. Open <https://console.cloud.google.com/auth/clients> and click **Create client**.
2. **Application type:** Web application. **Name:** `EDI Desk`.
3. Under **Authorized JavaScript origins**, add your app address.
4. Under **Authorized redirect URIs**, add your app address followed by `/api/auth/callback/google`, for example `https://edi.example.com/api/auth/callback/google`.
5. Click **Create**. Copy the **Client ID** and **Client secret** shown.

Treat the client secret like a password: don't email it or paste it into chat.

## 5. Create the API key for the file picker

1. Open <https://console.cloud.google.com/apis/credentials>, click **Create credentials**, then **API key**.
2. Click the new key to edit it. Under **Application restrictions**, choose **Websites** and add your app address followed by `/*`.
3. Under **API restrictions**, choose **Restrict key** and select only **Google Picker API**.
4. Click **Save** and copy the key.

This key is visible in the browser by design (Google's picker needs it there). The restrictions above mean it only works for the picker, and only on your app address.

## 6. Add them to the app

In the app's settings file (`.env.local`, or your server's environment variables), set the following. `BETTER_AUTH_URL` must be your app address exactly, because Google's redirect is built from it.

```
BETTER_AUTH_URL=<your app address>
GOOGLE_CLIENT_ID=<your client ID>
GOOGLE_CLIENT_SECRET=<your client secret>
NEXT_PUBLIC_GOOGLE_ENABLED=true
NEXT_PUBLIC_GOOGLE_API_KEY=<your API key>
NEXT_PUBLIC_GOOGLE_APP_ID=<your project number>
```

Rebuild and restart the app (`pnpm build && pnpm start`; locally, restart `pnpm dev`). The rebuild matters: the `NEXT_PUBLIC_` values are baked into the pages when they're built.

Then in **Settings → Google Sheets**, **Connect Google** works. After connecting, each person can either:

- **Choose an existing spreadsheet** with the file picker. Rows go into it, in a tab per document type, and their other tabs are left alone.
- Leave it, and a new spreadsheet is created in their Drive the first time they send.

## If something goes wrong

- **"redirect_uri_mismatch":** the redirect URI in step 4 doesn't exactly match your app address. Check `https` vs `http`, and that there's no trailing slash.
- **"Access blocked" or "access_denied":** the app is in **Testing** (step 3.7) and you aren't a test user, or, with an Internal audience, the person isn't in your Workspace.
- **The file picker doesn't open, or says the API key is invalid:** check the key's website restriction matches your app address, and that the Google Picker API is enabled (step 2).
- **"That spreadsheet can't be reached":** it was deleted, or picked with a different Google account. Choose it again, or start a new one.
- **Sends stop working after a while:** someone removed the app's access in their Google account. They reconnect from Settings.
