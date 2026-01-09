import { Injectable } from '@angular/core';

declare const google: any;

/**
 * Lightweight wrapper around the Google Identity Services (GSI) library.
 *
 * Responsibilities:
 * - Ensure the GSI script is loaded (single-shot promise)
 * - Request an access token with the required scopes
 */
@Injectable({ providedIn: 'root' })
export class GoogleAuthService {
  private gsiLoadPromise: Promise<void> | null = null;

  /**
   * Ensure the Google Identity Services client is available on `globalThis.google.accounts.oauth2`.
   * Uses a short polling approach to detect initialization.
   */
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

  /**
   * Request an OAuth2 access token for the given client ID.
   * Resolves with the raw access token string on success.
   */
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
