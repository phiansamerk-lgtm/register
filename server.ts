import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { AppSettings, Submission } from "./src/types";

const PORT = 3000;
const DATA_DIR = path.join(process.cwd(), "data");
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const SUBMISSIONS_FILE = path.join(DATA_DIR, "submissions.json");

// Ensure data directory and files exist with defaults
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const defaultSettings: AppSettings = {
  courseName: "แบบฟอร์มสมัครเรียน e book จาก AI vision academy",
  coursePrice: 990,
  promptPayId: "0812345678",
  bankName: "ธนาคารกสิกรไทย (KBANK)",
  bankAccountName: "นาย สมศักดิ์ มุ่งมั่นเรียน",
  bankAccountNumber: "012-3-45678-9",
  lineNotifyToken: "",
  googleSpreadsheetId: "",
  adminPasscode: "1234",
};

if (!fs.existsSync(SETTINGS_FILE)) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(defaultSettings, null, 2), "utf8");
} else {
  try {
    const data = fs.readFileSync(SETTINGS_FILE, "utf8");
    const parsed = JSON.parse(data);
    if (parsed.courseName === "คอร์สเรียนเขียนเว็บ Full-Stack คอร์สสั้นแต่เน้นปฏิบัติจริง" || parsed.coursePrice === 1590) {
      parsed.courseName = "แบบฟอร์มสมัครเรียน e book จาก AI vision academy";
      parsed.coursePrice = 990;
      fs.writeFileSync(SETTINGS_FILE, JSON.stringify(parsed, null, 2), "utf8");
    }
  } catch (e) {
    console.error("Failed to migrate existing settings file:", e);
  }
}

if (!fs.existsSync(SUBMISSIONS_FILE)) {
  fs.writeFileSync(SUBMISSIONS_FILE, JSON.stringify([], null, 2), "utf8");
}

// Memory cache for active Google Access Token
let activeGoogleToken: string | null = null;

function readSettings(): AppSettings {
  try {
    const data = fs.readFileSync(SETTINGS_FILE, "utf8");
    return { ...defaultSettings, ...JSON.parse(data) };
  } catch (error) {
    return defaultSettings;
  }
}

function writeSettings(settings: AppSettings) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), "utf8");
}

function readSubmissions(): Submission[] {
  try {
    const data = fs.readFileSync(SUBMISSIONS_FILE, "utf8");
    return JSON.parse(data);
  } catch (error) {
    return [];
  }
}

function writeSubmissions(submissions: Submission[]) {
  fs.writeFileSync(SUBMISSIONS_FILE, JSON.stringify(submissions, null, 2), "utf8");
}

