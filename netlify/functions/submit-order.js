export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return jsonResponse(405, { ok: false, error: "Method not allowed" });
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return jsonResponse(400, { ok: false, error: "صيغة الطلب غير صالحة." });
  }

  const fullName = String(body.fullName || "").trim();
  const whatsapp = String(body.whatsapp || "").trim();
  const email = String(body.email || "").trim();
  const paymentMethod = body.paymentMethod === "whatsapp" ? "whatsapp" : "instapay";
  const proof = body.proof || null;

  if (!fullName || !whatsapp || !email) {
    return jsonResponse(400, { ok: false, error: "البيانات الأساسية مطلوبة." });
  }

  if (paymentMethod === "instapay" && (!proof || !proof.base64 || !proof.fileName)) {
    return jsonResponse(400, { ok: false, error: "صورة إثبات التحويل مطلوبة لطلبات InstaPay." });
  }

  // 1. رفع صورة إثبات التحويل إلى Cloudinary (اختياري/موصى به) للحصول على رابط مباشر
  let proofUrl = "";
  let proofStatus = paymentMethod === "instapay" ? "مرفقة (بانتظار ضبط التخزين)" : "غير مطلوبة (WhatsApp)";

  if (paymentMethod === "instapay" && proof) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET;

    if (cloudName && uploadPreset) {
      const formData = new URLSearchParams();
      formData.append("file", `data:${proof.mimeType || "image/jpeg"};base64,${proof.base64}`);
      formData.append("upload_preset", uploadPreset);
      formData.append("folder", "qareeb-receipts");

      const uploadRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: "POST",
        body: formData
      });
      const uploadJson = await uploadRes.json().catch(() => ({}));
      if (uploadRes.ok && uploadJson.secure_url) {
        proofUrl = uploadJson.secure_url;
        proofStatus = "مرفقة ومخزّنة";
      } else {
        return jsonResponse(502, { ok: false, error: "تعذّر رفع صورة إثبات التحويل." });
      }
    }
  }

  // 2. إرسال إشعار تلقائي عبر WhatsApp Business Cloud API إذا تم ضبط المتغيرات
  let whatsappDispatched = false;
  const waToken = process.env.WHATSAPP_CLOUD_TOKEN;
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const sellerWa = (process.env.SELLER_WHATSAPP_NUMBER || "").replace(/\D/g, "");

  const summaryLines = [
    "طلب جديد — سلسلة قريب",
    `الاسم: ${fullName}`,
    `الواتساب: ${whatsapp}`,
    `البريد: ${email}`,
    `وسيلة الدفع: ${paymentMethod === "instapay" ? "InstaPay" : "WhatsApp"}`,
    `حالة الإثبات: ${proofStatus}`,
    proofUrl ? `رابط الإثبات: ${proofUrl}` : ""
  ].filter(Boolean);

  const summaryText = summaryLines.join("\n");

  if (waToken && waPhoneId && sellerWa) {
    const waRes = await fetch(`https://graph.facebook.com/v21.0/${waPhoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${waToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: sellerWa,
        type: "text",
        text: { body: summaryText }
      })
    });
    whatsappDispatched = waRes.ok;
  }

  // 3. رابط احتياطي جاهز لفتح محادثة واتساب في حال عدم تفعيل Cloud API أو رغبة المشتري
  const waFallbackUrl = sellerWa
    ? `https://wa.me/${sellerWa}?text=${encodeURIComponent(summaryText)}`
    : "";

  return jsonResponse(200, {
    ok: true,
    whatsappDispatched,
    proofUrl,
    waFallbackUrl
  });
}

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload)
  };
}
