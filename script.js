(function () {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const form = document.getElementById("orderForm");
  if (!form) return;

  const proofField = document.getElementById("proofField");
  const proofFile = document.getElementById("proofFile");
  const fileNameText = document.getElementById("fileNameText");
  const changeFileBtn = document.getElementById("changeFileBtn");
  const whatsappNotice = document.getElementById("whatsappNotice");
  const submitBtn = document.getElementById("submitBtn");
  const feedback = document.getElementById("formFeedback");

  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

  function getPaymentMethod() {
    const checked = form.querySelector('input[name="paymentMethod"]:checked');
    return checked ? checked.value : "instapay";
  }

  function syncPaymentUI() {
    const method = getPaymentMethod();
    const isInstaPay = method === "instapay";

    proofField.hidden = !isInstaPay;
    whatsappNotice.hidden = isInstaPay;
    submitBtn.textContent = isInstaPay ? "إرسال الطلب وإثبات التحويل" : "إرسال الطلب ومتابعة عبر WhatsApp";
  }

  form.querySelectorAll('input[name="paymentMethod"]').forEach((radio) => {
    radio.addEventListener("change", syncPaymentUI);
  });

  changeFileBtn.addEventListener("click", () => proofFile.click());

  proofFile.addEventListener("change", () => {
    const file = proofFile.files && proofFile.files[0];
    if (!file) {
      fileNameText.textContent = "لم يتم اختيار صورة بعد (JPG, PNG, WEBP — بحد أقصى 5 ميجابايت)";
      return;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      proofFile.value = "";
      fileNameText.textContent = "صيغة غير مدعومة. اختر JPG أو PNG أو WEBP.";
      showFeedback("error", "يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      proofFile.value = "";
      fileNameText.textContent = "حجم الصورة يتجاوز 5 ميجابايت.";
      showFeedback("error", "حجم صورة الإثبات يجب ألا يتجاوز 5 ميجابايت.");
      return;
    }
    fileNameText.textContent = `الملف المختار: ${file.name} (${(file.size / 1024).toFixed(0)} KB)`;
    hideFeedback();
  });

  function showFeedback(type, message, waUrl) {
    feedback.className = `feedback ${type}`;
    feedback.innerHTML = "";
    const p = document.createElement("div");
    p.textContent = message;
    feedback.appendChild(p);

    if (waUrl) {
      const link = document.createElement("a");
      link.className = "wa-link";
      link.href = waUrl;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = "فتح محادثة WhatsApp برسالة الطلب";
      feedback.appendChild(link);
    }
    feedback.hidden = false;
  }

  function hideFeedback() {
    feedback.hidden = true;
    feedback.textContent = "";
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const base64 = result.includes(",") ? result.split(",")[1] : result;
        resolve(base64);
      };
      reader.onerror = () => reject(new Error("تعذّر قراءة ملف الصورة."));
      reader.readAsDataURL(file);
    });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideFeedback();

    const fullName = form.fullName.value.trim();
    const whatsapp = form.whatsapp.value.trim();
    const email = form.email.value.trim();
    const paymentMethod = getPaymentMethod();
    const confirmAccuracy = form.confirmAccuracy.checked;
    const file = proofFile.files && proofFile.files[0];

    if (!fullName || !whatsapp || !email) {
      showFeedback("error", "يرجى إكمال الاسم ورقم الواتساب والبريد الإلكتروني.");
      return;
    }
    if (!confirmAccuracy) {
      showFeedback("error", "يرجى تأكيد صحة البيانات والموافقة على التنويه قبل الإرسال.");
      return;
    }
    if (paymentMethod === "instapay" && !file) {
      showFeedback("error", "يرجى رفع صورة إثبات التحويل عند اختيار InstaPay.");
      return;
    }

    submitBtn.disabled = true;
    const originalText = submitBtn.textContent;
    submitBtn.textContent = "جاري إرسال الطلب...";

    try {
      let proofPayload = null;
      if (paymentMethod === "instapay" && file) {
        const base64 = await fileToBase64(file);
        proofPayload = {
          fileName: file.name,
          mimeType: file.type,
          base64
        };
      }

      const res = await fetch("/.netlify/functions/submit-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          whatsapp,
          email,
          paymentMethod,
          proof: proofPayload
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "تعذّر إرسال الطلب. حاول مرة أخرى.");
      }

      const msg = data.whatsappDispatched
        ? "تم استلام طلبك وتخزين إثبات التحويل وإرسال إشعار WhatsApp بنجاح."
        : "تم تسجيل طلبك بنجاح. يمكنك فتح محادثة WhatsApp لإتمام التنسيق أو إرسال الإيصال.";

      showFeedback("success", msg, data.waFallbackUrl || "");
      form.reset();
      fileNameText.textContent = "لم يتم اختيار صورة بعد (JPG, PNG, WEBP — بحد أقصى 5 ميجابايت)";
      syncPaymentUI();
    } catch (err) {
      showFeedback("error", err.message || "حدث خطأ غير متوقع أثناء الإرسال.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });

  syncPaymentUI();
})();
document.addEventListener("DOMContentLoaded", function () {
  var copyBtn = document.getElementById("qareebCopyBtn");
  var walletEl = document.getElementById("qareebWalletNumber");
  var fileInput = document.getElementById("qareebReceiptInput");
  var fileLabel = document.getElementById("qareebUploadLabel");
  var form = document.getElementById("qareebOrderForm");
  var msgEl = document.getElementById("qareebOrderMsg");

  if (copyBtn && walletEl) {
    copyBtn.addEventListener("click", function () {
      var num = walletEl.textContent.trim();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(num).catch(function () {});
      }
      copyBtn.textContent = "تم النسخ ✓";
      copyBtn.classList.add("copied");
      setTimeout(function () {
        copyBtn.textContent = "انسخ الرقم";
        copyBtn.classList.remove("copied");
      }, 2500);
    });
  }

  if (fileInput && fileLabel) {
    fileInput.addEventListener("change", function () {
      if (fileInput.files && fileInput.files.length > 0) {
        fileLabel.textContent = "تم اختيار الإيصال: " + fileInput.files[0].name;
      } else {
        fileLabel.textContent = "ارفع صورة إيصال التحويل";
      }
    });
  }

  if (form && msgEl) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        msgEl.textContent = "من فضلك ارفع صورة إيصال التحويل أولًا.";
        return;
      }
      msgEl.textContent = "تم استلام الإيصال مبدئيًا، جارٍ تجهيز تأكيد الطلب...";
    });
  }
});
