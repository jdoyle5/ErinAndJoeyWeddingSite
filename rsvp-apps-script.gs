/**
 * Google Apps Script for Erin & Joey wedding RSVPs.
 *
 * VERSION: 2026-08-10-contact-v3
 * Open the Web App URL in a browser — you should see "contact-v3" in the JSON.
 * If you don't, you still need: Deploy → Manage deployments → pencil → New version → Deploy
 *
 * Each guest is saved as their own row.
 * Duplicate submissions are blocked if the same email, phone, OR guest name
 * already appears in the sheet.
 *
 * Sheet tab name: RSVPs
 * Header row (A1:H1):
 * Submitted At | Guest | Attendance | Dinner | Allergies | Esperanza Stay | Email | Phone
 *
 * Execute as: Me | Who has access: Anyone
 */

var SHEET_NAME = 'RSVPs';
var SCRIPT_VERSION = '2026-08-10-contact-v3';
var COL_GUEST = 2; // B
var COL_EMAIL = 7; // G
var COL_PHONE = 8; // H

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
    'pan-seared-totoaba': 'Pan-Seared Totoaba'
  };
  return labels[value] || value || '';
}

function normalize_(value) {
  return String(value || '').toLowerCase().trim();
}

function normalizePhone_(value) {
  var digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.charAt(0) === '1') {
    digits = digits.substring(1);
  }
  return digits;
}

function findDuplicate_(sheet, emails, phones, guestNames) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  var emailSet = {};
  (emails || []).forEach(function (email) {
    var n = normalize_(email);
    if (n) emailSet[n] = true;
  });

  var phoneSet = {};
  (phones || []).forEach(function (phone) {
    var n = normalizePhone_(phone);
    if (n && n.length >= 10) phoneSet[n] = true;
  });

  var guestSet = {};
  (guestNames || []).forEach(function (name) {
    var n = normalize_(name);
    if (n) guestSet[n] = true;
  });

  var values = sheet.getRange(2, 1, lastRow, 8).getDisplayValues();
  for (var i = 0; i < values.length; i++) {
    var existingGuest = normalize_(values[i][COL_GUEST - 1]);
    var existingEmail = normalize_(values[i][COL_EMAIL - 1]);
    var existingPhone = normalizePhone_(values[i][COL_PHONE - 1]);

    if (existingEmail && emailSet[existingEmail]) {
      return 'An RSVP has already been received for this email address.';
    }
    if (existingPhone && existingPhone.length >= 10 && phoneSet[existingPhone]) {
      return 'An RSVP has already been received for this phone number.';
    }
    if (existingGuest && guestSet[existingGuest]) {
      return 'An RSVP has already been received for guest "' + values[i][COL_GUEST - 1] + '".';
    }
  }
  return null;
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

    var duplicateMessage = findDuplicate_(
      sheet,
      guests.map(function (g) { return g.email; }),
      guests.map(function (g) { return g.phone; }),
      guests.map(function (g) { return g.name; })
    );
    if (duplicateMessage) {
      return jsonOutput_({
        result: 'error',
        code: 'duplicate',
        message: duplicateMessage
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
