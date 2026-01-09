import { Component, inject } from '@angular/core';
import { GoogleSheetsService } from './google-sheet.service';
import { GoogleAuthService } from './google-auth.service';
import { environment } from '../environments/environment';
import { CommonModule } from '@angular/common';

/**
 * Root application component (standalone).
 *
 * - Uses modern Angular features: standalone components and `inject()` for DI.
 * - Template uses Angular structural directives (`*ngIf`, `*ngFor`).
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="app-container">
      <header class="dashboard-header">
        <div>
          <h1>Inventory Dashboard</h1>
          <p class="subtitle">Manage and sync your product data</p>
        </div>

        <button class="btn-primary" (click)="handleExport()" [disabled]="isExporting">
          <ng-container *ngIf="isExporting; else idle">
            <span class="spinner" aria-hidden="true"></span>
            Exporting...
          </ng-container>
          <ng-template #idle>Export to Google Sheets</ng-template>
        </button>
      </header>

      <div *ngIf="message" class="status-banner" [class.error]="message?.toLowerCase().includes('failed')">
        <p>{{ message }}</p>
        <a *ngIf="lastExportUrl" [href]="lastExportUrl" target="_blank" class="text-link">Open Spreadsheet &rarr;</a>
      </div>

      <div class="card">
        <div class="table-responsive">
          <table *ngIf="headers.length">
            <thead>
              <tr>
                <th *ngFor="let header of headers">{{ header }}</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let row of rows; let i = index; trackBy: trackByRow">
                <td *ngFor="let cell of row">{{ cell }}</td>
              </tr>
            </tbody>
          </table>
          <div *ngIf="!headers.length" class="p-4">No data available</div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { --primary: #2563eb; --bg: #f8fafc; --text: #1e293b; }
    .app-container { padding: 2rem; max-width: 1100px; margin: 0 auto; font-family: 'Inter', sans-serif; color: var(--text); }

    .dashboard-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 2rem; flex-wrap: wrap; gap: 1rem;
    }

    h1 { margin: 0; font-size: 1.5rem; font-weight: 700; }
    .subtitle { margin: 4px 0 0; color: #64748b; font-size: 0.9rem; }

    .btn-primary {
      background: var(--primary); color: white; border: none; padding: 12px 24px;
      border-radius: 8px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 8px;
    }
    .btn-primary:disabled { opacity: 0.7; cursor: not-allowed; }

    .status-banner {
      background: #dcfce7; border: 1px solid #bbf7d0; color: #166534;
      padding: 1rem; border-radius: 8px; margin-bottom: 1.5rem;
      display: flex; justify-content: space-between; align-items: center;
    }
    .status-banner.error { background: #fee2e2; border-color: #fecaca; color: #991b1b; }

    .card { background: white; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); overflow: hidden; }
    .table-responsive { overflow-x: auto; }

    table { width: 100%; border-collapse: collapse; min-width: 700px; }
    th { background: #f1f5f9; padding: 12px 16px; text-align: left; font-size: 0.75rem; text-transform: uppercase; color: #475569; }
    td { padding: 14px 16px; border-top: 1px solid #f1f5f9; font-size: 0.9rem; }
    tr:hover { background: #f8fafc; }

    @media (max-width: 640px) {
      .app-container { padding: 1rem; }
      .dashboard-header { flex-direction: column; align-items: stretch; }
      .btn-primary { justify-content: center; }
    }
  `]
})
export class AppComponent {
  // Use modern DI API instead of constructor injection
  private readonly sheetsService = inject(GoogleSheetsService);
  private readonly auth = inject(GoogleAuthService);

  /** Table data where the first row is the header */
  tableData = [
    ['Product ID', 'Product Name', 'Price', 'Stock Status'],
    ['101', 'Wireless Mouse', '$25.00', 'In Stock (150)'],
    ['102', 'Mechanical Keyboard', '$85.00', 'Low Stock (42)'],
    ['103', 'HD Monitor', '$199.00', 'Out of Stock'],
    ['104', 'USB-C Docking Station', '$120.00', 'In Stock (85)'],
    ['105', 'Noise Cancelling Buds', '$159.00', 'In Stock (210)'],
    ['106', 'Webcam 4K', '$89.00', 'Low Stock (15)'],
    ['107', 'External SSD 2TB', '$180.00', 'In Stock (60)'],
    ['108', 'Ergonomic Desk Chair', '$349.00', 'In Stock (12)'],
    ['109', 'RGB Gaming Mousepad', '$29.00', 'In Stock (500)'],
    ['110', 'Vertical Stand', '$35.00', 'In Stock (95)'],
    ['111', 'Microphone Arm', '$45.00', 'In Stock (30)'],
    ['112', 'Laptop Cooling Pad', '$39.00', 'Low Stock (8)'],
    ['113', 'Bluetooth Speaker', '$75.00', 'In Stock (120)']
  ];

  isExporting = false;
  message: string | null = null;
  lastExportUrl: string | null = null;

  /** Derived headers (first row) */
  get headers() {
    return this.tableData.length ? this.tableData[0] : [];
  }

  /** Derived rows (all but first row) */
  get rows() {
    return this.tableData.slice(1);
  }

  /** Track-by function for table rows */
  trackByRow(_index: number, _row: any[]) {
    return _index;
  }

  /**
   * Trigger export process: authenticate and push data to Google Sheets.
   */
  async handleExport() {
    this.isExporting = true;
    this.message = null;
    this.lastExportUrl = null;

    try {
      const token = await this.auth.login(environment.googleClientId);
      const result = await this.sheetsService.exportData(token, this.tableData);
      this.lastExportUrl = result?.url ?? null;
      this.message = '✅ Export Complete';
    } catch (err: any) {
      this.message = `❌ Export failed: ${err?.message ?? String(err)}`;
    } finally {
      this.isExporting = false;
    }
  }
}