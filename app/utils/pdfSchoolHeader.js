const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { school: School } = require("../model");

/**
 * Fetch school details from the master database.
 */
async function fetchSchoolDetails(schoolId) {
  if (!schoolId) return null;
  try {
    return await School.findByPk(schoolId, {
      attributes: ["school_name", "logo", "address", "phone", "email", "website"],
      raw: true,
    });
  } catch (err) {
    console.error("fetchSchoolDetails error:", err.message);
    return null;
  }
}

/**
 * Load the school logo as a Buffer.
 * Supports HTTP(S) URLs and local file paths.
 */
async function loadSchoolLogo(logo) {
  if (!logo) return null;
  try {
    if (logo.startsWith("http://") || logo.startsWith("https://")) {
      const resp = await axios.get(logo, { responseType: "arraybuffer", timeout: 8000 });
      return Buffer.from(resp.data);
    }
    const filePath = path.isAbsolute(logo) ? logo : path.resolve(__dirname, "../../uploads", logo);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath);
    }
    return null;
  } catch (err) {
    console.error("loadSchoolLogo error:", err.message);
    return null;
  }
}

/**
 * Create a reusable, synchronous header-drawing function.
 * The school details and logo are loaded once; the returned function
 * can be called on every page (including from PDFKit's 'pageAdded' event).
 *
 * @param {string|null} schoolId
 * @returns {Promise<{ drawHeader: Function, school: Object|null }>}
 */
async function createHeaderDrawer(schoolId) {
  const school = await fetchSchoolDetails(schoolId);
  const logoBuffer = school ? await loadSchoolLogo(school.logo) : null;

  /**
   * Draw the school header on the current page of the PDF document.
   * This function is SYNCHRONOUS and safe for use in pageAdded events.
   */
  function drawHeader(doc) {
    const margin = doc.options.margin || 40;
    const pageWidth = doc.page.width - margin * 2;
    const left = margin;
    const startY = margin;
    const logoMaxW = 50;
    const logoMaxH = 50;

    let currentY = startY;
    let logoDrawn = false;

    if (logoBuffer) {
      try {
        doc.image(logoBuffer, left, currentY, {
          width: logoMaxW,
          height: logoMaxH,
          fit: [logoMaxW, logoMaxH],
        });
        logoDrawn = true;
      } catch (err) {
        console.error("Failed to embed school logo:", err.message);
      }
    }

    const textX = logoDrawn ? left + logoMaxW + 10 : left;
    const textWidth = logoDrawn ? pageWidth - logoMaxW - 10 : pageWidth;

    const schoolName = school?.school_name || "School Name";
    doc.fontSize(14).font("Helvetica-Bold").fillColor("#000000");
    doc.text(schoolName, textX, currentY + 2, { width: textWidth, align: "center" });

    const contactParts = [];
    if (school?.address) contactParts.push(school.address);
    if (school?.phone) contactParts.push(`Ph: ${school.phone}`);
    if (school?.email) contactParts.push(school.email);
    if (school?.website) contactParts.push(school.website);

    if (contactParts.length > 0) {
      doc.fontSize(7).font("Helvetica").fillColor("#555555");
      doc.text(contactParts.join("  |  "), textX, doc.y + 1, {
        width: textWidth,
        align: "center",
      });
    }

    if (logoDrawn && doc.y < currentY + logoMaxH) {
      doc.y = currentY + logoMaxH;
    }

    doc.fillColor("#000000");
    doc.moveDown(0.3);
    doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).stroke("#AAAAAA");
    doc.moveDown(0.5);
  }

  return { drawHeader, school };
}

module.exports = { fetchSchoolDetails, loadSchoolLogo, createHeaderDrawer };
