import React, { useState, useEffect } from "react";
import RegistrationForm from "./components/RegistrationForm";
import AdminDashboard from "./components/AdminDashboard";
import { GraduationCap, Lock, LayoutDashboard, FileText } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [view, setView] = useState<"public" | "admin">("public");

  useEffect(() => {
    // Support direct loading of admin panel via query parameter: ?admin=true
    const params = new URLSearchParams(window.location.search);
    if (params.get("admin") === "true" || params.get("id")) {
      setView("admin");
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#FDFCF8] text-[#2D2D2D] flex flex-col select-none" id="app-root">
      {/* Top Refined Header */}
      <header className="bg-[#FDFCF8]/95 border-b border-[#A9AF94]/20 sticky top-0 z-40 backdrop-blur-sm" id="app-header">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          {/* Logo / Brand */}
          <div 
            onClick={() => setView("public")} 
            className="flex items-center gap-2.5 cursor-pointer hover:opacity-90 active:scale-98 transition"
            id="brand-logo"
          >
            <div className="w-10 h-10 bg-[#4A5D4E] text-white rounded-xl flex items-center justify-center shadow-md shadow-[#4A5D4E]/10">
              <GraduationCap className="w-5.5 h-5.5 text-[#FDFCF8]" />
            </div>
            <div>
              <span className="font-bold text-[#4A5D4E] text-lg font-serif-thai block leading-none tracking-wide">EDU REGIST</span>
              <span className="text-[9px] text-[#A9AF94] font-bold tracking-widest uppercase mt-1 block">Online Registration</span>
            </div>
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center gap-2" id="nav-controls">
            <button
              onClick={() => {
                setView("public");
                // Remove query parameters cleanly
                window.history.pushState({}, document.title, window.location.pathname);
              }}
              className={`px-4.5 py-2 rounded-full text-xs font-bold transition-all duration-150 flex items-center gap-1.5 cursor-pointer ${
                view === "public"
                  ? "bg-[#4A5D4E] text-white shadow-sm hover:bg-[#3A493D]"
                  : "text-[#5D6F61] hover:text-[#4A5D4E] hover:bg-[#F9F9F7]"
              }`}
              id="nav-to-public"
            >
              <FileText className="w-3.5 h-3.5" />
              ฟอร์มสมัครเรียน
            </button>
            <button
              onClick={() => setView("admin")}
              className={`px-4.5 py-2 rounded-full text-xs font-bold transition-all duration-150 flex items-center gap-1.5 cursor-pointer ${
                view === "admin"
                  ? "bg-[#4A5D4E] text-white shadow-sm hover:bg-[#3A493D]"
                  : "text-[#5D6F61] hover:text-[#4A5D4E] hover:bg-[#F9F9F7]"
              }`}
              id="nav-to-admin"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              หลังบ้านแอดมิน
            </button>
          </div>
        </div>
      </header>

      {/* Main Viewport Content with Animations */}
      <main className="flex-1" id="main-content">
        <AnimatePresence mode="wait">
          {view === "public" ? (
            <motion.div
              key="public-view"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
            >
              <RegistrationForm />
            </motion.div>
          ) : (
            <motion.div
              key="admin-view"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.15 }}
            >
              <AdminDashboard />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Details */}
      <footer className="bg-[#4A5D4E] text-[#D1D5C8] border-t border-[#A9AF94]/20 py-8 mt-16 text-center text-xs" id="app-footer">
        <div className="max-w-7xl mx-auto px-4 space-y-2.5">
          <p className="font-semibold tracking-wider font-serif-thai text-[#FDFCF8] text-sm">EDU REGIST SYSTEM</p>
          <p className="font-light text-[#A9AF94]">© {new Date().getFullYear()} Academy Institute. All rights reserved.</p>
          <p className="text-[10px] text-[#A9AF94] max-w-xl mx-auto font-light leading-relaxed">
            ระบบรับสมัครเรียนอัตโนมัติ เชื่อมต่อ Google Sheets สเปรดชีตหลักสูตร และ LINE Notify แจ้งเตือนแอดมินทันทีเรียลไทม์
          </p>
        </div>
      </footer>
    </div>
  );
}
