const { school: Organization, Announcement: MasterAnnouncement } = require("../../model");
const { connectTenant } = require("../../../config/tenantManager");
const defineTenantModels = require("../../model/tenants/tenantModelsLoader");
const { Op, Sequelize } = require("sequelize");


/**
 * 🔹 Helper: Get tenant models using organization_id
 */
async function getTenantModels(organization_id) {
  const org = await Organization.findOne({ where: { id: organization_id } });
  if (!org) throw new Error("Organization not found");

  const tenantSequelize = connectTenant(org.db_name);
  return defineTenantModels(tenantSequelize);
}

/**
 * ===========================================
 * 🟢 CREATE ANNOUNCEMENT
 * ===========================================
 */
exports.createAnnouncement = async (req, res) => {
  try {
    let { organization_id, user_id, title, message, visible_until, visibility_scope } = req.body;
     // ✅ Get organization_id from token if not passed
    if (!organization_id) {
      if (!req.user || !req.user.organization_id) {
        return res.status(401).json({
          status: false,
          message: "organization_id missing in token or request",
        });
      }
      organization_id = req.user.organization_id;
    }    
     // ✅ Get user_id from token if not passed
    if (!user_id) {
      if (!req.user || !req.user.id) {
        return res.status(401).json({
          status: false,
          message: "user_id missing in token or request",
        });
      }
      user_id = req.user.id;
    }

    if (!title) {
      return res.status(400).json({ success: false, message: "title is required" });
    }
    if (!message) {
      return res.status(400).json({ success: false, message: "message is required" });
    }

    const { Announcements } = await getTenantModels(organization_id);

    const newAnnouncement = await Announcements.create({
      organization_id,
      user_id,
      title,
      message,
      visible_until: visible_until || null,
      visibility_scope:
        visibility_scope || { type: "All", departmentId: null, teamId: null, userId: null },
    });

    return res.status(201).json({
      success: true,
      message: "Announcement created successfully",
      data: newAnnouncement,
    });
  } catch (error) {
    console.error("Error creating announcement:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

/**
 * ===========================================
 * ✏️ EDIT ANNOUNCEMENT
 * ===========================================
 */
exports.editAnnouncement = async (req, res) => {
  try {
    let { organization_id, user_id } = req.body;
    const { announcement_id } = req.params;

     // ✅ Get organization_id from token if not passed
    if (!organization_id) {
      if (!req.user || !req.user.organization_id) {
        return res.status(401).json({
          status: false,
          message: "organization_id missing in token or request",
        });
      }
      organization_id = req.user.organization_id;
    }    
     // ✅ Get user_id from token if not passed
    if (!user_id) {
      if (!req.user || !req.user.id) {
        return res.status(401).json({
          status: false,
          message: "user_id missing in token or request",
        });
      }
      user_id = req.user.id;
    }

    if ( !announcement_id) {
      return res.status(400).json({ success: false, message: "announcement_id is required" });
    }

    const { Announcements } = await getTenantModels(organization_id);

    const announcement = await Announcements.findByPk(announcement_id);
    if (!announcement) {
      return res.status(404).json({ success: false, message: "Announcement not found" });
    }

    if (announcement.user_id !== user_id) {
      return res.status(403).json({ success: false, message: "You are not allowed to edit this announcement" });
    }

    const updated = await announcement.update({
      ...req.body,
      updated_at: new Date(),
    });

    return res.status(200).json({
      success: true,
      message: "Announcement updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Error editing announcement:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

/**
 * ===========================================
 * 📢 GET ANNOUNCEMENTS (filtered by user visibility)
 * ===========================================
 */
exports.getAnnouncements = async (req, res) => {
  try {
    let { organization_id, user_id, sort } = req.query;

     // ✅ Get organization_id from token if not passed
    if (!organization_id) {
      if (!req.user || !req.user.organization_id) {
        return res.status(401).json({
          status: false,
          message: "organization_id missing in token or request",
        });
      }
      organization_id = req.user.organization_id;
    }    
     // ✅ Get user_id from token if not passed
    if (!user_id) {
      if (!req.user || !req.user.id) {
        return res.status(401).json({
          status: false,
          message: "user_id missing in token or request",
        });
      }
      user_id = req.user.id;
    }

    // if (!organization_id || !user_id) {
    //   return res.status(400).json({
    //     success: false,
    //     message: "organization_id and user_id are required",
    //   });
    // }

    const { Announcements, Staff } = await getTenantModels(organization_id);

    // Fetch user info (to determine department/team visibility)
    const user = await Staff.findByPk(user_id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const sortOrder = sort === "oldest" ? [["created_at", "ASC"]] : [["created_at", "DESC"]];

    // ── Fetch tenant announcements ──────────────────────
    const tenantAnnouncements = await Announcements.findAll({ order: sortOrder });

    // Filter by visibility scope
    const filteredTenant = tenantAnnouncements.filter((a) => {
      const scope = a.visibility_scope;
      if (!scope) return true;
      if (scope.type === "All") return true;
      if (scope.type === "Department" && scope.departmentId === user.department) return true;
      if (scope.type === "Team" && scope.teamId === user.team_id) return true;
      if (scope.type === "Personal" && scope.userId === user.id) return true;
      return false;
    });

    // ── Fetch master announcements for this school ──────
    const masterAnnouncements = await MasterAnnouncement.findAll({
      where: { schoolId: organization_id },
      order: [["publishDate", "DESC"]],
    });

    // ── Merge with source tag ────────────────────────────
    const merged = [
      ...filteredTenant.map((a) => {
        const json = a.toJSON ? a.toJSON() : a;
        return { ...json, source: "tenant" };
      }),
      ...masterAnnouncements.map((a) => {
        const json = a.toJSON ? a.toJSON() : a;
        return { ...json, source: "master" };
      }),
    ];

    // Sort merged by createdAt descending
    merged.sort((a, b) => {
      const dateA = new Date(a.publishDate || a.created_at || a.createdAt || 0);
      const dateB = new Date(b.publishDate || b.created_at || b.createdAt || 0);
      return dateB - dateA;
    });

    return res.status(200).json({
      success: true,
      message: "Announcements fetched successfully",
      data: merged,
    });
  } catch (error) {
    console.error("Error fetching announcements:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};

/**
 * ===========================================
 * ❌ DELETE ANNOUNCEMENT
 * ===========================================
 */
exports.deleteAnnouncement = async (req, res) => {
  try {
    let { organization_id, user_id } = req.body || {};
    const { announcement_id } = req.params;

    if (!organization_id && req.user?.organization_id) {
      organization_id = req.user.organization_id;
    }
    if (!user_id && req.user?.id) {
      user_id = req.user.id;
    }

    if (!announcement_id) {
      return res.status(400).json({
        success: false,
        message: "announcement_id is required",
      });
    }

    const { Announcements } = await getTenantModels(organization_id);

    const announcement = await Announcements.findByPk(announcement_id);
    if (!announcement) {
      return res.status(404).json({ success: false, message: "Announcement not found" });
    }

    if (announcement.user_id !== user_id) {
      return res.status(403).json({ success: false, message: "You are not allowed to delete this announcement" });
    }

    await announcement.destroy();

    return res.status(200).json({
      success: true,
      message: "Announcement deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting announcement:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};
exports.getAnnouncementsByType = async (req, res) => {
  try {
    let { organization_id, type, sort } = req.query;

    if (!type) {
      return res.status(400).json({
        success: false,
        message: "type is required (parent, teacher, student, accountant)",
      });
    }

    if (!organization_id) {
      if (!req.user || !req.user.organization_id) {
        return res.status(401).json({
          status: false,
          message: "organization_id missing in token or request",
        });
      }
      organization_id = req.user.organization_id;
    }

    const { Announcements } = await getTenantModels(organization_id);

    const sortOrder = sort === "oldest" ? [["created_at", "ASC"]] : [["created_at", "DESC"]];

    const announcements = await Announcements.findAll({
      where: Sequelize.where(Sequelize.json("visibility_scope.type"), type),
      order: sortOrder,
    });

    return res.status(200).json({
      success: true,
      message: "Announcements fetched successfully",
      count: announcements.length,
      data: announcements,
    });
  } catch (error) {
    console.error("Error fetching announcements by type:", error);
    return res.status(500).json({ success: false, message: "Internal Server Error", error: error.message });
  }
};