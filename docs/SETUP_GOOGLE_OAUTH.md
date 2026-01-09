# Setup: Google OAuth + Sheets Export (Step-by-step)

This document explains how to create and configure a Google OAuth client (Web application), update this project to use it, and test the Google Sheets export flow.

---

## 1) Create / Recreate OAuth Client in Google Cloud Console ✅
1. Go to https://console.cloud.google.com and select your project (create one if needed).
2. Enable the Sheets API (APIs & Services → Library → **Google Sheets API** → **Enable**).
3. Configure the OAuth consent screen (APIs & Services → OAuth consent screen):
   - Choose **External** for public apps or **Internal** for GSuite orgs.
   - Fill **App name**, **Support email**, **Developer contact email**, and save.
   - If you keep the app in **Testing**, add **Test users** (e.g., `vishwajitj777@gmail.com`).
4. Create an OAuth Client ID (APIs & Services → Credentials → Create Credentials → **OAuth client ID**):
   - Application type: **Web application**
   - Add **Authorized JavaScript origins** (e.g., `http://localhost:4200` for local dev)
   - Add **Authorized redirect URIs** if your flow requires them (not required for token-only flow)
   - Create and copy the **Client ID** (string ending with `.apps.googleusercontent.com`).

Notes:
- If you get `deleted_client`, it means the client ID used previously was deleted — use the new one.
- If you get `invalid_client`, verify you copied the correct client type (Web application) and origins.

---

## 2) Add client ID to the project (safe local config) ⚙️
- File: `src/environments/environment.ts` (dev)
- File: `src/environments/environment.prod.ts` (prod)

Example change:

```ts
export const environment = {
  production: false,
  googleClientId: 'YOUR_CLIENT_ID.apps.googleusercontent.com'
};
```

Important: Do NOT commit client secrets or tokens. The client ID is fine, but keep private credentials out of source control when applicable.

---

## 3) How this project uses the Client ID
- `src/app/app.component.ts` reads `environment.googleClientId` and calls `GoogleAuthService.login(clientId)`.
- `GoogleAuthService` loads the Google Identity Services (GSI) script if needed and requests an access token.
- `GoogleSheetsService` receives a bearer token and calls the Sheets REST API to create a spreadsheet and append values.

---

## 4) Test the flow locally 🧪
1. Start the dev server:
   - npm start
2. Open: `http://localhost:4200`
3. Click **Export Table to Google Sheets** and sign in when prompted.
4. Expected: A new Google Sheet opens containing the example data.

Troubleshooting:
- Error: `Google Identity Services not loaded` — ensure `src/index.html` contains:
  ```html
  <script src="https://accounts.google.com/gsi/client" async defer></script>
  ```
  The app also dynamically injects this script if missing.
- Error: `deleted_client` — recreate credentials and update `googleClientId`.
- Error: `invalid_client` or `401` — verify Origins and that you used a **Web application** client ID.
- Still failing? Check the browser console network/XHR responses for more details.

---

## 5) Optional improvements and security tips 💡
- Add a UI spinner or status messages while waiting for GSI or export completion.
- Add unit tests for `GoogleAuthService` and `GoogleSheetsService` (mock networking).
- For production, consider storing the client ID in an environment injection (CI/CD secret manager) or configuration service.

---

## 6) Useful commands
- TypeScript check: `npx tsc -p tsconfig.app.json`
- Start dev server: `npm start`
- Run tests: `npm test`

---

## Project file references (current source)

Below are the relevant files from this repository to help you verify or copy/paste during setup.

### `src/index.html`
```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Angular Sheets Export</title>
  <base href="/">
  <script src="https://apis.google.com/js/api.js"></script>
</head>
<body>
  <app-root></app-root>
</body>
</html>
```

### `src/main.ts`
```ts
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, {
  providers: [provideHttpClient()]
});
```

### `src/environments/environment.ts` (dev)
```ts
export const environment = {
  production: false,
  // Replace with your OAuth 2.0 Web application client ID
  googleClientId: '803986051680-cktmj2hukep4mb76864ar3u140s390pf.apps.googleusercontent.com'
};
```

### `src/environments/environment.prod.ts` (prod)
```ts
export const environment = {
  production: true,
  // Replace with your OAuth 2.0 Web application client ID
  googleClientId: '803986051680-cktmj2hukep4mb76864ar3u140s390pf.apps.googleusercontent.com'
};
```

