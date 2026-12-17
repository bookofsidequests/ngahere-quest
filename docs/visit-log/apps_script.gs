/* Ngahere Quest visit log: paste into the Sheet's own script editor (Extensions > Apps Script),
   then Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
   Copy the web app URL into N.VISIT_URL near the top of js/game.js. Use a NEW Sheet, not the signups one.
   It stores only: date, time (Pacific/Auckland), a random anonymous device id, the game version and touch or mouse. No names, emails or saves. */
function doPost(e) {
  var p = (e && e.parameter) || {};
  var id = String(p.id || '').replace(/[^0-9a-f]/gi, '').slice(0, 32);
  if (id.length < 8) return out('bad');
  var v = String(p.v || '').replace(/[^0-9]/g, '').slice(0, 12);
  var m = p.m === 'touch' ? 'touch' : 'mouse';
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sh.getLastRow() === 0) sh.appendRow(['Date', 'Time', 'Device id', 'Version', 'Input']);
    var now = new Date();
    sh.appendRow([Utilities.formatDate(now, 'Pacific/Auckland', 'yyyy-MM-dd'), Utilities.formatDate(now, 'Pacific/Auckland', 'HH:mm'), id, v, m]);
  } finally { lock.releaseLock(); }
  return out('ok');
}
function out(s) { return ContentService.createTextOutput(s); }
