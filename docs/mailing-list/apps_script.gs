/* Ngahere Quest signups: paste into the Sheet's own script editor (Extensions > Apps Script),
   then Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
   Copy the web app URL into SIGNUP_URL in updates.html. The script is bound to the Sheet, so no Sheet id lives in the repo. */
function doPost(e) {
  var p = (e && e.parameter) || {};
  if (p.website) return out('ok');                       // honeypot: bots fill this in, people never see it
  var email = String(p.email || '').trim().toLowerCase();
  var name = String(p.name || '').trim().slice(0, 60);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return out('bad');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    var seen = sh.getLastRow() > 1 ? sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]).toLowerCase(); }) : [];
    if (seen.indexOf(email) < 0) sh.appendRow([Utilities.formatDate(new Date(), 'Pacific/Auckland', 'yyyy-MM-dd HH:mm'), email, name]);
  } finally { lock.releaseLock(); }
  return out('ok');
}
function out(s) { return ContentService.createTextOutput(s); }
