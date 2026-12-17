export type Lang = "en" | "ur";

export const DICT = {
  en: {
    // Sidebar Nav
    liveGate: "Live Gate & Slots",
    masterSheet: "Master Sheet",
    whatsapp: "WhatsApp Alerts",
    billing: "Monthly Billing",
    // Header Buttons
    downloadExcel: "Download Excel Report",
    resetDemo: "Reset Fresh Demo",
    getQuote: "Get a Quote on WhatsApp",
    startTour: "Start Tour",
    // Gate Quick-Test Buttons
    simAuthorized: "Simulate Authorized Entry",
    simVisitor: "Simulate Unregistered Visitor",
    simBlacklisted: "Simulate Blacklisted Vehicle",
    simExit: "Simulate Vehicle Exit (OUT)",
    // Barrier States
    barrierClosed: "CLOSED (Standby)",
    barrierOpen: "ACCESS GRANTED",
    barrierHold: "HOLD / MANUAL CHECK",
    barrierBlacklisted: "BLACKLISTED / BLOCKED",
    barrierFull: "PARKING FULL",
    // KPI Titles
    totalSlots: "Total",
    occupiedSlots: "Occupied",
    freeSlots: "Free",
    totalBilled: "Total Monthly Billed",
    collectedRevenue: "Collected Revenue (Paid)",
    pendingBalance: "Pending & Overdue Balance",
    collectionRate: "Collection Rate",
    // Billing Actions
    markPaid: "Mark Paid",
    sendReminder: "Send WA Reminder",
    viewReceipt: "View Receipt",
    // Tour Steps
    tourStep1Title: "1. Authorized Entry",
    tourStep1Body:
      'Click "Simulate Authorized Entry" — the boom barrier auto-opens and slots update live.',
    tourStep2Title: "2. Visitor Hold",
    tourStep2Body:
      'Click "Simulate Unregistered Visitor" — the gate holds and a WhatsApp alert is sent to the admin.',
    tourStep3Title: "3. Approve from WhatsApp",
    tourStep3Body:
      'Open the alert and press "Approve & Open Gate" — the gate log & slots sync instantly.',
    tourStep4Title: "4. Whitelist Your Car",
    tourStep4Body:
      "Add your own plate here, then scan it at the gate — it opens automatically.",
    tourStep5Title: "5. Billing & Excel",
    tourStep5Body:
      "Mark a bill Paid, send a WhatsApp reminder, and download the Excel report.",
  },
  ur: {
    // Sidebar Nav
    liveGate: "لائیو گیٹ اور سلاٹس",
    masterSheet: "ماسٹر شیٹ",
    whatsapp: "واٹس ایپ الرٹس",
    billing: "ماہانہ بلنگ",
    // Header Buttons
    downloadExcel: "ایکسل رپورٹ ڈاؤن لوڈ",
    resetDemo: "نیا ڈیمو ری سیٹ",
    getQuote: "واٹس ایپ پر کوٹیشن لیں",
    startTour: "گائیڈڈ ٹور",
    // Gate Quick-Test Buttons
    simAuthorized: "رجسٹرڈ گاڑی انٹری",
    simVisitor: "غیر رجسٹرڈ وزیٹر",
    simBlacklisted: "بلیک لسٹڈ گاڑی",
    simExit: "گاڑی کا اخراج (OUT)",
    // Barrier States
    barrierClosed: "بند (اسٹینڈ بائی)",
    barrierOpen: "داخلے کی اجازت",
    barrierHold: "ہولڈ / گارڈ چیک",
    barrierBlacklisted: "بلیک لسٹڈ / بلاک",
    barrierFull: "پارکنگ فل ہے",
    // KPI Titles
    totalSlots: "کل سلاٹس",
    occupiedSlots: "بھرے ہوئے",
    freeSlots: "خالی",
    totalBilled: "کل ماہانہ بلنگ",
    collectedRevenue: "وصول شدہ رقم",
    pendingBalance: "واجب الادا رقم",
    collectionRate: "وصولی کی شرح",
    // Billing Actions
    markPaid: "ادا شدہ کریں",
    sendReminder: "واٹس ایپ ریمینڈر",
    viewReceipt: "رسید دیکھیں",
    // Tour Steps
    tourStep1Title: "1. رجسٹرڈ گاڑی کا داخلہ",
    tourStep1Body:
      "رجسٹرڈ انٹری دبائیں — بیریئر خودکار کھلے گا اور سلاٹس فوری اپڈیٹ ہوں گے۔",
    tourStep2Title: "2. وزیٹر ہولڈ الرٹ",
    tourStep2Body:
      "غیر رجسٹرڈ وزیٹر دبائیں — گیٹ رکے گا اور ایڈمن کو واٹس ایپ الرٹ جائے گا۔",
    tourStep3Title: "3. واٹس ایپ سے منظوری",
    tourStep3Body:
      "الرٹ کھول کر Approve دبائیں — گیٹ لاگ اور سلاٹس فوراً سنک ہو جائیں گے۔",
    tourStep4Title: "4. اپنی گاڑی شامل کریں",
    tourStep4Body:
      "یہاں اپنی گاڑی کا نمبر شامل کریں، پھر گیٹ پر اسکین کریں — بیریئر خود کھلے گا۔",
    tourStep5Title: "5. بلنگ اور ایکسل رپورٹ",
    tourStep5Body:
      "بل Paid کریں، واٹس ایپ ریمینڈر بھیجیں، اور 3-شیٹ ایکسل رپورٹ ڈاؤن لوڈ کریں۔",
  },
} as const;

export type TranslationKey = keyof typeof DICT.en;