### `src/app/app.component.ts`
```ts
import { Component } from '@angular/core';
import { GoogleSheetsService } from './google-sheet.service';
import { GoogleAuthService } from './google-auth.service';
import { environment } from '../environments/environment';

@Component({
  selector: 'app-root',
  template: `
    <div style="padding: 20px; font-family: sans-serif;">
      <h2>Data Export Tool</h2>
      <button (click)="handleExport()" style="padding: 10px 20px; cursor: pointer;">
        Export Table to Google Sheets
      </button>
    </div>
  `
})
export class AppComponent {
  // Example Data
  tableData = [
    ['Product ID', 'Product Name', 'Price', 'Stock'],
    ['101', 'Wireless Mouse', '$25.00', '150'],
    ['102', 'Mechanical Keyboard', '$85.00', '42'],
    ['103', 'HD Monitor', '$199.00', '12']
  ];

  constructor(private sheetsService: GoogleSheetsService, private auth: GoogleAuthService) {}

  async handleExport() {
    try {
      const token = await this.auth.login(environment.googleClientId);
      await this.sheetsService.exportData(token, this.tableData);
      alert('✅ Data exported and opened in a new tab');
    } catch (err: any) {
      alert(`❌ Export failed: ${err?.message || err}`);
    }
  }
}
```

### `src/app/google-auth.service.ts`
```ts
import { Injectable } from '@angular/core';

declare const google: any;

@Injectable({ providedIn: 'root' })
export class GoogleAuthService {
  private gsiLoadPromise: Promise<void> | null = null;

  private ensureGsiLoaded(timeout = 5000): Promise<void> {
    if ((globalThis as any).google?.accounts?.oauth2) {
      return Promise.resolve();
    }
    if (this.gsiLoadPromise) return this.gsiLoadPromise;

    this.gsiLoadPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]') as HTMLScriptElement | null;
      const start = Date.now();
      const waitForOauth2 = () => {
        if ((globalThis as any).google?.accounts?.oauth2) {
          resolve();
          return;
        }
        if (Date.now() - start > timeout) {
          reject(new Error('Timed out waiting for Google Identity Services to initialize'));
          return;
        }
        setTimeout(waitForOauth2, 50);
      };

      if (existing) {
        existing.addEventListener('load', () => waitForOauth2());
        existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity Services script')));
        // Start waiting immediately in case script was already loading
        waitForOauth2();
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => waitForOauth2();
      script.onerror = () => reject(new Error('Failed to load Google Identity Services script'));
      document.head.appendChild(script);
    });

    return this.gsiLoadPromise;
  }

  async login(clientId: string): Promise<string> {
    try {
      await this.ensureGsiLoaded();
    } catch (err: any) {
      return Promise.reject(new Error('Google Identity Services failed to load: ' + (err?.message || err)));
    }

    return new Promise((resolve, reject) => {
      const tokenClient = (globalThis as any).google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'https://www.googleapis.com/auth/spreadsheets',
        callback: (response: any) => {
          if (response?.access_token) {
            resolve(response.access_token);
          } else if (response?.error) {
            reject(new Error(response.error));
          } else {
            reject(new Error('No access token returned'));
          }
        }
      });

      try {
        tokenClient.requestAccessToken();
      } catch (err) {
        reject(err);
      }
    });
  }
}
```

### `src/app/google-sheet.service.ts`
```ts
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { lastValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class GoogleSheetsService {
  constructor(private http: HttpClient) {}

  async exportData(token: string, rows: any[][]) {
    if (!token) {
      throw new Error('Missing access token. Please sign in first.');
    }

    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });

    try {
      const createResp: any = await lastValueFrom(
        this.http.post('https://sheets.googleapis.com/v4/spreadsheets', { properties: { title: `App Export - ${new Date().toISOString()}` } }, { headers })
      );

      const spreadsheetId = createResp?.spreadsheetId;
      if (!spreadsheetId) throw new Error('Failed to create spreadsheet');

      await lastValueFrom(
        this.http.put(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1?valueInputOption=RAW`,
          { values: rows },
          { headers }
        )
      );

      window.open(`https://docs.google.com/spreadsheets/d/${spreadsheetId}`, '_blank');
    } catch (err: any) {
      console.error('Export failed:', err);
      throw new Error(err?.error?.error?.message || err?.message || 'Failed to export to Google Sheets');
    }
  }
}
```

### `package.json` (relevant parts)
```json
{
  "name": "google-sheet",
  "scripts": {
    "start": "ng serve",
    "build": "ng build",
    "test": "ng test"
  },
  "dependencies": {
    "@angular/core": "^21.0.0",
    "@angular/platform-browser": "^21.0.0",
    "rxjs": "~7.8.0"
  }
}
```

---

If you want, I can:
- Add a checklist or script to automate adding the client ID to `environment` files,
- Add UI messages for more actionable error text (e.g., `deleted_client` guidance), or
- Walk you step-by-step through creating the credentials in the Cloud Console.

Tell me which of these you'd like next.