async function startServer() {
  const app = express();

  // Increase payload limit to support base64 payment slip uploads
  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ limit: "15mb", extended: true }));

  // --- PUBLIC API ENDPOINTS ---

  // Get public course and payment settings
  app.get("/api/settings", (req, res) => {
    const settings = readSettings();
    // Exclude sensitive LINE token and admin passcode
    const { lineNotifyToken, adminPasscode, googleSpreadsheetId, ...publicSettings } = settings;
    res.json(publicSettings);
  });

  // Submit registration form
  app.post("/api/register", async (req, res) => {
    try {
      const { name, surname, nickname, province, occupation, phone, desiredDateTime, slipBase64 } = req.body;

      if (!name || !surname || !nickname || !province || !occupation || !phone || !desiredDateTime) {
        return res.status(400).json({ error: "กรุณากรอกข้อมูลให้ครบถ้วน" });
      }

      if (!slipBase64) {
        return res.status(400).json({ error: "กรุณาแนบหลักฐานสลิปการชำระเงิน" });
      }

      const submissions = readSubmissions();
      const settings = readSettings();

      const newSubmission: Submission = {
        id: "SUB-" + Math.random().toString(36).substr(2, 9).toUpperCase(),
        createdAt: new Date().toISOString(),
        name,
        surname,
        nickname,
        province,
        occupation,
        phone,
        desiredDateTime,
        slipBase64,
        status: "pending",
        syncStatus: "pending",
      };

      submissions.unshift(newSubmission);
      writeSubmissions(submissions);

      // 1. Send LINE Notify alert
      if (settings.lineNotifyToken) {
        const lineMessage = 
`🔔 มีผู้สมัครเรียนใหม่!
--------------------
ชื่อ-สกุล: ${name} ${surname}
ชื่อเล่น: ${nickname}
จังหวัด: ${province}
อาชีพ: ${occupation}
เบอร์โทร: ${phone}
วันเวลาที่สะดวกเรียน: ${desiredDateTime}
ค่าสมัครคอร์ส: ${settings.coursePrice.toLocaleString()} บาท
--------------------
รหัสสมัคร: ${newSubmission.id}
กรุณาเข้าสู่ระบบหลังบ้านเพื่อตรวจสอบสลิปการโอนเงิน`;

        try {
          const response = await fetch("https://notify-api.line.me/api/notify", {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              "Authorization": `Bearer ${settings.lineNotifyToken}`,
            },
            body: new URLSearchParams({ message: lineMessage }),
          });

          if (!response.ok) {
            console.error("LINE Notify failed with status", response.status);
          }
        } catch (lineErr) {
          console.error("Error sending LINE Notify:", lineErr);
        }
      }

      // 2. Try background Google Sheets sync if an active google token is in cache
      if (settings.googleSpreadsheetId && activeGoogleToken) {
        try {
          const syncRes = await appendToGoogleSheet(
            settings.googleSpreadsheetId,
            activeGoogleToken,
            newSubmission
          );
          if (syncRes.success) {
            newSubmission.syncStatus = "synced";
            writeSubmissions(submissions);
          } else {
            newSubmission.syncStatus = "failed";
            newSubmission.syncError = syncRes.error;
            writeSubmissions(submissions);
          }
        } catch (syncErr: any) {
          console.error("Auto-sync to sheets failed:", syncErr);
        }
      }

      res.status(201).json({ success: true, submission: newSubmission });
    } catch (error: any) {
      console.error("Registration error:", error);
      res.status(500).json({ error: "เกิดข้อผิดพลาดในการบันทึกข้อมูล" });
    }
  });

  // --- ADMIN API ENDPOINTS (Passcode Protected) ---

  // Middleware to verify admin passcode
  const adminAuth = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const passcode = req.headers["x-admin-passcode"];
    const settings = readSettings();

    if (!passcode || passcode !== settings.adminPasscode) {
      return res.status(401).json({ error: "รหัสผ่านผู้ดูแลระบบไม่ถูกต้อง" });
    }
    next();
  };

  // Get full settings
  app.get("/api/admin/settings", adminAuth, (req, res) => {
    const settings = readSettings();
    res.json(settings);
  });

  // Update settings
  app.post("/api/admin/settings", adminAuth, (req, res) => {
    try {
      const updated = req.body;
      const current = readSettings();

      const nextSettings: AppSettings = {
        ...current,
        courseName: updated.courseName || current.courseName,
        coursePrice: Number(updated.coursePrice) || current.coursePrice,
        promptPayId: updated.promptPayId || current.promptPayId,
        bankName: updated.bankName || current.bankName,
        bankAccountName: updated.bankAccountName || current.bankAccountName,
        bankAccountNumber: updated.bankAccountNumber || current.bankAccountNumber,
        lineNotifyToken: updated.lineNotifyToken !== undefined ? updated.lineNotifyToken : current.lineNotifyToken,
        googleSpreadsheetId: updated.googleSpreadsheetId !== undefined ? updated.googleSpreadsheetId : current.googleSpreadsheetId,
        adminPasscode: updated.adminPasscode || current.adminPasscode,
      };

      writeSettings(nextSettings);
      res.json({ success: true, settings: nextSettings });
    } catch (error) {
      res.status(500).json({ error: "ไม่สามารถบันทึกการตั้งค่าได้" });
    }
  });

  // Save the admin Google Access Token in cache for background synchronization
  app.post("/api/admin/google-token", adminAuth, (req, res) => {
    const { token } = req.body;
    if (token) {
      activeGoogleToken = token;
      res.json({ success: true });
    } else {
      res.status(400).json({ error: "Token is required" });
    }
  });

  // Test LINE Notify
  app.post("/api/admin/test-line", adminAuth, async (req, res) => {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ error: "กรุณาระบุ LINE Notify Token" });
    }

    try {
      const response = await fetch("https://notify-api.line.me/api/notify", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Authorization": `Bearer ${token}`,
        },
        body: new URLSearchParams({
          message: "🔔 ทดสอบระบบแจ้งเตือน LINE Notify จากระบบรับสมัครเรียนออนไลน์ของคุณเรียบร้อยแล้ว!",
        }),
      });

      if (response.ok) {
        res.json({ success: true });
      } else {
        const errData = await response.text();
        res.status(400).json({ error: `LINE Notify ตอบกลับด้วยสถานะล้มเหลว: ${response.status} - ${errData}` });
      }
    } catch (error: any) {
      res.status(500).json({ error: "เกิดข้อผิดพลาดในการส่งแจ้งเตือน: " + error.message });
    }
  });

  // Get submissions list
  app.get("/api/admin/submissions", adminAuth, (req, res) => {
    const submissions = readSubmissions();
    res.json(submissions);
  });

  // Update submission status
  app.post("/api/admin/submissions/status", adminAuth, (req, res) => {
    const { id, status } = req.body;
    if (!id || !["pending", "approved", "rejected"].includes(status)) {
      return res.status(400).json({ error: "ข้อมูลไม่ถูกต้อง" });
    }

    const submissions = readSubmissions();
    const subIdx = submissions.findIndex((s) => s.id === id);

    if (subIdx === -1) {
      return res.status(404).json({ error: "ไม่พบข้อมูลผู้สมัครนี้" });
    }

    submissions[subIdx].status = status;
    writeSubmissions(submissions);

    res.json({ success: true, submission: submissions[subIdx] });
  });

  // Delete submission
  app.delete("/api/admin/submissions/:id", adminAuth, (req, res) => {
    const { id } = req.params;
    const submissions = readSubmissions();
    const filtered = submissions.filter((s) => s.id !== id);

    if (submissions.length === filtered.length) {
      return res.status(404).json({ error: "ไม่พบข้อมูลผู้สมัครนี้" });
    }

    writeSubmissions(filtered);
    res.json({ success: true });
  });

  // Server-side manual sync to Google Sheets using Admin's token
  app.post("/api/admin/submissions/sync", adminAuth, async (req, res) => {
    const { googleToken, spreadsheetId, submissionIds } = req.body;

    if (!googleToken || !spreadsheetId || !submissionIds || !Array.isArray(submissionIds)) {
      return res.status(400).json({ error: "ข้อมูลสำหรับการซิงค์ไม่ครบถ้วน" });
    }

    // Cache token for auto-syncing during this session
    activeGoogleToken = googleToken;

    const submissions = readSubmissions();
    const results: { id: string; success: boolean; error?: string }[] = [];

    for (const id of submissionIds) {
      const subIdx = submissions.findIndex((s) => s.id === id);
      if (subIdx === -1) continue;

      const sub = submissions[subIdx];
      const syncRes = await appendToGoogleSheet(spreadsheetId, googleToken, sub);

      if (syncRes.success) {
        submissions[subIdx].syncStatus = "synced";
        submissions[subIdx].syncError = undefined;
        results.push({ id, success: true });
      } else {
        submissions[subIdx].syncStatus = "failed";
        submissions[subIdx].syncError = syncRes.error;
        results.push({ id, success: false, error: syncRes.error });
      }
    }

    writeSubmissions(submissions);
    res.json({ success: true, results, submissions });
  });

  // Helper function to write to Google Sheets
  async function appendToGoogleSheet(spreadsheetId: string, token: string, sub: Submission) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/A:K:append?valueInputOption=USER_ENTERED`;
    
    // Create a self-referential link for viewing the slip on the admin interface
    const appUrl = process.env.APP_URL || "http://localhost:3000";
    const detailLink = `${appUrl}/admin?id=${sub.id}`;

    const values = [
      [
        sub.id,
        new Date(sub.createdAt).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" }),
        sub.name,
        sub.surname,
        sub.nickname,
        sub.province,
        sub.occupation,
        sub.phone,
        sub.desiredDateTime,
        sub.status === "pending" ? "รอดำเนินการ" : sub.status === "approved" ? "ยืนยันแล้ว" : "ยกเลิก/ไม่ถูกต้อง",
        detailLink,
      ]
    ];

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          range: "A:K",
          majorDimension: "ROWS",
          values,
        }),
      });

      if (response.ok) {
        return { success: true };
      } else {
        const errorText = await response.text();
        return { success: false, error: `Google Sheets error (${response.status}): ${errorText}` };
      }
    } catch (err: any) {
      return { success: false, error: err.message || "Connection error" };
    }
  }

  // --- VITE DEV SERVER OR STATIC FILE SERVING WITH ROBUST FALLBACK ---

  const isProd = process.env.NODE_ENV === "production";
  const distPath = path.join(process.cwd(), "dist");
  const hasDist = fs.existsSync(distPath) && fs.existsSync(path.join(distPath, "index.html"));

  if (isProd && hasDist) {
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
