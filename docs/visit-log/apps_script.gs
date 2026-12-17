/* Ngahere Quest visit log: paste into the Sheet's own script editor (Extensions > Apps Script),
   then Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
   ("Anyone" only means anyone can SEND a visit to the web address, which the players' browsers have to do. Nobody can read the Sheet or any rows through it.)
   Copy the web app URL into N.VISIT_URL near the top of js/game.js. Use a NEW Sheet, not the signups one.
   It stores only: date, time (Pacific/Auckland), a random anonymous device id, the game version and touch or mouse. No names, emails or saves.
   Protection: the same device id is only logged once every 20 minutes, and at most 2000 rows are added per day. After changing this file, Deploy > Manage deployments > edit > New version. */
var MIN_GAP_SECONDS = 20 * 60, DAILY_CAP = 2000;

function doPost(e) {
  var p = (e && e.parameter) || {};
  var id = String(p.id || '').replace(/[^0-9a-f]/gi, '').slice(0, 32);
  if (id.length < 8) return out('bad');
  var v = String(p.v || '').replace(/[^0-9]/g, '').slice(0, 12);
  var m = p.m === 'touch' ? 'touch' : 'mouse';
  var cache = CacheService.getScriptCache(), key = 'v' + id;
  if (cache.get(key)) return out('repeat');                       // this device was logged in the last 20 minutes
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var now = new Date(), today = Utilities.formatDate(now, 'Pacific/Auckland', 'yyyy-MM-dd');
    var props = PropertiesService.getScriptProperties(), day = props.getProperty('day'), n = Number(props.getProperty('n')) || 0;
    if (day !== today) { day = today; n = 0; }
    if (n >= DAILY_CAP) return out('full');                       // enough rows for today
    var sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sh.getLastRow() === 0) sh.appendRow(['Date', 'Time', 'Device id', 'Version', 'Input']);
    sh.appendRow([today, Utilities.formatDate(now, 'Pacific/Auckland', 'HH:mm'), id, v, m]);
    cache.put(key, '1', MIN_GAP_SECONDS);
    props.setProperties({ day: day, n: String(n + 1) });
  } finally { lock.releaseLock(); }
  return out('ok');
}
function out(s) { return ContentService.createTextOutput(s); }

/* Checks: open the web app address in a browser and it says the log is running (doGet). In the editor, pick testVisit and press Run to add a test row
   (it also asks you to authorise the script the first time). If neither works, look at Executions in the left menu of the Apps Script editor for errors. */
function doGet() { return out('Ngahere Quest visit log is running.'); }
function testVisit() { doPost({ parameter: { id: 'abcdef0123456789', v: '0', m: 'mouse' } }); }
