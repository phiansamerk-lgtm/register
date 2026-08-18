import React, { useState, useEffect } from "react";
import { provinces } from "../data/provinces";
import { Submission } from "../types";
import { 
  User, MapPin, Briefcase, Phone, Calendar, 
  Upload, CheckCircle, AlertCircle, Copy, Check, Info, FileText 
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface PublicSettings {
  courseName: string;
  coursePrice: number;
  promptPayId: string;
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
}

export default function RegistrationForm() {
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [formData, setFormData] = useState({
    name: "",
    surname: "",
    nickname: "",
    province: "",
    occupation: "",
    phone: "",
    desiredDateTime: "",
  });

  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [slipPreview, setSlipPreview] = useState<string | null>(null);
  const [slipBase64, setSlipBase64] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ success: boolean; submission?: Submission; error?: string } | null>(null);

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        setSettings(data);
        setLoadingSettings(false);
      })
      .catch((err) => {
        console.error("Failed to load settings:", err);
        setLoadingSettings(false);
      });
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCopyBank = () => {
    if (!settings) return;
    navigator.clipboard.writeText(settings.bankAccountNumber.replace(/-/g, ""));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("กรุณาเลือกไฟล์รูปภาพเท่านั้น (PNG, JPG, JPEG)");
      return;
    }
    
    // Limit to 10MB
    if (file.size > 10 * 1024 * 1024) {
      alert("ขนาดไฟล์ใหญ่เกินไป กรุณาอัปโหลดไฟล์ขนาดไม่เกิน 10MB");
      return;
    }

    setSlipFile(file);

    // Create preview URL
    const reader = new FileReader();
    reader.onloadend = () => {
      setSlipPreview(reader.result as string);
      setSlipBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleRemoveSlip = () => {
    setSlipFile(null);
    setSlipPreview(null);
    setSlipBase64(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name || !formData.surname || !formData.nickname || !formData.province || !formData.occupation || !formData.phone || !formData.desiredDateTime) {
      alert("กรุณากรอกข้อมูลให้ครบทุกช่อง");
      return;
    }

    if (!slipBase64) {
      alert("กรุณาแนบหลักฐานสลิปการชำระเงิน");
      return;
    }

    setSubmitting(true);
    setSubmitResult(null);

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          slipBase64,
        }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setSubmitResult({ success: true, submission: data.submission });
        // Clear form
        setFormData({
          name: "",
          surname: "",
          nickname: "",
          province: "",
          occupation: "",
          phone: "",
          desiredDateTime: "",
        });
        setSlipFile(null);
        setSlipPreview(null);
        setSlipBase64(null);
      } else {
        setSubmitResult({ success: false, error: data.error || "เกิดข้อผิดพลาดในการส่งข้อมูล" });
      }
    } catch (err: any) {
      setSubmitResult({ success: false, error: "ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้ในขณะนี้" });
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingSettings) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-[#4A5D4E]" id="loading-container">
        <div className="w-10 h-10 border-4 border-[#A9AF94]/20 border-t-[#4A5D4E] rounded-full animate-spin mb-4" id="loading-spinner"></div>
        <p className="text-sm font-medium font-serif-thai">กำลังดึงข้อมูลหลักสูตร...</p>
      </div>
    );
  }

  const courseTitle = settings?.courseName || "แบบฟอร์มสมัครเรียน e book จาก AI vision academy";
  const coursePriceText = settings ? `${settings.coursePrice.toLocaleString()} บาท` : "990 บาท";

  return (
    <div className="max-w-6xl mx-auto px-4 py-8" id="form-container">
      <AnimatePresence mode="wait">
        {submitResult?.success ? (
          <motion.div
            key="success-card"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white border border-[#A9AF94]/30 rounded-2xl p-8 md:p-10 text-center shadow-md shadow-[#4A5D4E]/5 max-w-xl mx-auto"
            id="success-card"
          >
            <div className="w-16 h-16 bg-[#F9F9F7] border border-[#A9AF94]/40 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10 text-[#4A5D4E]" />
            </div>
            <h2 className="text-2xl md:text-3xl font-bold text-[#4A5D4E] mb-2 font-serif-thai italic">ส่งข้อมูลการสมัครเรียนสำเร็จ!</h2>
            <p className="text-slate-600 mb-6 text-sm leading-relaxed">
              ระบบได้ลงทะเบียนข้อมูลผู้สมัครของคุณเรียบร้อยแล้ว รหัสผู้สมัครของคุณคือ <strong className="text-[#4A5D4E] font-bold font-mono">{submitResult.submission?.id}</strong>
            </p>

            <div className="bg-[#FDFCF8] rounded-xl p-5 mb-8 text-left text-sm space-y-3.5 border border-[#A9AF94]/30">
              <div className="flex justify-between py-1 border-b border-[#A9AF94]/10">
                <span className="text-slate-500 font-medium">ชื่อ-นามสกุล</span>
                <span className="text-[#2D2D2D] font-bold">{submitResult.submission?.name} {submitResult.submission?.surname}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#A9AF94]/10">
                <span className="text-slate-500 font-medium">เบอร์โทรศัพท์</span>
                <span className="text-[#2D2D2D] font-mono font-bold">{submitResult.submission?.phone}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#A9AF94]/10">
                <span className="text-slate-500 font-medium">วันเวลาที่สมัครเรียน</span>
                <span className="text-[#2D2D2D] font-bold">{submitResult.submission?.desiredDateTime}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500 font-medium">สถานะ</span>
                <span className="text-[#4A5D4E] font-bold flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#4A5D4E] inline-block animate-pulse"></span>
                  รอแอดมินตรวจสอบสลิปโอนเงิน
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#A9AF94] mb-8 leading-relaxed max-w-sm mx-auto">
              * ทีมงานได้รับการแจ้งเตือนเรียบร้อยแล้ว และจะทำการยืนยันสิทธิ์ของท่านพร้อมอัปเดตสเปรดชีตทันที
            </p>

            <button
              onClick={() => setSubmitResult(null)}
              className="w-full bg-[#4A5D4E] text-[#FDFCF8] rounded-full py-3.5 px-6 text-xs font-bold hover:bg-[#3A493D] transition duration-150 shadow-md shadow-[#4A5D4E]/10 tracking-widest uppercase cursor-pointer"
              id="back-button"
            >
              สมัครเรียนหลักสูตรเพิ่ม / สมัครใหม่อีกครั้ง
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="registration-form"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-8"
          >
            {/* Split layout inspired by Natural Tones Theme */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white border border-[#A9AF94]/25 rounded-2xl overflow-hidden shadow-md shadow-[#4A5D4E]/5" id="main-form">
              
              {/* Left Column - Beautiful Brand info & steps */}
              <div className="lg:col-span-5 bg-[#4A5D4E] p-8 lg:p-11 flex flex-col justify-between text-[#FDFCF8] relative overflow-hidden" id="left-brand-sidebar">
                {/* Decorative background shape */}
                <div className="absolute -right-16 -bottom-16 w-48 h-48 rounded-full bg-[#5D6F61]/30 pointer-events-none"></div>
                <div className="absolute -left-10 -top-10 w-32 h-32 rounded-full bg-[#5D6F61]/20 pointer-events-none"></div>

                <div className="space-y-8 relative z-10">
                  <div className="w-12 h-1 bg-[#A9AF94]"></div>
                  
                  <div className="space-y-3">
                    <span className="text-[10px] bg-[#5D6F61] text-[#FDFCF8] px-2.5 py-1 rounded-full font-bold tracking-widest uppercase">
                      The Academy Masterclass
                    </span>
                    <h1 className="text-3xl font-bold font-serif-thai leading-tight italic">
                      {courseTitle}
                    </h1>
                    <p className="text-sm text-[#D1D5C8] font-light leading-relaxed">
                      ยกระดับทักษะของคุณสู่ระดับมืออาชีพ กับหลักสูตรที่ออกแบบมาเพื่อเน้นปฏิบัติจริง ตอบโจทย์ทุกการประยุกต์ใช้งาน
                    </p>
                  </div>

                  {/* Course price display */}
                  <div className="bg-[#5D6F61]/50 border border-[#A9AF94]/30 rounded-xl p-4.5 space-y-1">
                    <p className="text-[10px] text-[#A9AF94] font-bold uppercase tracking-wider">ค่าสมัครเข้าเรียนราคาพิเศษ</p>
                    <p className="text-3xl font-bold font-serif-thai text-[#FDFCF8]">{coursePriceText}</p>
                    <p className="text-[11px] text-[#D1D5C8] font-light">* ชำระเงินโอนเต็มจำนวนเพื่อล็อกอินสิทธิ์เรียน</p>
                  </div>

                  {/* Steps list */}
                  <div className="space-y-6 pt-4">
                    <div className="flex gap-3.5">
                      <div className="w-7 h-7 rounded-full bg-[#5D6F61] border border-[#A9AF94]/40 flex items-center justify-center text-xs font-bold shrink-0">
                        01
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#FDFCF8]">กรอกข้อมูลสมัคร</p>
                        <p className="text-[11px] text-[#D1D5C8] font-light">ระบุรายละเอียดผู้เรียนเพื่อความสะดวกในการจัดเรียน</p>
                      </div>
                    </div>
                    
                    <div className="flex gap-3.5">
                      <div className="w-7 h-7 rounded-full bg-[#5D6F61] border border-[#A9AF94]/40 flex items-center justify-center text-xs font-bold shrink-0">
                        02
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#FDFCF8]">ชำระค่าลงทะเบียน</p>
                        <p className="text-[11px] text-[#D1D5C8] font-light">โอนผ่านบัญชีหรือสแกนคิวอาร์โค้ดพร้อมเพย์ด่วน</p>
                      </div>
                    </div>

                    <div className="flex gap-3.5">
                      <div className="w-7 h-7 rounded-full bg-[#5D6F61] border border-[#A9AF94]/40 flex items-center justify-center text-xs font-bold shrink-0">
                        03
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#FDFCF8]">รับการอนุมัติสิทธิ์</p>
                        <p className="text-[11px] text-[#D1D5C8] font-light">แอดมินแจ้งเตือนผ่านระบบ และแอดเข้ากลุ่มเรียนโดยเร็วที่สุด</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="text-[9px] text-[#A9AF94] tracking-widest uppercase mt-12 pt-6 border-t border-[#5D6F61]/40 relative z-10">
                  © {new Date().getFullYear()} EDU REGIST • THAILAND ACADEMY
                </div>
              </div>

              {/* Right Column - Elegantly styled Form */}
              <form onSubmit={handleSubmit} className="lg:col-span-7 p-6 md:p-10 flex flex-col justify-between space-y-8" id="right-form-panel">
                
                {submitResult && !submitResult.success && (
                  <div className="bg-rose-50 border border-rose-100 text-rose-800 rounded-xl p-4 flex gap-3 text-sm" id="error-banner">
                    <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
                    <div>
                      <p className="font-semibold">ไม่สามารถส่งข้อมูลได้</p>
                      <p className="text-rose-600">{submitResult.error}</p>
                    </div>
                  </div>
                )}

                {/* Section 1: User Data */}
                <div className="space-y-6">
                  <div className="border-b border-gray-100 pb-3">
                    <h2 className="text-lg font-bold text-[#4A5D4E] font-serif-thai italic flex items-center gap-2">
                      <User className="w-5 h-5 text-[#5D6F61]" />
                      แบบฟอร์มสมัครเรียน
                    </h2>
                    <p className="text-xs text-gray-400 mt-1">กรุณากรอกข้อมูลจริงให้ถูกต้องครบถ้วนเพื่อจัดตารางเรียน</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* Name */}
                    <div className="flex flex-col" id="field-name">
                      <label className="text-[10px] font-bold text-[#A9AF94] uppercase tracking-widest mb-1">ชื่อจริง <span className="text-[#4A5D4E]">*</span></label>
                      <input
                        type="text"
                        name="name"
                        required
                        value={formData.name}
                        onChange={handleInputChange}
                        placeholder="เช่น สมศักดิ์"
                        className="w-full border-b-2 border-gray-100 py-2 focus:border-[#4A5D4E] outline-none transition-colors text-sm text-slate-800 placeholder-slate-300"
                      />
                    </div>

                    {/* Surname */}
                    <div className="flex flex-col" id="field-surname">
                      <label className="text-[10px] font-bold text-[#A9AF94] uppercase tracking-widest mb-1">นามสกุล <span className="text-[#4A5D4E]">*</span></label>
                      <input
                        type="text"
                        name="surname"
                        required
                        value={formData.surname}
                        onChange={handleInputChange}
                        placeholder="เช่น เรียนดี"
                        className="w-full border-b-2 border-gray-100 py-2 focus:border-[#4A5D4E] outline-none transition-colors text-sm text-slate-800 placeholder-slate-300"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* Nickname */}
                    <div className="flex flex-col" id="field-nickname">
                      <label className="text-[10px] font-bold text-[#A9AF94] uppercase tracking-widest mb-1">ชื่อเล่น <span className="text-[#4A5D4E]">*</span></label>
                      <input
                        type="text"
                        name="nickname"
                        required
                        value={formData.nickname}
                        onChange={handleInputChange}
                        placeholder="เช่น เก่ง, ส้ม"
                        className="w-full border-b-2 border-gray-100 py-2 focus:border-[#4A5D4E] outline-none transition-colors text-sm text-slate-800 placeholder-slate-300"
                      />
                    </div>

                    {/* Province */}
                    <div className="flex flex-col" id="field-province">
                      <label className="text-[10px] font-bold text-[#A9AF94] uppercase tracking-widest mb-1">จังหวัดที่พำนัก <span className="text-[#4A5D4E]">*</span></label>
                      <div className="relative">
                        <select
                          name="province"
                          required
                          value={formData.province}
                          onChange={handleInputChange}
                          className="w-full border-b-2 border-gray-100 py-2 focus:border-[#4A5D4E] outline-none bg-transparent transition-colors text-sm text-slate-800 appearance-none pr-8"
                        >
                          <option value="">เลือกจังหวัดของคุณ</option>
                          {provinces.map((prov) => (
                            <option key={prov} value={prov}>{prov}</option>
                          ))}
                        </select>
                        <div className="absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none text-[#5D6F61]">
                          <MapPin className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* Occupation */}
                    <div className="flex flex-col" id="field-occupation">
                      <label className="text-[10px] font-bold text-[#A9AF94] uppercase tracking-widest mb-1">อาชีพปัจจุบัน <span className="text-[#4A5D4E]">*</span></label>
                      <input
                        type="text"
                        name="occupation"
                        required
                        value={formData.occupation}
                        onChange={handleInputChange}
                        placeholder="เช่น นักเรียน / นักศึกษา / ฟรีแลนซ์"
                        className="w-full border-b-2 border-gray-100 py-2 focus:border-[#4A5D4E] outline-none transition-colors text-sm text-slate-800 placeholder-slate-300"
                      />
                    </div>

                    {/* Phone */}
                    <div className="flex flex-col" id="field-phone">
                      <label className="text-[10px] font-bold text-[#A9AF94] uppercase tracking-widest mb-1">เบอร์โทรศัพท์ติดต่อ <span className="text-[#4A5D4E]">*</span></label>
                      <input
                        type="tel"
                        name="phone"
                        required
                        value={formData.phone}
                        onChange={handleInputChange}
                        placeholder="เช่น 0812345678"
                        className="w-full border-b-2 border-gray-100 py-2 focus:border-[#4A5D4E] outline-none transition-colors text-sm text-slate-800 placeholder-slate-300 font-mono"
                      />
                    </div>
                  </div>

                  {/* Class time */}
                  <div className="flex flex-col" id="field-datetime">
                    <label className="text-[10px] font-bold text-[#A9AF94] uppercase tracking-widest mb-1">วันเวลาที่ต้องการเรียนสะดวกที่สุด <span className="text-[#4A5D4E]">*</span></label>
                    <input
                      type="text"
                      name="desiredDateTime"
                      required
                      value={formData.desiredDateTime}
                      onChange={handleInputChange}
                      placeholder="เช่น ทุกวันเสาร์อาทิตย์ ช่วงบ่าย หรือ วันธรรมดาหลัง 18:00 น."
                      className="w-full border-b-2 border-gray-100 py-2 focus:border-[#4A5D4E] outline-none transition-colors text-sm text-slate-800 placeholder-slate-300"
                    />
                  </div>
                </div>

                {/* Section 2: Elegant Payment & Slip Upload Section */}
                <div className="space-y-6 bg-[#FDFCF8] border border-[#A9AF94]/20 rounded-xl p-5" id="payment-and-slip-section">
                  <h3 className="text-xs font-bold text-[#4A5D4E] uppercase tracking-wider border-b border-[#A9AF94]/15 pb-2">
                    ขั้นตอนชำระเงินและแนบหลักฐานสลิป
                  </h3>

                  {settings && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                      {/* Left: PromptPay QR */}
                      <div className="md:col-span-5 flex flex-col items-center justify-center bg-white border border-[#A9AF94]/20 p-2.5 rounded-xl shadow-sm" id="qr-block">
                        <img
                          src={`https://promptpay.io/${settings.promptPayId}/${settings.coursePrice}.png`}
                          alt="PromptPay"
                          className="w-28 h-28 object-contain mix-blend-multiply"
                          referrerPolicy="no-referrer"
                        />
                        <div className="text-center mt-1">
                          <p className="text-[9px] font-bold tracking-wider text-[#A9AF94] uppercase">พร้อมเพย์ สแกนจ่าย</p>
                          <p className="text-xs font-bold text-[#4A5D4E]">{settings.promptPayId}</p>
                        </div>
                      </div>

                      {/* Right: Transfer details */}
                      <div className="md:col-span-7 space-y-3.5 text-xs text-slate-700" id="transfer-text-block">
                        <div className="space-y-1">
                          <span className="text-[9px] bg-[#4A5D4E]/10 text-[#4A5D4E] font-bold px-2 py-0.5 rounded uppercase">
                            {settings.bankName}
                          </span>
                          <p className="font-bold text-slate-800 text-sm tracking-wider mt-1">{settings.bankAccountNumber}</p>
                          <p className="text-[11px] text-slate-500">ชื่อบัญชี: {settings.bankAccountName}</p>
                        </div>

                        <button
                          type="button"
                          onClick={handleCopyBank}
                          className="bg-white hover:bg-slate-50 border border-[#A9AF94]/30 rounded-full px-3 py-1.5 flex items-center gap-1.5 font-bold text-[10px] text-[#4A5D4E] transition active:scale-95 cursor-pointer shadow-sm"
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                              คัดลอกเลขบัญชีแล้ว
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              คัดลอกเลขบัญชีโอน
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* File Upload Block */}
                  <div className="pt-2" id="file-uploader">
                    {!slipPreview ? (
                      <div
                        onDragEnter={handleDrag}
                        onDragOver={handleDrag}
                        onDragLeave={handleDrag}
                        onDrop={handleDrop}
                        className={`border-2 border-dashed rounded-xl p-5 text-center transition flex flex-col items-center justify-center cursor-pointer min-h-[110px] ${
                          dragActive ? "border-[#4A5D4E] bg-[#F9F9F7]" : "border-[#A9AF94]/40 hover:border-[#4A5D4E]"
                        }`}
                        onClick={() => document.getElementById("file-upload")?.click()}
                        id="dropzone"
                      >
                        <Upload className="w-6 h-6 text-[#A9AF94] mb-1.5" />
                        <p className="text-xs font-bold text-[#4A5D4E]">ลากสลิปโอนเงินมาวางที่นี่ หรือ คลิกเพื่อเลือกไฟล์</p>
                        <p className="text-[10px] text-[#A9AF94] mt-0.5">รองรับไฟล์รูปภาพ PNG, JPG, JPEG (ขนาดสูงสุด 10MB)</p>
                        <input
                          type="file"
                          id="file-upload"
                          className="hidden"
                          accept="image/*"
                          onChange={handleFileChange}
                        />
                      </div>
                    ) : (
                      <div className="space-y-2.5" id="slip-preview-container">
                        <div className="relative border border-[#A9AF94]/20 rounded-xl overflow-hidden bg-white max-h-[160px] flex justify-center items-center">
                          <img
                            src={slipPreview}
                            alt="Slip Preview"
                            className="max-h-[160px] w-auto object-contain"
                          />
                        </div>
                        <div className="flex justify-between items-center text-xs bg-white border border-[#A9AF94]/20 p-2 rounded-xl">
                          <div className="truncate pr-4 max-w-[200px]">
                            <p className="font-bold text-slate-700 truncate text-[11px]">{slipFile?.name}</p>
                            <p className="text-[9px] text-[#A9AF94] mt-0.5">{(slipFile!.size / (1024 * 1024)).toFixed(2)} MB</p>
                          </div>
                          <button
                            type="button"
                            onClick={handleRemoveSlip}
                            className="bg-rose-50 text-rose-600 hover:bg-rose-100 px-3 py-1 rounded-full text-[10px] font-bold cursor-pointer"
                          >
                            ลบสลิป
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Submit Action */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-[#4A5D4E] text-[#FDFCF8] rounded-full py-4 px-6 text-xs font-bold hover:bg-[#3A493D] transition duration-150 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-[#4A5D4E]/15 flex items-center justify-center gap-2 uppercase tracking-widest cursor-pointer"
                    id="submit-button"
                  >
                    {submitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-[#FDFCF8]/20 border-t-[#FDFCF8] rounded-full animate-spin"></div>
                        กำลังประมวลผลการสมัคร...
                      </>
                    ) : (
                      "ส่งข้อมูลใบสมัครเรียนและยืนยันสิทธิ์"
                    )}
                  </button>
                  
                  <div className="mt-4 flex items-center justify-center gap-2">
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></div>
                    <p className="text-[10px] text-[#A9AF94] uppercase tracking-wider font-light">
                      แอดมินรับสมัครจะได้รับการแจ้งเตือนผ่าน Line Notify ทันทีเรียลไทม์
                    </p>
                  </div>
                </div>

              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
