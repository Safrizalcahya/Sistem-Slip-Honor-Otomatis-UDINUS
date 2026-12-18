/**
 * SISTEM SLIP HONOR OTOMATIS UDINUS
 * Google Apps Script Web App (READ-ONLY CONNECTOR)
 *
 * Cara Deploy:
 * 1. Buka https://script.google.com -> Proyek Baru -> salin kode ini ke Code.gs.
 * 2. Klik Deploy -> New deployment -> Web app.
 * 3. Execute as: Me | Who has access: Anyone within organization / Anyone.
 * 4. Salin URL Web App ke menu Integrasi Spreadsheet pada dashboard.
 */

const DEFAULT_SPREADSHEET_ID = '17B7ggHjdSErNOkt7cdJrGnW_kXbXJlRXM0L_KjzIIU8';

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const spreadsheetId = params.spreadsheetId || DEFAULT_SPREADSHEET_ID;
    const ss = SpreadsheetApp.openById(spreadsheetId);
    const sheets = ss.getSheets();

    const payloadSheets = sheets.map(function (sheet) {
      const lastRow = sheet.getLastRow();
      const lastCol = sheet.getLastColumn();
      let rawValues = [];
      let formattedValues = [];

      if (lastRow > 0 && lastCol > 0) {
        const range = sheet.getRange(1, 1, lastRow, lastCol);
        rawValues = range.getValues();
        formattedValues = range.getDisplayValues();
      }

      return {
        sheetId: sheet.getSheetId(),
        title: sheet.getName(),
        hidden: sheet.isSheetHidden(),
        rowCount: lastRow,
        columnCount: lastCol,
        rawValues: rawValues,
        formattedValues: formattedValues,
      };
    });

    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        readOnly: true,
        fetchedAt: new Date().toISOString(),
        spreadsheetId: spreadsheetId,
        spreadsheetTitle: ss.getName(),
        sheets: payloadSheets,
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({
        ok: false,
        error: err && err.message ? err.message : String(err),
      })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
