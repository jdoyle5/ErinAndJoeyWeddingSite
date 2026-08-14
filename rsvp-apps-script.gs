/**
 * Google Apps Script for Erin & Joey wedding RSVPs.
 *
 * VERSION: 2026-08-10-allow-dup-v4
 * Open the Web App URL in a browser — you should see "allow-dup-v4" in the JSON.
 * If you don't, you still need: Deploy → Manage deployments → pencil → New version → Deploy
 *
 * Each guest is saved as their own row.
 * Repeat submissions with the same name, email, or phone are allowed
 * and append additional rows.
 *
 * Sheet tab name: RSVPs
 * Header row (A1:H1):
 * Submitted At | Guest | Attendance | Dinner | Allergies | Esperanza Stay | Email | Phone
 *
 * Execute as: Me | Who has access: Anyone
 */

var SHEET_NAME = 'RSVPs';
var SCRIPT_VERSION = '2026-08-10-allow-dup-v4';

function getRsvpSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error(
      'No active spreadsheet. Open Apps Script from the Sheet via Extensions → Apps Script (not script.google.com alone).'
    );
  }
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    throw new Error('Sheet tab "' + SHEET_NAME + '" not found. Rename your tab to RSVPs.');
  }
  return sheet;
}

function parsePayload_(e) {
  if (e && e.postData && e.postData.contents) {
    try {
      return JSON.parse(e.postData.contents);
    } catch (err) {
      // fall through
    }
  }
  if (e && e.parameter) {
    return e.parameter;
  }
  return {};
}

function attendanceLabel_(value) {
  if (value === 'accept') return 'Accept';
  if (value === 'decline') return 'Decline';
  return value || '';
}

function dinnerLabel_(value) {
  var labels = {
    'prime-beef-filet': 'Prime Beef Filet',
    'braised-short-rib': 'Braised Short Rib',
    'pan-seared-totoaba': 'Pan Seared Totoaba'
  };
  return labels[value] || value || '';
}

function normalize_(value) {
  return String(value || '').toLowerCase().trim();
}

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  var locked = lock.tryLock(30000);

  try {
    var data = parsePayload_(e);
    var sheet = getRsvpSheet_();
    var submittedAt = new Date();
    var esperanzaStay = data.esperanzaStay || '';
    var email1 = data.email || '';
    var phone1 = data.phone || '';
    var email2 = data.email2 || '';
    var phone2 = data.phone2 || '';
    var anyoneAccepts = data.attend1 === 'accept' || data.attend2 === 'accept';

    if (anyoneAccepts && !normalize_(email1)) {
      return jsonOutput_({
        result: 'error',
        message: 'Email is required.'
      });
    }

    if (anyoneAccepts && data.guest2 && !normalize_(email2)) {
      return jsonOutput_({
        result: 'error',
        message: 'Guest 2 email is required.'
      });
    }

    var guests = [];

    if (data.guest1) {
      guests.push({
        name: data.guest1,
        attendance: attendanceLabel_(data.attend1),
        dinner: data.attend1 === 'accept' ? dinnerLabel_(data.dinner1) : '',
        allergies: data.attend1 === 'accept' ? (data.allergies1 || 'None') : '',
        email: anyoneAccepts ? email1 : '',
        phone: anyoneAccepts ? phone1 : ''
      });
    }

    if (data.guest2) {
      guests.push({
        name: data.guest2,
        attendance: attendanceLabel_(data.attend2),
        dinner: data.attend2 === 'accept' ? dinnerLabel_(data.dinner2) : '',
        allergies: data.attend2 === 'accept' ? (data.allergies2 || 'None') : '',
        email: anyoneAccepts ? email2 : '',
        phone: anyoneAccepts ? phone2 : ''
      });
    }

    if (!guests.length) {
      return jsonOutput_({
        result: 'error',
        message: 'No guest names were provided.'
      });
    }

    guests.forEach(function (guest) {
      sheet.appendRow([
        submittedAt,
        guest.name,
        guest.attendance,
        guest.dinner,
        guest.allergies,
        esperanzaStay,
        guest.email,
        guest.phone
      ]);
    });

    return jsonOutput_({
      result: 'success',
      rows: guests.length,
      version: SCRIPT_VERSION
    });
  } catch (err) {
    return jsonOutput_({
      result: 'error',
      message: String(err)
    });
  } finally {
    if (locked) lock.releaseLock();
  }
}

function doGet() {
  try {
    getRsvpSheet_();
    return jsonOutput_({
      result: 'ok',
      message: 'RSVP endpoint is live and can access the RSVPs sheet.',
      version: SCRIPT_VERSION
    });
  } catch (err) {
    return jsonOutput_({
      result: 'error',
      message: String(err),
      version: SCRIPT_VERSION
    });
  }
}
