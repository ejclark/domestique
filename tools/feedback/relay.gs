/**
 * The feedback relay (ADR 0053): a Google Apps Script web app in the owner's own Google account. A rider's phone posts
 * one short line here, or a whole ride's at once; this files it as an issue on the public list. It exists so a rider needs no GitHub account and
 * the public page holds no secret. The GitHub token and the invite code live in this script's properties, never here.
 *
 * Setup, once (docs/feedback.md has the steps): paste this file into a new project at script.google.com, add the
 * script property GITHUB_TOKEN, deploy as a web app, then run `invite` to get the link to share.
 */
var REPO = 'ejclark/domestique';
var LABEL = 'feedback';
/** Notes taken in a day, from everyone together. */
var A_DAY = 20;
var LINE_MAX = 240;
/** The most comments in one ride's issue. */
var RIDE_MAX = 40;

function doPost(e) {
  var r;
  var m;
  try {
    m = JSON.parse(e.postData.contents);
  } catch (err) {
    m = null;
  }
  try {
    r = m ? take(m) : { ok: false, why: 'bad' };
  } catch (err) {
    console.error(String(err)); // under Executions in the script's editor; the phone keeps the note and tries again
    r = { ok: false, why: 'later' };
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

/** @param {{v: number, code: string, op: string, id: string, line?: string, lines?: string[], build?: string}} m lines: a whole ride's, one issue */
function take(m) {
  var props = PropertiesService.getScriptProperties();
  var code = props.getProperty('CODE');
  if (!code || m.code !== code) return { ok: false, why: 'code' };
  if (!/^[\w-]{8,64}$/.test(String(m.id))) return { ok: false, why: 'bad' };
  var lock = LockService.getScriptLock();
  lock.waitLock(15000); // one at a time, so a repeat is seen as one and the day's count holds
  try {
    if (m.op === 'back') return takeBack(m.id, props);
    if (m.op !== 'add') return { ok: false, why: 'bad' };
    var seen = props.getProperty('n:' + m.id);
    if (seen) return { ok: true, n: Number(seen) }; // the phone lost our answer and asked again
    var lines = (Array.isArray(m.lines) ? m.lines : [m.line]).map(tidy);
    var words = function (l) { return /[A-Za-z\u00c0-\uffff]{2}/.test(l); };
    if (!lines.length || lines.length > RIDE_MAX || !lines.every(words)) return { ok: false, why: 'bad' }; // all of it or none: a comment is never left out quietly
    var day = Utilities.formatDate(new Date(), 'America/Chicago', 'yyyy-MM-dd');
    var kept = String(props.getProperty('DAY') || '').split(' ');
    var count = kept[0] === day ? Number(kept[1]) : 0;
    if (count >= A_DAY) return { ok: false, why: 'full' };
    props.setProperty('DAY', day + ' ' + (count + 1)); // before the call, so one that times out after filing still counts
    var issue;
    try {
      issue = github('post', '/issues', { title: lines.length > 1 ? 'Ride feedback: ' + lines.length + ' comments' : 'Feedback: ' + lines[0].slice(0, 60), body: bodyOf(lines, m), labels: [LABEL] });
    } catch (err) {
      if (err.refused) props.setProperty('DAY', day + ' ' + count); // GitHub said no, so nothing was filed
      throw err;
    }
    props.setProperty('n:' + m.id, String(issue.number));
    return { ok: true, n: issue.number };
  } finally {
    lock.releaseLock();
  }
}

/** Only the phone that sent a note knows its id, so only it can take the note back. */
function takeBack(id, props) {
  var n = props.getProperty('n:' + id);
  if (!n) return { ok: false, why: 'bad' };
  github('patch', '/issues/' + n, { state: 'closed', state_reason: 'not_planned' });
  return { ok: true, n: Number(n) };
}

/** One plain line: no markup that could mention, link or hide anything on GitHub. */
function tidy(line) {
  return String(line || '').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029`<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, LINE_MAX);
}

/** The same shape GitHub's own forms give (.github/ISSUE_TEMPLATE, feedback.yml and ride.yml), so one reader fits both. */
function bodyOf(lines, m) {
  var ride = lines.length > 1;
  var words = ride ? lines.map(function (l, i) { return (i + 1) + '. ' + l; }).join('\n') : lines[0];
  var build = /^[\w.-]{1,20}$/.test(String(m.build)) ? m.build : 'unknown';
  return ['### ' + (ride ? 'What came up on the ride' : 'Your feedback'), '', '```text', words, '```', '', '### App version', '', build, '', 'Sent by a rider through the app. Not written by the account it is posted from.'].join('\n');
}

function github(method, path, payload) {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  var res = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + path, {
    method: method, contentType: 'application/json', payload: JSON.stringify(payload), muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (res.getResponseCode() >= 300) {
    var err = new Error('GitHub said ' + res.getResponseCode());
    err.refused = true;
    throw err;
  }
  return JSON.parse(res.getContentText());
}

/** Run this by hand after deploying: it prints the invite link. Run `newInvite` instead to make every old link stop working. */
function invite() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('GITHUB_TOKEN')) throw new Error('Add the script property GITHUB_TOKEN first.');
  if (!props.getProperty('CODE')) props.setProperty('CODE', Utilities.getUuid().replace(/-/g, '').slice(0, 16));
  var at = /\/s\/([\w-]+)\/exec/.exec(props.getProperty('URL') || ScriptApp.getService().getUrl() || '');
  if (!at) throw new Error('Deploy as a web app first. If you have, copy its address from Deploy, Manage deployments, into a script property named URL.');
  Logger.log('https://ejclark.github.io/domestique/ride.html#invite=' + at[1] + '.' + props.getProperty('CODE'));
}

function newInvite() {
  PropertiesService.getScriptProperties().deleteProperty('CODE');
  invite();
}
