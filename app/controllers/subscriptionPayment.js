const { SubscriptionPayment, school, SchoolSubscription } = require("../model");
const subscriptionService = require("../services/subscriptionService");
const subscriptionNotificationService = require("../services/subscriptionNotificationService");
const PDFDocument = require("pdfkit");
const https = require("https");
const http = require("http");
const fs = require("fs");

exports.recordPayment = async (req, res) => {
  try {
    const {
      amount, schoolId, paymentDate, paymentMode,
      razorpayPaymentId, description, renewed,
    } = req.body;

    if (!amount || !schoolId || !paymentMode) {
      return res.status(400).json({
        status: false,
        message: "Amount, school ID, and payment mode are required",
      });
    }

    const result = await subscriptionService.recordPayment({
      amount,
      schoolId,
      paymentDate,
      paymentMode,
      razorpayPaymentId,
      description,
      renewed,
    });

    subscriptionNotificationService.sendPaymentConfirmation(result.school, result.payment).catch(() => {});

    return res.status(201).json({
      status: true,
      message: "Payment recorded successfully",
      data: {
        paymentId: result.payment.id,
        amount,
        paymentDate: result.payment.paymentDate.toISOString().split("T")[0],
        billingCycle: result.billingCycle,
        nextDueDate: result.nextDueDate.toISOString().split("T")[0],
        subscriptionStatus: "PAID",
        isActive: true,
      },
    });
  } catch (error) {
    console.error("Record Payment Error:", error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      status: false,
      message: error.message || "Internal Server Error",
    });
  }
};

