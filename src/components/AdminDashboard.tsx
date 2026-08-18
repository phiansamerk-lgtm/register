import React, { useState, useEffect } from "react";
import { Submission, AppSettings } from "../types";
import { googleSignIn, initAuth, logout, getAccessToken } from "../firebase";
import { User as FirebaseUser } from "firebase/auth";
import { 
  Lock, Settings, Database, Bell, FileSpreadsheet, 
  Search, RefreshCw, Check, X, Trash2, ArrowUpRight, 
  Download, Eye, AlertTriangle, Play, HelpCircle, LogOut
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function AdminDashboard() {
  const [passcode, setPasscode] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState("");
  const [activeTab, setActiveTab] = useState<"submissions" | "settings">("submissions");

  // Submissions state
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [filteredSubmissions, setFilteredSubmissions] = useState<Submission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [syncFilter, setSyncFilter] = useState("all");

  // Settings state
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [editingSettings, setEditingSettings] = useState<AppSettings | null>(null);
  const [saveStatus, setSaveStatus] = useState<{ type: "success" | "error"; msg: string } | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // LINE Test state
  const [testingLine, setTestingLine] = useState(false);
  const [lineTestResult, setLineTestResult] = useState<{ success: boolean; msg: string } | null>(null);

  // Google OAuth / Sheets state
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [creatingSheet, setCreatingSheet] = useState(false);
  const [sheetStatus, setSheetStatus] = useState<{ type: "success" | "error"; msg: string } | null>(null);
  const [syncingIds, setSyncingIds] = useState<string[]>([]);

  // Check if password already stored in session
  useEffect(() => {
    const savedPasscode = sessionStorage.getItem("admin_passcode");
    if (savedPasscode) {
      setPasscode(savedPasscode);
      verifyPasscode(savedPasscode);
    }
  }, []);

  // Initialize Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
        // Send token to backend cache for automated background syncing
        if (sessionStorage.getItem("admin_passcode")) {
          sendTokenToBackend(token, sessionStorage.getItem("admin_passcode") || "");
        }
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Filter Submissions
  useEffect(() => {
    let result = submissions;

    // Search query
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.surname.toLowerCase().includes(q) ||
          s.nickname.toLowerCase().includes(q) ||
          s.phone.includes(q) ||
          s.province.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q)
      );
    }

    // Status filter
    if (statusFilter !== "all") {
      result = result.filter((s) => s.status === statusFilter);
    }

    // Sync filter
    if (syncFilter !== "all") {
      result = result.filter((s) => s.syncStatus === syncFilter);
    }

    setFilteredSubmissions(result);
  }, [submissions, searchQuery, statusFilter, syncFilter]);

  // Sync state with selected submission when submission changes
  useEffect(() => {
    if (selectedSub) {
      const updatedSub = submissions.find((s) => s.id === selectedSub.id);
      if (updatedSub) {
        setSelectedSub(updatedSub);
      }
    }
  }, [submissions]);

  const sendTokenToBackend = async (token: string, code: string) => {
    try {
      await fetch("/api/admin/google-token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": code,
        },
        body: JSON.stringify({ token }),
      });
    } catch (err) {
      console.error("Failed to send google token to backend:", err);
    }
  };

  const verifyPasscode = async (codeToVerify: string) => {
    setAuthError("");
    try {
      const res = await fetch("/api/admin/settings", {
        headers: {
          "x-admin-passcode": codeToVerify,
        },
      });

      if (res.ok) {
        const data = await res.json();
        setSettings(data);
        setEditingSettings(data);
        setIsAuthenticated(true);
        sessionStorage.setItem("admin_passcode", codeToVerify);
        loadSubmissions(codeToVerify);

        // If google token is already available, send to server
        const currentToken = getAccessToken();
        if (currentToken) {
          sendTokenToBackend(currentToken, codeToVerify);
        }
      } else {
        setAuthError("รหัสผู้ดูแลระบบไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง");
        sessionStorage.removeItem("admin_passcode");
      }
    } catch (err) {
      setAuthError("เชื่อมต่อระบบล้มเหลว กรุณาลองใหม่อีกครั้ง");
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) return;
    verifyPasscode(passcode);
  };

  const loadSubmissions = async (code = passcode) => {
    setLoadingSubmissions(true);
    try {
      const res = await fetch("/api/admin/submissions", {
        headers: {
          "x-admin-passcode": code,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setSubmissions(data);
      }
    } catch (err) {
      console.error("Error loading submissions:", err);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const handleStatusChange = async (id: string, newStatus: "approved" | "rejected" | "pending") => {
    try {
      const res = await fetch("/api/admin/submissions/status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": passcode,
        },
        body: JSON.stringify({ id, status: newStatus }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setSubmissions((prev) =>
            prev.map((sub) => (sub.id === id ? { ...sub, status: newStatus } : sub))
          );
        }
      }
    } catch (err) {
      console.error("Error changing status:", err);
    }
  };

  const handleDeleteSubmission = async (id: string) => {
    if (!window.confirm("คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลผู้สมัครรายนี้? การลบนี้ไม่สามารถย้อนกลับได้")) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/submissions/${id}`, {
        method: "DELETE",
        headers: {
          "x-admin-passcode": passcode,
        },
      });

      if (res.ok) {
        setSubmissions((prev) => prev.filter((sub) => sub.id !== id));
        if (selectedSub?.id === id) {
          setSelectedSub(null);
        }
      }
    } catch (err) {
      console.error("Error deleting submission:", err);
    }
  };

  const handleSettingsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editingSettings) return;
    const { name, value } = e.target;
    setEditingSettings((prev) => prev ? ({
      ...prev,
      [name]: name === "coursePrice" ? Number(value) || 0 : value
    }) : null);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSettings) return;

    setSavingSettings(true);
    setSaveStatus(null);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": passcode,
        },
        body: JSON.stringify(editingSettings),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setSettings(data.settings);
          setEditingSettings(data.settings);
          setSaveStatus({ type: "success", msg: "บันทึกการตั้งค่าเรียบร้อยแล้ว" });
          // If passcode changed, save to session
          if (editingSettings.adminPasscode !== passcode) {
            setPasscode(editingSettings.adminPasscode);
            sessionStorage.setItem("admin_passcode", editingSettings.adminPasscode);
          }
        } else {
          setSaveStatus({ type: "error", msg: data.error || "เกิดข้อผิดพลาดในการบันทึก" });
        }
      } else {
        setSaveStatus({ type: "error", msg: "ไม่สามารถบันทึกการตั้งค่าได้" });
      }
    } catch (err) {
      setSaveStatus({ type: "error", msg: "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์" });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestLineNotify = async () => {
    if (!editingSettings?.lineNotifyToken) {
      setLineTestResult({ success: false, msg: "กรุณากรอก LINE Notify Token ก่อนทดสอบ" });
      return;
    }

    setTestingLine(true);
    setLineTestResult(null);

    try {
      const res = await fetch("/api/admin/test-line", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": passcode,
        },
        body: JSON.stringify({ token: editingSettings.lineNotifyToken }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setLineTestResult({ success: true, msg: "ส่งแจ้งเตือนสำเร็จ! โปรดตรวจสอบในแอปพลิเคชัน LINE ของท่าน" });
      } else {
        setLineTestResult({ success: false, msg: data.error || "ล้มเหลวในการส่งแจ้งเตือน" });
      }
    } catch (err) {
      setLineTestResult({ success: false, msg: "ไม่สามารถส่งแจ้งเตือนทดสอบได้" });
    } finally {
      setTestingLine(false);
    }
  };

  // Google OAuth Login Action
  const handleGoogleLogin = async () => {
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setGoogleToken(result.accessToken);
        sendTokenToBackend(result.accessToken, passcode);
        setSheetStatus({ type: "success", msg: "เชื่อมต่อบัญชี Google สำเร็จเรียบร้อย!" });
      }
    } catch (err: any) {
      setSheetStatus({ type: "error", msg: "การล็อกอินล้มเหลว: " + (err.message || err) });
    }
  };

  const handleGoogleLogout = async () => {
    await logout();
    setGoogleUser(null);
    setGoogleToken(null);
    setSheetStatus(null);
  };

  // Create Google Spreadsheet Automatically
  const handleCreateGoogleSheet = async () => {
    if (!googleToken) {
      setSheetStatus({ type: "error", msg: "โปรดเชื่อมต่อบัญชี Google ก่อนสร้างชีท" });
      return;
    }

    setCreatingSheet(true);
    setSheetStatus(null);

    try {
      const response = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${googleToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          properties: {
            title: `รายชื่อผู้สมัครเรียน - ${settings?.courseName || "คอร์สออนไลน์"}`
          },
          sheets: [
            {
              properties: {
                title: "รายชื่อผู้สมัคร"
              },
              data: [
                {
                  startRow: 0,
                  startColumn: 0,
                  rowData: [
                    {
                      values: [
                        { userEnteredValue: { stringValue: "รหัสสมัคร" } },
                        { userEnteredValue: { stringValue: "วันที่สมัคร" } },
                        { userEnteredValue: { stringValue: "ชื่อจริง" } },
                        { userEnteredValue: { stringValue: "นามสกุล" } },
                        { userEnteredValue: { stringValue: "ชื่อเล่น" } },
                        { userEnteredValue: { stringValue: "จังหวัด" } },
                        { userEnteredValue: { stringValue: "อาชีพ" } },
                        { userEnteredValue: { stringValue: "เบอร์โทรศัพท์" } },
                        { userEnteredValue: { stringValue: "วันเวลาที่อยากเรียน" } },
                        { userEnteredValue: { stringValue: "สถานะการโอนเงิน" } },
                        { userEnteredValue: { stringValue: "รายละเอียด/ตรวจสอบสลิป (คลิกลิงก์)" } }
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        }),
      });

      const resData = await response.json();
      if (response.ok && resData.spreadsheetId) {
        // Automatically save Spreadsheet ID to Settings
        const updatedSettings: AppSettings = {
          ...editingSettings!,
          googleSpreadsheetId: resData.spreadsheetId,
        };

        const saveRes = await fetch("/api/admin/settings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-admin-passcode": passcode,
          },
          body: JSON.stringify(updatedSettings),
        });

        if (saveRes.ok) {
          setSettings(updatedSettings);
          setEditingSettings(updatedSettings);
          setSheetStatus({
            type: "success",
            msg: `สร้าง Google Spreadsheet สำเร็จ! ID: ${resData.spreadsheetId}`
          });
        } else {
          setSheetStatus({
            type: "success",
            msg: `สร้างชีทสำเร็จแต่ไม่สามารถบันทึก ID ลงฐานข้อมูล กรุณาคัดลอก ID นี้ไว้ป้อนด้วยตนเอง: ${resData.spreadsheetId}`
          });
        }
      } else {
        const errorText = await response.text();
        setSheetStatus({ type: "error", msg: `ล้มเหลวในการสร้างชีท: ${errorText}` });
      }
    } catch (err: any) {
      setSheetStatus({ type: "error", msg: "ไม่สามารถสร้างชีทได้: " + err.message });
    } finally {
      setCreatingSheet(false);
    }
  };

  // Sync Submissions manually
  const handleSyncToSheets = async (submissionIds: string[]) => {
    if (!googleToken) {
      alert("กรุณาเชื่อมต่อ Google Account ด้านล่างเพื่ออัปเดตข้อมูลขึ้น Google Sheets!");
      return;
    }
    if (!settings?.googleSpreadsheetId) {
      alert("กรุณาสร้างหรือใส่รหัส Google Spreadsheet ID ในส่วนการตั้งค่าก่อนทำการซิงค์!");
      return;
    }

    setSyncingIds((prev) => [...prev, ...submissionIds]);

    try {
      const res = await fetch("/api/admin/submissions/sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": passcode,
        },
        body: JSON.stringify({
          googleToken,
          spreadsheetId: settings.googleSpreadsheetId,
          submissionIds,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setSubmissions(data.submissions);
          
          // Show quick alert
          const failed = data.results.filter((r: any) => !r.success);
          if (failed.length > 0) {
            alert(`ซิงค์ข้อมูลสำเร็จบางส่วน ล้มเหลว ${failed.length} แถว`);
          }
        }
      }
    } catch (err) {
      console.error("Sync error:", err);
    } finally {
      setSyncingIds((prev) => prev.filter((id) => !submissionIds.includes(id)));
    }
  };

  // Bulk sync all un-synced entries
  const handleSyncAllPending = () => {
    const pendingIds = submissions
      .filter((s) => s.syncStatus !== "synced")
      .map((s) => s.id);

    if (pendingIds.length === 0) {
      alert("ข้อมูลผู้สมัครทั้งหมดถูกซิงค์ขึ้น Google Sheets ครบถ้วนแล้ว!");
      return;
    }

    handleSyncToSheets(pendingIds);
  };

  // Export submissions to CSV for raw download
  const handleExportCSV = () => {
    if (submissions.length === 0) return;

    // Headers
    const headers = ["ID", "Registration Date", "Name", "Surname", "Nickname", "Province", "Occupation", "Phone", "Desired Date/Time", "Status", "Sync Status"];
    
    // Rows
    const rows = submissions.map(s => [
      s.id,
      new Date(s.createdAt).toLocaleString(),
      s.name,
      s.surname,
      s.nickname,
      s.province,
      s.occupation,
      s.phone,
      s.desiredDateTime,
      s.status,
      s.syncStatus
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(","))
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `submissions_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Admin Logout
  const handleAdminLogout = () => {
    sessionStorage.removeItem("admin_passcode");
    setIsAuthenticated(false);
    setSubmissions([]);
    setSettings(null);
  };

  // Rendering Password Login Screen
  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-20" id="login-container">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-[#A9AF94]/30 rounded-2xl p-8 shadow-md shadow-[#4A5D4E]/5"
        >
          <div className="w-12 h-12 bg-[#F9F9F7] border border-[#A9AF94]/35 rounded-xl flex items-center justify-center mx-auto mb-6">
            <Lock className="w-5 h-5 text-[#4A5D4E]" />
          </div>

          <div className="text-center mb-6">
            <h1 className="text-xl font-bold text-[#4A5D4E] font-serif-thai italic">เข้าสู่ระบบผู้ดูแลระบบ</h1>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              สแกนตรวจสอบข้อมูลสมัครเรียน, อัปเดตสิทธิ์, LINE Notify และซิงค์ไปยัง Google Sheets ของสถาบัน
            </p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[#A9AF94] uppercase tracking-widest block">รหัสผ่านผู้ดูแลระบบ (Passcode)</label>
              <input
                type="password"
                required
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="ป้อนรหัสผู้ดูแลระบบ (เริ่มต้น: 1234)"
                className="w-full border-b-2 border-gray-100 py-2 focus:border-[#4A5D4E] outline-none transition-colors text-sm text-slate-800 placeholder-slate-300"
              />
            </div>

            {authError && (
              <p className="text-xs font-semibold text-rose-500 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full bg-[#4A5D4E] text-[#FDFCF8] rounded-full py-3.5 px-6 text-xs font-bold hover:bg-[#3A493D] transition duration-150 shadow-md shadow-[#4A5D4E]/10 tracking-widest uppercase cursor-pointer"
            >
              ยืนยันรหัสผ่านเพื่อเข้าใช้งาน
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8" id="admin-dashboard">
      {/* Admin header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-100 pb-5">
        <div>
          <span className="text-[10px] bg-[#4A5D4E]/10 text-[#4A5D4E] font-bold px-2.5 py-1 rounded-full tracking-wider uppercase inline-block">
            Admin Panel
          </span>
          <h1 className="text-2xl font-bold text-[#4A5D4E] tracking-tight font-serif-thai italic mt-1.5">
            ระบบจัดการและควบคุมใบสมัครเรียน
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {/* Tab togglers */}
          <div className="bg-[#F9F9F7] p-1 rounded-full flex gap-1 border border-[#A9AF94]/25">
            <button
              onClick={() => setActiveTab("submissions")}
              className={`px-4 py-2 rounded-full text-xs font-bold transition duration-150 cursor-pointer ${
                activeTab === "submissions"
                  ? "bg-[#4A5D4E] text-[#FDFCF8] shadow-sm"
                  : "text-[#5D6F61] hover:text-[#4A5D4E]"
              }`}
            >
              รายชื่อผู้สมัคร ({submissions.length})
            </button>
            <button
              onClick={() => setActiveTab("settings")}
              className={`px-4 py-2 rounded-full text-xs font-bold transition duration-150 cursor-pointer ${
                activeTab === "settings"
                  ? "bg-[#4A5D4E] text-[#FDFCF8] shadow-sm"
                  : "text-[#5D6F61] hover:text-[#4A5D4E]"
              }`}
            >
              การตั้งค่าและระบบเสริม
            </button>
          </div>

          {/* Logout */}
          <button
            onClick={handleAdminLogout}
            className="border border-[#A9AF94]/30 hover:bg-[#F9F9F7] rounded-full px-4 py-2 text-[#5D6F61] transition text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            title="ออกจากระบบแอดมิน"
          >
            <LogOut className="w-4 h-4" />
            ออกจากระบบ
          </button>
        </div>
      </div>

      {/* SUBMISSIONS TAB CONTENT */}
      {activeTab === "submissions" && (
        <div className="space-y-6" id="submissions-tab">
          {/* Metrics bar */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4" id="stats-grid">
            <div className="bg-white border border-[#A9AF94]/20 rounded-xl p-5 shadow-sm">
              <p className="text-[10px] font-bold text-[#A9AF94] uppercase tracking-widest">ผู้สมัครทั้งหมด</p>
              <p className="text-2xl font-bold text-[#4A5D4E] font-serif-thai italic mt-1">{submissions.length} คน</p>
            </div>
            <div className="bg-white border border-[#A9AF94]/20 rounded-xl p-5 shadow-sm">
              <p className="text-[10px] font-bold text-[#5D6F61] uppercase tracking-widest">รอตรวจสอบสิทธิ์</p>
              <p className="text-2xl font-bold text-[#4A5D4E] font-serif-thai italic mt-1">
                {submissions.filter((s) => s.status === "pending").length} คน
              </p>
            </div>
            <div className="bg-white border border-[#A9AF94]/20 rounded-xl p-5 shadow-sm">
              <p className="text-[10px] font-bold text-[#4A5D4E] uppercase tracking-widest">ยืนยันรับสิทธิ์แล้ว</p>
              <p className="text-2xl font-bold text-[#4A5D4E] font-serif-thai italic mt-1">
                {submissions.filter((s) => s.status === "approved").length} คน
              </p>
            </div>
            <div className="bg-white border border-[#A9AF94]/20 rounded-xl p-5 shadow-sm">
              <p className="text-[10px] font-bold text-[#A9AF94] uppercase tracking-widest font-mono">ซิงค์ Sheets แล้ว</p>
              <p className="text-2xl font-bold text-[#4A5D4E] font-serif-thai italic mt-1">
                {submissions.filter((s) => s.syncStatus === "synced").length} / {submissions.length} คน
              </p>
            </div>
          </div>

          {/* Search, Filter & Actions bar */}
          <div className="bg-white border border-[#A9AF94]/20 rounded-xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-[#A9AF94] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="ค้นหาชื่อ, เบอร์โทร..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-[#FDFCF8] border border-[#A9AF94]/25 focus:border-[#4A5D4E] focus:bg-white rounded-full py-1.5 pl-9 pr-4 text-xs text-slate-800 placeholder-slate-300 transition outline-none w-52"
                />
              </div>

              {/* Status filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-[#FDFCF8] border border-[#A9AF94]/25 rounded-full py-1.5 px-3.5 text-xs text-[#5D6F61] font-bold outline-none transition cursor-pointer"
              >
                <option value="all">สถานะสมัคร: ทั้งหมด</option>
                <option value="pending">สถานะสมัคร: รอตรวจสอบ</option>
                <option value="approved">สถานะสมัคร: ยืนยันแล้ว</option>
                <option value="rejected">สถานะสมัคร: ปฏิเสธ</option>
              </select>

              {/* Sync filter */}
              <select
                value={syncFilter}
                onChange={(e) => setSyncFilter(e.target.value)}
                className="bg-[#FDFCF8] border border-[#A9AF94]/25 rounded-full py-1.5 px-3.5 text-xs text-[#5D6F61] font-bold outline-none transition cursor-pointer"
              >
                <option value="all">สถานะซิงค์ Sheets: ทั้งหมด</option>
                <option value="synced">ซิงค์ Sheets: สำเร็จแล้ว</option>
                <option value="pending">ซิงค์ Sheets: รอซิงค์</option>
                <option value="failed">ซิงค์ Sheets: ล้มเหลว</option>
              </select>

              {/* Refresh submissions */}
              <button
                onClick={() => loadSubmissions()}
                disabled={loadingSubmissions}
                className="bg-[#F9F9F7] hover:bg-[#FDFCF8] border border-[#A9AF94]/25 p-2 rounded-full text-[#4A5D4E] transition active:scale-95 disabled:opacity-50 cursor-pointer"
                title="รีเฟรชข้อมูล"
              >
                <RefreshCw className={`w-4 h-4 ${loadingSubmissions ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="flex items-center gap-3">
              {/* Sync bulk sheets */}
              <button
                onClick={handleSyncAllPending}
                disabled={!googleToken || !settings?.googleSpreadsheetId}
                className="bg-[#4A5D4E] hover:bg-[#3A493D] text-[#FDFCF8] rounded-full py-2 px-4 text-xs font-bold transition flex items-center gap-1.5 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                อัปเดตชีททั้งหมด ({submissions.filter((s) => s.syncStatus !== "synced").length})
              </button>

              {/* CSV Export */}
              <button
                onClick={handleExportCSV}
                className="border border-[#A9AF94]/30 hover:bg-[#FDFCF8] text-[#5D6F61] rounded-full py-2 px-4 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                ส่งออก CSV
              </button>
            </div>
          </div>

          {/* Submissions Table / Grid */}
          {loadingSubmissions ? (
            <div className="flex flex-col items-center justify-center py-20 text-[#4A5D4E] bg-white border border-[#A9AF94]/20 rounded-xl shadow-sm">
              <div className="w-8 h-8 border-3 border-[#A9AF94]/20 border-t-[#4A5D4E] rounded-full animate-spin mb-3"></div>
              <p className="text-xs font-medium font-serif-thai">กำลังดึงข้อมูลใบสมัครล่าสุด...</p>
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="text-center py-16 bg-white border border-[#A9AF94]/20 rounded-xl shadow-sm text-slate-500">
              <AlertTriangle className="w-10 h-10 text-[#A9AF94]/40 mx-auto mb-3" />
              <p className="font-semibold text-slate-800 text-sm">ไม่พบข้อมูลผู้สมัคร</p>
              <p className="text-xs text-slate-400 mt-1">ลองเปลี่ยนคำค้นหาหรือตัวกรอง หรือคลิกรีเฟรชข้อมูล</p>
            </div>
          ) : (
            <div className="bg-white border border-[#A9AF94]/20 rounded-xl overflow-hidden shadow-sm" id="submissions-table-wrapper">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F9F9F7] border-b border-[#A9AF94]/15 text-[#5D6F61] text-xs font-bold tracking-wider">
                      <th className="py-3 px-4">รหัส / วันเวลา</th>
                      <th className="py-3 px-4">ผู้สมัคร</th>
                      <th className="py-3 px-4">จังหวัด / อาชีพ</th>
                      <th className="py-3 px-4">วันเวลาสะดวกเรียน</th>
                      <th className="py-3 px-4 text-center">สลิป</th>
                      <th className="py-3 px-4 text-center">สถานะ</th>
                      <th className="py-3 px-4 text-center">Google Sheets</th>
                      <th className="py-3 px-4 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm text-slate-700">
                    {filteredSubmissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-[#FDFCF8]/40 transition">
                        {/* ID / Date */}
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-[#4A5D4E] block font-mono text-xs">{sub.id}</span>
                          <span className="text-[11px] text-slate-400 mt-0.5 block font-mono">
                            {new Date(sub.createdAt).toLocaleDateString("th-TH")} {new Date(sub.createdAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </td>

                        {/* Name / Phone */}
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800">
                            {sub.name} {sub.surname} <span className="text-[#A9AF94] font-normal text-xs">({sub.nickname})</span>
                          </div>
                          <div className="text-xs text-slate-400 font-mono mt-0.5">{sub.phone}</div>
                        </td>

                        {/* Province / Job */}
                        <td className="py-3.5 px-4 text-xs">
                          <div className="font-semibold text-slate-700">{sub.province}</div>
                          <div className="text-slate-400 mt-0.5">{sub.occupation}</div>
                        </td>

                        {/* Class time */}
                        <td className="py-3.5 px-4 text-xs text-slate-500 leading-relaxed max-w-[150px] truncate" title={sub.desiredDateTime}>
                          {sub.desiredDateTime}
                        </td>

                        {/* Slip indicator */}
                        <td className="py-3.5 px-4 text-center">
                          {sub.slipBase64 ? (
                            <button
                              onClick={() => setSelectedSub(sub)}
                              className="bg-[#4A5D4E]/10 border border-[#A9AF94]/20 hover:bg-[#4A5D4E]/20 text-[#4A5D4E] text-[11px] font-bold py-1 px-2.5 rounded-full transition inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              ดูสลิป
                            </button>
                          ) : (
                            <span className="text-rose-500 text-xs font-semibold">ไม่มี</span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 text-center">
                          {sub.status === "approved" ? (
                            <span className="bg-[#4A5D4E]/10 border border-[#4A5D4E]/20 text-[#4A5D4E] text-xs font-semibold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#4A5D4E] inline-block animate-pulse"></span>
                              อนุมัติแล้ว
                            </span>
                          ) : sub.status === "rejected" ? (
                            <span className="bg-rose-50 border border-rose-100 text-rose-700 text-xs font-semibold px-2 py-0.5 rounded-full">
                              ไม่ผ่านสิทธิ์
                            </span>
                          ) : (
                            <span className="bg-amber-50 border border-amber-100 text-amber-700 text-xs font-semibold px-2 py-0.5 rounded-full">
                              รอตรวจสอบ
                            </span>
                          )}
                        </td>

                        {/* Sync Status */}
                        <td className="py-3.5 px-4 text-center">
                          {sub.syncStatus === "synced" ? (
                            <span className="text-[#4A5D4E] text-xs font-bold flex items-center justify-center gap-1">
                              <Check className="w-4 h-4" />
                              ซิงค์แล้ว
                            </span>
                          ) : sub.syncStatus === "failed" ? (
                            <button
                              onClick={() => handleSyncToSheets([sub.id])}
                              disabled={syncingIds.includes(sub.id) || !googleToken}
                              className="text-rose-600 hover:text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                              title={sub.syncError || "คลิกเพื่อลองใหม่"}
                            >
                              {syncingIds.includes(sub.id) ? (
                                <RefreshCw className="w-3 h-3 animate-spin" />
                              ) : (
                                <RefreshCw className="w-3 h-3" />
                              )}
                              ล้มเหลว (ลองใหม่)
                            </button>
                          ) : (
                            <button
                              onClick={() => handleSyncToSheets([sub.id])}
                              disabled={syncingIds.includes(sub.id) || !googleToken}
                              className="text-[#4A5D4E] hover:text-[#3A493D] text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                            >
                              {syncingIds.includes(sub.id) ? (
                                <RefreshCw className="w-3 h-3 animate-spin" />
                              ) : (
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                              )}
                              ส่งขึ้นชีท
                            </button>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleStatusChange(sub.id, "approved")}
                              className="hover:bg-[#4A5D4E]/10 border border-[#A9AF94]/20 p-1.5 rounded-lg text-[#4A5D4E] transition active:scale-95 cursor-pointer"
                              title="อนุมัติและยืนยันสิทธิ์เรียน"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleStatusChange(sub.id, "rejected")}
                              className="hover:bg-rose-50 border border-rose-100 p-1.5 rounded-lg text-rose-600 transition active:scale-95 cursor-pointer"
                              title="ปฏิเสธสิทธิ์"
                            >
                              <X className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteSubmission(sub.id)}
                              className="hover:bg-slate-100 border border-slate-200/50 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition active:scale-95 cursor-pointer"
                              title="ลบข้อมูล"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SETTINGS TAB CONTENT */}
      {activeTab === "settings" && editingSettings && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-fade-in" id="settings-tab">
          {/* General Course & Bank Settings */}
          <div className="lg:col-span-7 bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-6">
            <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
              <Settings className="w-5 h-5 text-slate-500" />
              <h2 className="text-lg font-bold text-slate-900 font-display">แก้ไขข้อมูลหลักสูตรและโอนเงิน</h2>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">ชื่อหลักสูตร / คอร์สเรียน</label>
                <input
                  type="text"
                  name="courseName"
                  required
                  value={editingSettings.courseName}
                  onChange={handleSettingsChange}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-slate-300 focus:bg-white rounded-xl py-2.5 px-3.5 text-sm text-slate-800 outline-none transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">ราคาค่าสมัครคอร์ส (บาท)</label>
                  <input
                    type="number"
                    name="coursePrice"
                    required
                    value={editingSettings.coursePrice}
                    onChange={handleSettingsChange}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-slate-300 focus:bg-white rounded-xl py-2.5 px-3.5 text-sm text-slate-800 outline-none transition"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">เบอร์พร้อมเพย์ (PromptPay ID)</label>
                  <input
                    type="text"
                    name="promptPayId"
                    required
                    value={editingSettings.promptPayId}
                    onChange={handleSettingsChange}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-slate-300 focus:bg-white rounded-xl py-2.5 px-3.5 text-sm text-slate-800 outline-none transition"
                  />
                </div>
              </div>

              <div className="border-t border-slate-50 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">ชื่อธนาคาร</label>
                  <input
                    type="text"
                    name="bankName"
                    required
                    value={editingSettings.bankName}
                    onChange={handleSettingsChange}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-slate-300 focus:bg-white rounded-xl py-2.5 px-3.5 text-sm text-slate-800 outline-none transition"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">ชื่อบัญชีโอนเงิน</label>
                  <input
                    type="text"
                    name="bankAccountName"
                    required
                    value={editingSettings.bankAccountName}
                    onChange={handleSettingsChange}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-slate-300 focus:bg-white rounded-xl py-2.5 px-3.5 text-sm text-slate-800 outline-none transition"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">เลขบัญชีธนาคาร</label>
                  <input
                    type="text"
                    name="bankAccountNumber"
                    required
                    value={editingSettings.bankAccountNumber}
                    onChange={handleSettingsChange}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-slate-300 focus:bg-white rounded-xl py-2.5 px-3.5 text-sm text-slate-800 outline-none transition"
                  />
                </div>
              </div>

              <div className="space-y-1.5 border-t border-slate-50 pt-4">
                <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">รหัสเข้าหลังบ้านผู้ดูแลระบบ (Admin Passcode)</label>
                <input
                  type="text"
                  name="adminPasscode"
                  required
                  value={editingSettings.adminPasscode}
                  onChange={handleSettingsChange}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-slate-300 focus:bg-white rounded-xl py-2.5 px-3.5 text-sm text-slate-800 outline-none transition"
                />
              </div>

              {saveStatus && (
                <p className={`text-xs font-bold flex items-center gap-1 ${saveStatus.type === "success" ? "text-emerald-600" : "text-rose-500"}`}>
                  <Check className="w-4 h-4" />
                  {saveStatus.msg}
                </p>
              )}

              <button
                type="submit"
                disabled={savingSettings}
                className="bg-slate-900 text-white rounded-xl py-2.5 px-5 text-sm font-semibold hover:bg-slate-800 transition disabled:opacity-50"
              >
                {savingSettings ? "กำลังบันทึกการตั้งค่า..." : "บันทึกการตั้งค่าทั้งหมด"}
              </button>
            </form>
          </div>

          {/* Integrations Dashboard (LINE Notify & Google Sheets) */}
          <div className="lg:col-span-5 space-y-6">
            {/* LINE Notify Integration */}
            <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-4">
              <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
                <Bell className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900 font-display">ระบบแจ้งเตือน LINE Notify</h2>
              </div>
              
              <p className="text-xs text-slate-500 leading-relaxed">
                รับการแจ้งเตือนทันทีเข้าสมาร์ทโฟนหรือห้องแชทกลุ่มเมื่อมีผู้สมัครกรอกข้อมูลเรียนและแนบสลิปเรียบร้อยแล้ว
              </p>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block">LINE Notify Token</label>
                  <input
                    type="password"
                    name="lineNotifyToken"
                    placeholder="กรอกสิทธิ์เข้าใช้งาน LINE Token"
                    value={editingSettings.lineNotifyToken}
                    onChange={handleSettingsChange}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-slate-300 focus:bg-white rounded-xl py-2 px-3 text-xs text-slate-800 outline-none transition font-mono"
                  />
                </div>

                {lineTestResult && (
                  <p className={`text-xs font-semibold ${lineTestResult.success ? "text-emerald-600" : "text-rose-500"}`}>
                    {lineTestResult.msg}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleTestLineNotify}
                    disabled={testingLine || !editingSettings.lineNotifyToken}
                    className="bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold py-2 px-4 rounded-xl transition active:scale-95 disabled:opacity-50"
                  >
                    {testingLine ? "กำลังส่งทดสอบ..." : "ทดสอบส่งแจ้งเตือนเข้า LINE"}
                  </button>
                </div>
              </div>
            </div>

            {/* Google Sheets Integration */}
            <div className="bg-white border border-slate-100 rounded-xl p-6 shadow-sm space-y-4">
              <div className="border-b border-slate-100 pb-3 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900 font-display">เชื่อมต่อ Google Sheets</h2>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                ซิงค์ข้อมูลผู้สมัครไปเก็บบนสเปรดชีตอัตโนมัติ เพื่อนำไปเปิดสิทธิ์ ทำรายงาน หรือจัดระเบียบข้อมูลได้อย่างมีประสิทธิภาพ
              </p>

              <div className="space-y-4">
                {/* Connection status */}
                {!googleUser ? (
                  <button
                    onClick={handleGoogleLogin}
                    className="w-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 text-indigo-700 text-xs font-bold py-2.5 px-4 rounded-xl transition flex items-center justify-center gap-2 shadow-sm"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    เชื่อมต่อบัญชี Google Account
                  </button>
                ) : (
                  <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-3 flex justify-between items-center text-xs">
                    <div className="truncate">
                      <p className="font-bold text-emerald-800">เชื่อมต่อสำเร็จ</p>
                      <p className="text-slate-500 truncate mt-0.5">{googleUser.email}</p>
                    </div>
                    <button
                      onClick={handleGoogleLogout}
                      className="text-rose-600 hover:text-rose-700 font-bold font-display cursor-pointer"
                    >
                      ยกเลิกเชื่อมต่อ
                    </button>
                  </div>
                )}

                {/* Google Spreadsheet config */}
                <div className="space-y-3 pt-2 border-t border-slate-50">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block">Google Spreadsheet ID</label>
                    <input
                      type="text"
                      name="googleSpreadsheetId"
                      placeholder="ใส่ ID ตารางของคุณ หรือคลิกสร้างอัตโนมัติด้านล่าง"
                      value={editingSettings.googleSpreadsheetId}
                      onChange={handleSettingsChange}
                      className="w-full bg-slate-50 border border-slate-200 focus:border-slate-300 focus:bg-white rounded-xl py-2 px-3 text-xs text-slate-800 outline-none transition font-mono"
                    />
                  </div>

                  {settings?.googleSpreadsheetId && (
                    <a
                      href={`https://docs.google.com/spreadsheets/d/${settings.googleSpreadsheetId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 mt-1"
                    >
                      เปิด Google Spreadsheet ของสถาบันในแท็บใหม่
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {sheetStatus && (
                    <p className={`text-xs font-semibold ${sheetStatus.type === "success" ? "text-emerald-600" : "text-rose-500"}`}>
                      {sheetStatus.msg}
                    </p>
                  )}

                  {googleUser && (
                    <button
                      type="button"
                      onClick={handleCreateGoogleSheet}
                      disabled={creatingSheet}
                      className="w-full border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold py-2 px-4 rounded-xl transition disabled:opacity-50"
                    >
                      {creatingSheet ? "กำลังเตรียมโครงสร้างตาราง..." : "✨ สร้างสเปรดชีตใบสมัครใหม่อัตโนมัติ"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL LIGHTBOX MODAL */}
      <AnimatePresence>
        {selectedSub && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto"
            onClick={() => setSelectedSub(null)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-white border border-slate-100 rounded-2xl max-w-4xl w-full p-6 shadow-xl grid grid-cols-1 md:grid-cols-2 gap-6 relative"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Left Column: Form Details */}
              <div className="space-y-5">
                <div className="border-b border-slate-100 pb-3">
                  <span className="font-bold text-slate-400 font-mono text-xs uppercase">รายละเอียดผู้สมัคร</span>
                  <h3 className="text-xl font-bold text-slate-900 mt-1 font-display">
                    {selectedSub.name} {selectedSub.surname}
                  </h3>
                </div>

                <div className="space-y-3.5 text-sm text-slate-700">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-slate-400 font-semibold uppercase">ชื่อเล่น</p>
                      <p className="font-semibold text-slate-800 mt-0.5">{selectedSub.nickname}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-semibold uppercase">จังหวัด</p>
                      <p className="font-semibold text-slate-800 mt-0.5">{selectedSub.province}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-slate-400 font-semibold uppercase">อาชีพ</p>
                      <p className="font-semibold text-slate-800 mt-0.5">{selectedSub.occupation}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-semibold uppercase">เบอร์โทรศัพท์ติดต่อ</p>
                      <p className="font-bold font-mono text-indigo-600 text-base mt-0.5">{selectedSub.phone}</p>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400 font-semibold uppercase">วันเวลาที่อยากเรียน (สะดวกที่สุด)</p>
                    <p className="font-semibold text-slate-800 mt-0.5 bg-slate-50 border border-slate-100 p-2.5 rounded-xl text-xs leading-relaxed">
                      {selectedSub.desiredDateTime}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-slate-400 font-semibold uppercase">สมัครเมื่อวันที่</p>
                      <p className="font-semibold text-slate-600 mt-0.5 text-xs">
                        {new Date(selectedSub.createdAt).toLocaleString("th-TH")}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-semibold uppercase">สถานะใบสมัคร</p>
                      <div className="mt-1">
                        {selectedSub.status === "approved" ? (
                          <span className="bg-emerald-50 text-emerald-700 text-xs font-semibold px-2 py-1 rounded-full">อนุมัติเรียบร้อย</span>
                        ) : selectedSub.status === "rejected" ? (
                          <span className="bg-rose-50 text-rose-700 text-xs font-semibold px-2 py-1 rounded-full">ปฏิเสธสิทธิ์</span>
                        ) : (
                          <span className="bg-amber-50 text-amber-700 text-xs font-semibold px-2 py-1 rounded-full">รอการตรวจสอบ</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sub Action shortcuts inside detail window */}
                <div className="pt-5 border-t border-slate-100 flex items-center gap-3">
                  <button
                    onClick={() => {
                      handleStatusChange(selectedSub.id, "approved");
                      setSelectedSub(null);
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl py-2 px-4 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
                  >
                    <Check className="w-4 h-4" />
                    อนุมัติเข้าเรียน
                  </button>
                  <button
                    onClick={() => {
                      handleStatusChange(selectedSub.id, "rejected");
                      setSelectedSub(null);
                    }}
                    className="border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl py-2 px-4 text-xs font-bold transition"
                  >
                    <X className="w-4 h-4" />
                    ปฏิเสธสิทธิ์
                  </button>
                  <button
                    onClick={() => {
                      handleDeleteSubmission(selectedSub.id);
                    }}
                    className="border border-transparent hover:bg-rose-50 text-rose-600 hover:text-rose-700 rounded-xl py-2 px-3 text-xs font-bold transition ml-auto"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Right Column: Slip Lightbox Image */}
              <div className="bg-slate-50 rounded-xl border border-slate-100 p-4 flex flex-col items-center justify-center min-h-[300px]">
                <p className="text-xs font-bold tracking-wider text-slate-400 uppercase mb-3">หลักฐานสลิปการโอนเงิน</p>
                {selectedSub.slipBase64 ? (
                  <div className="relative overflow-hidden rounded-lg bg-white border border-slate-200 max-h-[380px] w-full flex items-center justify-center shadow-sm">
                    <img
                      src={selectedSub.slipBase64}
                      alt="Payment Slip Proof"
                      className="max-h-[380px] w-auto object-contain cursor-zoom-in"
                      onClick={() => window.open(selectedSub.slipBase64, "_blank")}
                      title="คลิกเพื่อขยายดูเต็มจอในแท็บใหม่"
                    />
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 italic">ไม่มีข้อมูลภาพหลักฐาน</p>
                )}
                <p className="text-[10px] text-slate-400 mt-2">* ท่านสามารถคลิกรูปสลิปเพื่อดูขยายขนาดจริงในแท็บใหม่ได้</p>
              </div>

              {/* Close corner button */}
              <button
                onClick={() => setSelectedSub(null)}
                className="absolute top-4 right-4 bg-slate-100 hover:bg-slate-200 p-1.5 rounded-full text-slate-500 transition active:scale-95"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
