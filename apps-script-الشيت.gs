/**
 * قريب — تسجيل طلبات العملاء في Google Sheet
 *
 * خطوات التركيب (مرة واحدة):
 * 1. أنشئ Google Sheet جديدًا وسمّه مثلًا «عملاء قريب».
 * 2. من القائمة: Extensions ← Apps Script، واحذف الكود الموجود والصق هذا الكود كاملًا.
 * 3. اضغط Deploy ← New deployment، واختر النوع Web app.
 * 4. في Execute as اختر Me، وفي Who has access اختر Anyone، ثم Deploy.
 * 5. انسخ رابط Web App الذي ينتهي بـ /exec.
 * 6. الصق الرابط في متغير QAREEB_SHEET_WEBAPP_URL في أعلى ملف script.js بالصفحة.
 * ملحوظة: عند تعديل الكود لاحقًا أنشئ New version من Deploy ← Manage deployments.
 */
function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["التاريخ", "الاسم", "رقم الواتساب", "البريد الإلكتروني", "طريقة الدفع", "المبلغ", "حالة المراجعة"]);
  }
  var data = JSON.parse(e.postData.contents);
  sheet.appendRow([
    new Date(data.date || Date.now()),
    data.name || "",
    "'" + (data.whatsapp || ""),
    data.email || "",
    data.payment || "",
    data.amount || 349,
    data.status || "بانتظار مراجعة التحويل"
  ]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}