exports.getAllPayments = async (req, res) => {
  try {
    const payments = await SubscriptionPayment.findAll({
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "school_code"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: payments.length,
      data: payments,
    });
  } catch (error) {
    console.error("Get Payments Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getPaymentById = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await SubscriptionPayment.findByPk(id, {
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "school_code"],
        },
      ],
    });
    if (!payment) {
      return res.status(404).json({
        status: false,
        message: "Payment not found",
      });
    }

    return res.status(200).json({
      status: true,
      data: payment,
    });
  } catch (error) {
    console.error("Get Payment By Id Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.getPaymentsBySchool = async (req, res) => {
  try {
    const { schoolId } = req.params;

    const payments = await SubscriptionPayment.findAll({
      where: { schoolId },
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "school_code"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    return res.status(200).json({
      status: true,
      count: payments.length,
      data: payments,
    });
  } catch (error) {
    console.error("Get Payments By School Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.updatePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      amount, paymentDate, paymentMode,
      razorpayPaymentId, description, renewed, status,
    } = req.body;

    const payment = await SubscriptionPayment.findByPk(id);
    if (!payment) {
      return res.status(404).json({
        status: false,
        message: "Payment not found",
      });
    }

    const updateData = {};
    if (amount != null) updateData.amount = amount;
    if (paymentDate != null) updateData.paymentDate = paymentDate;
    if (paymentMode != null) updateData.paymentMode = paymentMode;
    if (razorpayPaymentId != null) updateData.razorpayPaymentId = razorpayPaymentId;
    if (description != null) updateData.description = description;
    if (renewed != null) updateData.renewed = renewed;
    if (status != null) updateData.status = status;

    await payment.update(updateData);

    if (renewed) {
      await school.update({ renewed: true }, { where: { id: payment.schoolId } });
    }

    return res.status(200).json({
      status: true,
      message: "Payment updated successfully",
      data: payment,
    });
  } catch (error) {
    console.error("Update Payment Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

exports.deletePayment = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await SubscriptionPayment.findByPk(id);
    if (!payment) {
      return res.status(404).json({
        status: false,
        message: "Payment not found",
      });
    }

    await payment.destroy();

    return res.status(200).json({
      status: true,
      message: "Payment deleted successfully",
    });
  } catch (error) {
    console.error("Delete Payment Error:", error);
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};

// ===========================================================
//  Helper — fetch image from URL or local path into a buffer
// ===========================================================
async function fetchImageBuffer(source) {
  if (!source) return null;
  try {
    if (source.startsWith("http://") || source.startsWith("https://")) {
      return new Promise((resolve) => {
        const client = source.startsWith("https") ? https : http;
        const req = client.get(source, (res) => {
          if (res.statusCode !== 200) { resolve(null); return; }
          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => resolve(Buffer.concat(chunks)));
          res.on("error", () => resolve(null));
        });
        req.on("error", () => resolve(null));
        req.setTimeout(5000, () => { req.destroy(); resolve(null); });
      });
    }
    if (fs.existsSync(source)) {
      return fs.promises.readFile(source);
    }
  } catch { /* ignore */ }
  return null;
}

// ===========================================================
//  Helper — format date for receipt display
// ===========================================================
function formatReceiptDate(date) {
  if (!date) return "N/A";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "N/A";
  return d.toLocaleDateString("en-IN", {
    year: "numeric", month: "long", day: "numeric",
  });
}

// ===========================================================
//  Helper — format currency in INR
// ===========================================================
function formatReceiptCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency", currency: "INR", minimumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

// ===========================================================
//  Download Payment Receipt PDF
//  GET /api/subscription-payments/:id/download
// ===========================================================
exports.downloadPaymentReceipt = async (req, res) => {
  try {
    const { id } = req.params;

    // Fetch payment with school (and nested school → subscription)
    const payment = await SubscriptionPayment.findByPk(id, {
      include: [
        {
          model: school,
          as: "school",
          attributes: ["id", "school_name", "email", "school_code", "logo"],
          include: [
            {
              model: SchoolSubscription,
              as: "subscription",
              required: false,
            },
          ],
        },
      ],
    });

    if (!payment || !payment.school) {
      return res.status(404).json({
        status: false,
        message: "Payment not found",
      });
    }

    const s = payment.school;
    const sub = s.subscription;

    // Pre-fetch the school logo (URL or local file)
    const logoBuffer = await fetchImageBuffer(s.logo);

    // -------------------------------------------------------
    //  Build PDF in memory, then send
    // -------------------------------------------------------
    const doc = new PDFDocument({
      size: "A4",
      margin: 50,
      info: {
        Title: `Subscription Receipt - ${id}`,
        Author: s.school_name || "School",
        Subject: "Payment Receipt",
      },
    });

    const buffers = [];
    doc.on("data", (chunk) => buffers.push(chunk));
    doc.on("end", () => {
      const pdfData = Buffer.concat(buffers);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename=Subscription_Receipt_${id}.pdf`);
      res.setHeader("Content-Length", pdfData.length);
      return res.send(pdfData);
    });

    // ==================== PDF LAYOUT ====================

    const PW = 495;
    const CLR = {
      primary: "#1a237e",
      accent: "#3949ab",
      border: "#dee2e6",
      success: "#2e7d32",
      text: "#212529",
      lightBg: "#f8f9fa",
      white: "#ffffff",
      muted: "#888888",
    };

    let y = 50;

    // ---- School Logo ----
    if (logoBuffer) {
      try {
        doc.image(logoBuffer, 50, y, { width: 80, height: 80 });
      } catch { /* fall through to default */ }
    } else {
      // Default logo placeholder
      doc.roundedRect(50, y, 80, 80, 8).fill(CLR.primary);
      doc.fillColor(CLR.white)
         .font("Helvetica-Bold", 36)
         .text("S", 50, y + 16, { width: 80, align: "center" });
    }

    // ---- School Name & Info ----
    const nameX = 145;
    doc.fillColor(CLR.primary)
       .font("Helvetica-Bold", 22)
       .text(s.school_name || "School", nameX, 62, { width: 400 });

    doc.fillColor("#666")
       .font("Helvetica", 11)
       .text(`Code: ${s.school_code || "N/A"}`, nameX, 94, { width: 400 });

    if (s.email) {
      doc.text(`Email: ${s.email}`, nameX, 112, { width: 400 });
    }

    y = 140;

    // ---- Receipt Title Banner ----
    doc.roundedRect(50, y, PW, 40, 4).fill(CLR.primary);
    doc.fillColor(CLR.white)
       .font("Helvetica-Bold", 16)
       .text("SUBSCRIPTION PAYMENT RECEIPT", 50, y + 11, {
         width: PW, align: "center",
       });

    y += 55;

    // ---- Receipt Meta (single-column for clarity) ----
    doc.fontSize(10);
    const shortId = String(id).slice(0, 8).toUpperCase();
    const metaRows = [
      { label: "Receipt No:",   value: `RCP-${shortId}` },
      { label: "Payment ID:",   value: shortId },
      { label: "Payment Date:", value: formatReceiptDate(payment.paymentDate) },
      { label: "Generated On:", value: formatReceiptDate(new Date()) },
    ];

    metaRows.forEach((row) => {
      doc.font("Helvetica-Bold").fillColor(CLR.text);
      doc.text(row.label, 50, y, { continued: true });
      doc.font("Helvetica").text(`  ${row.value}`, 135, y);
      y += 18;
    });

    y += 35;

    // ---- Horizontal separator ----
    doc.moveTo(50, y).lineTo(545, y).strokeColor(CLR.border).lineWidth(1).stroke();
    y += 20;

    // ---- Payment Details Table Header ----
    doc.roundedRect(50, y, PW, 30, 4).fill(CLR.accent);
    doc.fillColor(CLR.white)
       .font("Helvetica-Bold", 12)
       .text("PAYMENT DETAILS", 50, y + 8, { width: PW, align: "center" });

    y += 40;

    // ---- Table Rows ----
    const rows = [
      { label: "Billing Cycle",     value: payment.billingCycle || "N/A" },
      { label: "Plan Name",         value: payment.planName || (sub ? sub.planName : "N/A") },
      { label: "Amount Paid",       value: formatReceiptCurrency(payment.amount) },
      { label: "Payment Mode",      value: payment.paymentMode || "N/A" },
      { label: "Razorpay ID",       value: payment.razorpayPaymentId || "N/A" },
      { label: "Description",       value: payment.description || "Subscription payment" },
    ];

    const rowH = 32;
    const c1x = 50;
    const c2x = 200;
    const c1w = 150;
    const c2w = PW - 150;

    rows.forEach((row, i) => {
      const bg = i % 2 === 0 ? CLR.lightBg : CLR.white;

      doc.rect(c1x, y, c1w, rowH).fill(bg);
      doc.rect(c2x, y, c2w, rowH).fill(bg);

      doc.fillColor(CLR.text)
         .font("Helvetica-Bold", 10)
         .text(row.label, c1x + 10, y + 10, { width: c1w - 15 });

      doc.fillColor(CLR.text)
         .font("Helvetica", 10)
         .text(String(row.value), c2x + 10, y + 10, { width: c2w - 15 });

      doc.rect(c1x, y, c1w, rowH).strokeColor(CLR.border).lineWidth(0.5).stroke();
      doc.rect(c2x, y, c2w, rowH).strokeColor(CLR.border).lineWidth(0.5).stroke();

      y += rowH;
    });

    y += 15;

    // ---- Status Badge ----
    const statusColorMap = {
      PAID: CLR.success,
      UNPAID: "#e65100",
      DUE: "#f57f17",
      OVERDUE: "#c62828",
    };
    const badgeColor = statusColorMap[payment.status] || "#616161";
    const badgeText = payment.status || "UNPAID";

    doc.roundedRect(50, y, 150, 38, 19).fill(badgeColor);
    doc.fillColor(CLR.white)
       .font("Helvetica-Bold", 14)
       .text(badgeText, 50, y + 11, { width: 150, align: "center" });

    y += 50;

    // ---- Next Due Date ----
    const nextDue = payment.nextDueDate || (sub ? sub.nextDueDate : null);
    if (nextDue) {
      doc.fillColor(CLR.text)
         .font("Helvetica-Bold", 11)
         .text("Next Due Date:", 50, y, { continued: true })
         .font("Helvetica", 11)
         .text(`  ${formatReceiptDate(nextDue)}`, 150, y);
      y += 25;
    }

    // ---- Generated Date ----
    doc.fillColor(CLR.muted)
       .font("Helvetica", 9)
       .text(`Generated on: ${formatReceiptDate(new Date())}`, 50, y);

    // ---- Footer ----
    y = 770;

    doc.moveTo(50, y).lineTo(545, y).strokeColor(CLR.border).lineWidth(0.5).stroke();
    y += 15;

    doc.fillColor(CLR.muted)
       .font("Helvetica", 9)
       .text("This is a system-generated receipt. No signature is required.", 50, y, {
         width: PW, align: "center",
       });

    // ==================== END PDF ====================
    doc.end();
  } catch (error) {
    console.error("Download Receipt Error:", error);
    if (res.headersSent) return res.end();
    return res.status(500).json({
      status: false,
      message: "Internal Server Error",
    });
  }
};
