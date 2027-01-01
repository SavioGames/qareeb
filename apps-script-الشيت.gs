/**
 * قريب — تسجيل طلبات العملاء في Google Sheet وحفظ إيصال التحويل في Google Drive
 *
 * خطوات التركيب / التحديث:
 * 1. افتح شيت «عملاء قريب» ثم Extensions ← Apps Script.
 * 2. احذف الكود الموجود والصق هذا الكود كاملًا ثم احفظ.
 * 3. Deploy ← Manage deployments ← تعديل النشر الحالي ← Version: New version
 *    (أو New deployment إن لم يوجد نشر)، النوع Web app،
 *    Execute as: Me، وWho has access: Anyone، ثم Deploy.
 * 4. وافق على أذونات الشيت وDrive عند طلبها (تحذير unsafe طبيعي لسكربت شخصي:
 *    Advanced ← Go to ... (unsafe) ← Allow).
 * 5. إن تغيّر رابط /exec بعد النشر، حدّثه في متغير QAREEB_SHEET_WEBAPP_URL بالصفحة.
 *
 * ما يفعله: يستقبل بيانات العميل وصورة الإيصال (base64)، يحفظ الصورة في مجلد
 * «إيصالات قريب» في Drive صاحب الحساب، يضيف صف الطلب في الشيت مع رابط الإيصال،
 * ويرجع JSON فيه ok ورابط الإيصال ليوضع في رسالة واتساب.
 * ملف الإيصال يبقى خاصًا بصاحب الحساب، ويفتح رابطه بتسجيل الدخول بحساب جوجل نفسه.
 */
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();

    var headers = ["التاريخ", "الاسم", "رقم الواتساب", "البريد الإلكتروني", "طريقة الدفع", "المبلغ", "حالة المراجعة", "رابط الإيصال"];
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
    } else if (!sheet.getRange(1, 8).getValue()) {
      sheet.getRange(1, 8).setValue(headers[7]);
    }

    var receiptUrl = "";
    var receiptFileId = "";
    if (data.receiptBase64) {
      var folder = getOrCreateReceiptsFolder_();
      var base64 = String(data.receiptBase64).replace(/^data:[^;]+;base64,/, "");
      var mime = data.receiptMime || "image/jpeg";
      var ext = mime === "image/png" ? "png" : (mime === "image/webp" ? "webp" : "jpg");
      var stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd-HHmmss");
      var safeName = String(data.name || "عميل").replace(/[\\\/:*?"<>|]/g, "").trim();
      var safePhone = String(data.whatsapp || "").replace(/[^0-9]/g, "");
      var fileName = "إيصال-" + stamp + "-" + safePhone + "-" + safeName + "." + ext;
      var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, fileName);
      var file = folder.createFile(blob);
      receiptUrl = file.getUrl();
      receiptFileId = file.getId();
    }

    sheet.appendRow([
      new Date(data.date || Date.now()),
      data.name || "",
      "'" + (data.whatsapp || ""),
      data.email || "",
      data.payment || "",
      data.amount || 349,
      data.status || "بانتظار مراجعة التحويل",
      receiptUrl
    ]);

    return jsonOut_({ ok: true, receiptUrl: receiptUrl, receiptFileId: receiptFileId });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function getOrCreateReceiptsFolder_() {
  var name = "إيصالات قريب";
  var it = DriveApp.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(name);
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
