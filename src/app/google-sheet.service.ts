import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/**
 * Service responsible for creating a spreadsheet and writing rows to it using
 * the Google Sheets REST API.
 *
 * Uses the modern `inject()` API to obtain the `HttpClient` without a constructor.
 */
@Injectable({ providedIn: 'root' })
export class GoogleSheetsService {
  private readonly http = inject(HttpClient);

  /**
   * Export a 2D array of rows to a newly created spreadsheet.
   *
   * @param token OAuth2 access token with `https://www.googleapis.com/auth/spreadsheets` scope
   * @param rows 2D array of values where the first row can be treated as headers
   */
  async exportData(
    token: string,
    rows: any[][]
  ): Promise<{ spreadsheetId: string; url: string; created: any; updated: any }> {
    if (!token) {
      throw new Error('Missing access token. Please sign in first.');
    }

    const headers = new HttpHeaders({ Authorization: `Bearer ${token}` });

    try {
      const createResp: any = await firstValueFrom(
        this.http.post('https://sheets.googleapis.com/v4/spreadsheets', { properties: { title: `App Export - ${new Date().toISOString()}` } }, { headers })
      );

      const spreadsheetId = createResp?.spreadsheetId;
      if (!spreadsheetId) throw new Error('Failed to create spreadsheet');

      const updateResp: any = await firstValueFrom(
        this.http.put(
          `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1?valueInputOption=RAW`,
          { values: rows },
          { headers }
        )
      );

      const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}`;

      // Best-effort: attempt to open the spreadsheet in a new tab for user convenience
      try {
        window.open(url, '_blank');
      } catch (openErr) {
        console.warn('Could not open spreadsheet in new tab:', openErr);
      }

      return { spreadsheetId, url, created: createResp, updated: updateResp };
    } catch (err: any) {
      console.error('Export failed:', err);
      throw new Error(err?.error?.error?.message || err?.message || 'Failed to export to Google Sheets');
    }
  }
}