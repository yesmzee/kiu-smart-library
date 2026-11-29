export const DAILY_OVERDUE_FINE_PKR = 50;

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDisplayDate(dateStr) {
  const raw = String(dateStr || "").trim();
  if (!raw) return "—";
  const isoPart = raw.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoPart);
  if (!match) return raw;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = match[3];
  if (monthIdx < 0 || monthIdx > 11) return raw;
  return `${day} ${SHORT_MONTHS[monthIdx]} ${year}`;
}

export function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function calculateOverdueFine(dueDateStr, status = "", returnDateStr = "") {
  const st = String(status || "").trim();
  if (returnDateStr || st === "Returned" || st === "Rejected" || st === "Pending Approval") {
    return { daysRemaining: null, overdueDays: 0, fine: 0, isOverdue: false };
  }
  const cleanDue = String(dueDateStr || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDue)) {
    return { daysRemaining: null, overdueDays: 0, fine: 0, isOverdue: false };
  }
  const dueMs = Date.parse(`${cleanDue}T00:00:00Z`);
  const todayMs = Date.parse(`${getTodayIsoDate()}T00:00:00Z`);
  if (Number.isNaN(dueMs) || Number.isNaN(todayMs)) {
    return { daysRemaining: null, overdueDays: 0, fine: 0, isOverdue: false };
  }
  const daysRemaining = Math.round((dueMs - todayMs) / 86400000);
  const overdueDays = daysRemaining < 0 ? Math.abs(daysRemaining) : 0;
  return {
    daysRemaining,
    overdueDays,
    fine: overdueDays * DAILY_OVERDUE_FINE_PKR,
    isOverdue: overdueDays > 0,
  };
}

export const DEMO_BASELINE = {
  catalogSummary: {
    totalCatalog: 2110,
    physicalBooks: 688,
    digitalResources: 1422,
    categoryBreakdown: [
      { category: "Computer Science", total: 375, physical: 138, digital: 237 },
      { category: "Engineering", total: 347, physical: 110, digital: 237 },
      { category: "Science", total: 347, physical: 110, digital: 237 },
      { category: "Literature", total: 347, physical: 110, digital: 237 },
      { category: "Mathematics", total: 347, physical: 110, digital: 237 },
      { category: "Social Sciences", total: 347, physical: 110, digital: 237 },
    ],
  },
  books: [
    { id: "BK-1001", title: "Introduction to Algorithms", author: "Thomas H. Cormen", isbn: "978-0262046305", category: "Computer Science", resourceType: "Book", status: "Borrowed", addedAt: "2026-08-01" },
    { id: "BK-1002", title: "Database Management Systems", author: "Raghu Ramakrishnan", isbn: "978-0072465631", category: "Computer Science", resourceType: "Book", status: "Borrowed", addedAt: "2026-08-03" },
    { id: "BK-1003", title: "Clean Code", author: "Robert C. Martin", isbn: "978-0132350884", category: "Computer Science", resourceType: "Book", status: "Available", addedAt: "2026-08-05" },
    { id: "BK-1004", title: "Engineering Mechanics: Statics", author: "R. C. Hibbeler", isbn: "978-0134814971", category: "Engineering", resourceType: "Book", status: "Borrowed", addedAt: "2026-08-06" },
    { id: "BK-1005", title: "Linear Algebra and Its Applications", author: "Gilbert Strang", isbn: "978-0030105678", category: "Mathematics", resourceType: "Book", status: "Available", addedAt: "2026-08-08" },
    { id: "BK-1007", title: "Principles of Economics", author: "N. Gregory Mankiw", isbn: "978-0357038314", category: "Social Sciences", resourceType: "Book", status: "Available", addedAt: "2026-08-10" },
    { id: "BK-1010", title: "Literary Theory: An Introduction", author: "Terry Eagleton", isbn: "978-0816654475", category: "Literature", resourceType: "Book", status: "Available", addedAt: "2026-08-12" },
    { id: "BK-1023", title: "Pride and Prejudice", author: "Jane Austen", isbn: "978-0141439518", category: "Literature", resourceType: "Book", status: "Borrowed", addedAt: "2026-08-15" },
    { id: "BK-1029", title: "Operating System Concepts", author: "Abraham Silberschatz", isbn: "978-1119800361", category: "Computer Science", resourceType: "Book", status: "Available", addedAt: "2026-08-18" },
    { id: "BK-1030", title: "Blockchain & Distributed Ledgers", author: "Arvind Narayanan", isbn: "978-0691171692", category: "Computer Science", resourceType: "Book", status: "Borrowed", addedAt: "2026-08-20" },
    { id: "BK-2104", title: "Artificial Intelligence: A Modern Approach", author: "Stuart Russell, Peter Norvig", isbn: "978-0134610993", category: "Computer Science", resourceType: "Book", status: "Borrowed", addedAt: "2026-08-22" },
    { id: "BK-2105", title: "Head First Design Patterns", author: "Eric Freeman, Elisabeth Robson", isbn: "978-1492078005", category: "Computer Science", resourceType: "Book", status: "Borrowed", addedAt: "2026-08-24" },
    { id: "BK-2106", title: "Python Crash Course", author: "Eric Matthes", isbn: "978-1718502703", category: "Computer Science", resourceType: "Book", status: "Available", addedAt: "2026-08-25" },
    { id: "BK-2108", title: "Software Engineering", author: "Ian Sommerville", isbn: "978-0133943030", category: "Computer Science", resourceType: "Book", status: "Available", addedAt: "2026-08-27" },
    { id: "BK-2201", title: "Data Structures & Algorithms Lecture Notes", author: "KIU CS Faculty", isbn: "KIU-CS-NT-201", category: "Computer Science", resourceType: "Notes", status: "Available", addedAt: "2026-09-01" },
    { id: "BK-2202", title: "CS-301 Database Systems Past Papers Archive", author: "KIU Exam Cell", isbn: "KIU-CS-PP-301", category: "Computer Science", resourceType: "Papers", status: "Available", addedAt: "2026-09-03" },
    { id: "BK-2203", title: "Karakoram Cryosphere Hydrology Research Brief", author: "KIU Research Directorate", isbn: "KIU-SC-RS-109", category: "Science", resourceType: "Research", status: "Available", addedAt: "2026-09-05" },
    { id: "BK-2204", title: "Machine Learning Foundations Digital E-Book", author: "Mehryar Mohri", isbn: "978-0262039406", category: "Computer Science", resourceType: "E-Book", status: "Available", addedAt: "2026-09-07" },
  ],
  students: [
    { id: "USR-1000", fullName: "Sakina Manzoor", email: "sakina.manzoor@kiu.edu.pk", studentId: "2025-KIU-BS0001", role: "student", program: "BS Artificial Intelligence", department: "Computer Science & AI", semester: "Semester 3", status: "Active", verification_status: "Verified", createdAt: "2026-09-01" },
    { id: "USR-1001", fullName: "Samana Ulfat", email: "samana.ulfat@kiu.edu.pk", studentId: "2025-KIU-BS0002", role: "student", program: "BS Artificial Intelligence", department: "Computer Science & AI", semester: "Semester 3", status: "Active", verification_status: "Verified", createdAt: "2026-09-02" },
    { id: "USR-1002", fullName: "Saqib Rahim", email: "saqib.rahim@kiu.edu.pk", studentId: "2025-KIU-BS0003", role: "student", program: "BS Artificial Intelligence", department: "Computer Science & AI", semester: "Semester 3", status: "Active", verification_status: "Verified", createdAt: "2026-09-03" },
    { id: "USR-1003", fullName: "Uzma Sharif", email: "uzma.sharif@kiu.edu.pk", studentId: "2025-KIU-BS0004", role: "student", program: "BS Artificial Intelligence", department: "Computer Science & AI", semester: "Semester 3", status: "Active", verification_status: "Verified", createdAt: "2026-09-04" },
    { id: "USR-1004", fullName: "Zeeshan Ali", email: "zeeshan.ali@kiu.edu.pk", studentId: "2025-KIU-BS0005", role: "student", program: "BS Artificial Intelligence", department: "Computer Science & AI", semester: "Semester 3", status: "Active", verification_status: "Verified", createdAt: "2026-09-05" },
    { id: "USR-1005", fullName: "Zainab Noor", email: "zainab.noor@kiu.edu.pk", studentId: "2025-KIU-BS0006", role: "student", program: "BS Software Engineering", department: "Computer Science & AI", semester: "Semester 5", status: "Active", verification_status: "Verified", createdAt: "2026-09-06" },
    { id: "USR-1006", fullName: "Shahida Murad", email: "shahida.murad@kiu.edu.pk", studentId: "2025-KIU-BS0007", role: "student", program: "BS Mathematics", department: "Mathematics", semester: "Semester 4", status: "Inactive", verification_status: "Verified", createdAt: "2026-09-07" },
    { id: "USR-1007", fullName: "Zuneera Wali", email: "zuneera.wali@kiu.edu.pk", studentId: "2025-KIU-BS0008", role: "student", program: "BS English Literature", department: "Literature & Humanities", semester: "Semester 2", status: "Active", verification_status: "Verified", createdAt: "2026-09-08" },
    { id: "USR-1008", fullName: "Ibadullah Khan", email: "ibadullah.khan@kiu.edu.pk", studentId: "2025-KIU-BS0009", role: "student", program: "BE Civil Engineering", department: "Engineering", semester: "Semester 6", status: "Inactive", verification_status: "Verified", createdAt: "2026-09-09" },
  ],
  staff: [
    { id: "USR-2000", fullName: "Dr. Tariq Mehmood", email: "admin@kiu.edu.pk", username: "admin.kiu", role: "admin", staff_duty: "Super Admin", status: "Active", verification_status: "Verified", createdAt: "2026-08-15" },
    { id: "USR-2001", fullName: "Nadia Karim", email: "circulation.staff@kiu.edu.pk", username: "circulation.staff", role: "staff", staff_duty: "Circulation Desk", status: "Active", verification_status: "Verified", createdAt: "2026-08-20" },
    { id: "USR-2002", fullName: "Kamran Hussain", email: "catalog.staff@kiu.edu.pk", username: "catalog.staff", role: "staff", staff_duty: "Technical & Cataloging", status: "Active", verification_status: "Verified", createdAt: "2026-08-22" },
    { id: "USR-2003", fullName: "Sanaullah Baig", email: "reference.staff@kiu.edu.pk", username: "reference.staff", role: "staff", staff_duty: "Reference & Student Support", status: "Active", verification_status: "Verified", createdAt: "2026-08-24" },
  ],
  borrowings: [
    { id: "BR-1021", studentId: "2025-KIU-BS0001", bookId: "BK-1003", issueDate: "2026-10-20", dueDate: "2026-11-03", returnDate: "2026-11-01", status: "Returned", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1022", studentId: "2025-KIU-BS0002", bookId: "BK-1001", issueDate: "2026-11-02", dueDate: "2026-11-16", returnDate: null, status: "Overdue", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1023", studentId: "2025-KIU-BS0001", bookId: "BK-1002", issueDate: "2026-11-16", dueDate: "2026-11-30", returnDate: null, status: "Due Soon", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1024", studentId: "2025-KIU-BS0003", bookId: "BK-1029", issueDate: "2026-11-28", dueDate: "2026-12-12", returnDate: null, status: "Pending Approval", pickup_note: "Morning pickup at Central Circulation Desk", pickup_status: "Online Request" },
    { id: "BR-1025", studentId: "2025-KIU-BS0003", bookId: "BK-2106", issueDate: "2026-10-25", dueDate: "2026-11-08", returnDate: "2026-11-07", status: "Returned", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1026", studentId: "2025-KIU-BS0005", bookId: "BK-2104", issueDate: "2026-11-15", dueDate: "2026-11-30", returnDate: null, status: "Due Soon", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1027", studentId: "2025-KIU-BS0006", bookId: "BK-2105", issueDate: "2026-11-04", dueDate: "2026-11-18", returnDate: null, status: "Overdue", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1028", studentId: "2025-KIU-BS0004", bookId: "BK-1004", issueDate: "2026-11-22", dueDate: "2026-12-06", returnDate: null, status: "Active", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1029", studentId: "2025-KIU-BS0007", bookId: "BK-1005", issueDate: "2026-10-12", dueDate: "2026-10-26", returnDate: "2026-10-25", status: "Returned", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1030", studentId: "2025-KIU-BS0006", bookId: "BK-2108", issueDate: "2026-11-01", dueDate: "2026-11-15", returnDate: "2026-11-14", status: "Returned", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1031", studentId: "2025-KIU-BS0005", bookId: "BK-1030", issueDate: "2026-11-23", dueDate: "2026-12-07", returnDate: null, status: "Active", pickup_note: "", pickup_status: "Online Request" },
    { id: "BR-1032", studentId: "2025-KIU-BS0008", bookId: "BK-1023", issueDate: "2026-11-21", dueDate: "2026-12-05", returnDate: null, status: "Active", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1033", studentId: "2025-KIU-BS0008", bookId: "BK-1010", issueDate: "2026-10-18", dueDate: "2026-11-01", returnDate: "2026-10-31", status: "Returned", pickup_note: "", pickup_status: "Collected" },
    { id: "BR-1034", studentId: "2025-KIU-BS0009", bookId: "BK-1007", issueDate: "2026-10-10", dueDate: "2026-10-24", returnDate: "2026-10-23", status: "Returned", pickup_note: "", pickup_status: "Collected" },
  ],
  bookRequests: [],
  messages: [
    { id: "MSG-1001", student_user_id: "USR-1004", student_id_code: "2025-KIU-BS0005", sender_name: "Dr. Tariq Mehmood", sender_role: "Admin", category: "Borrowing", subject: "Online Book Borrowing Confirmed: Blockchain & Distributed Ledgers", body: "Your online booking BR-1031 for Blockchain & Distributed Ledgers — Textbook & Reference is ready at the Circulation Desk. Due date: 2026-12-07.", fine_amount: 0, is_read: 0, created_at: "2026-11-23 10:30:00" },
    { id: "MSG-1002", student_user_id: "USR-1001", student_id_code: "2025-KIU-BS0002", sender_name: "Dr. Tariq Mehmood", sender_role: "Admin", category: "Overdue Fine", subject: "Overdue Notice & Fine Assessment: Introduction to Algorithms", body: "Reminder: Introduction to Algorithms (BR-1022) was due on 2026-11-16. Please return the copy to KIU Central Library (Rs. 50/day fine applies).", fine_amount: 650, is_read: 0, created_at: "2026-11-28 09:15:00" },
    { id: "MSG-1003", student_user_id: "USR-1005", student_id_code: "2025-KIU-BS0006", sender_name: "Dr. Tariq Mehmood", sender_role: "Admin", category: "Overdue Fine", subject: "Overdue Notice & Fine Assessment: Head First Design Patterns", body: "Your borrowed copy of Head First Design Patterns (BR-1027) is past due (2026-11-18). Please return promptly to settle accrued overdue fines.", fine_amount: 550, is_read: 0, created_at: "2026-11-28 09:20:00" },
    { id: "MSG-1004", student_user_id: "USR-1000", student_id_code: "2025-KIU-BS0001", sender_name: "Nadia Karim", sender_role: "Staff", category: "Due Date", subject: "Upcoming Return Reminder: Database Management Systems", body: "Friendly notice: Database Management Systems (BR-1023) is due on 2026-11-30. Renew or return on time to avoid Rs. 50/day late fees.", fine_amount: 0, is_read: 0, created_at: "2026-11-28 11:00:00" },
    { id: "MSG-1005", student_user_id: "USR-1004", student_id_code: "2025-KIU-BS0005", sender_name: "Sanaullah Baig", sender_role: "Staff", category: "Book Request", subject: "Book Request Received: Multimedia Techniques", body: "We have received your acquisition request for Multimedia Techniques. Track updates in My Book Requests.", fine_amount: 0, is_read: 1, created_at: "2026-11-27 14:20:00" },
  ],
  inquiries: [],
};

export function normalizeBorrowingRecord(record) {
  const item = { ...(record || {}) };
  const status = String(item.status || "Active").trim();
  const fineInfo = calculateOverdueFine(item.dueDate, status, item.returnDate);
  let effectiveStatus = status;
  if (status !== "Pending Approval" && status !== "Returned" && status !== "Rejected") {
    if (fineInfo.isOverdue) {
      effectiveStatus = "Overdue";
    } else if (fineInfo.daysRemaining !== null && fineInfo.daysRemaining <= 2) {
      effectiveStatus = "Due Soon";
    } else {
      effectiveStatus = "Active";
    }
  }
  item.daysRemaining = fineInfo.daysRemaining;
  item.daysOverdue = fineInfo.overdueDays;
  item.overdueDays = fineInfo.overdueDays;
  item.calculatedFine = fineInfo.fine;
  item.fine_amount = fineInfo.fine;
  item.effectiveStatus = effectiveStatus;
  item.isDueToday =
    status !== "Pending Approval" &&
    status !== "Returned" &&
    status !== "Rejected" &&
    String(item.dueDate || "").slice(0, 10) === getTodayIsoDate();
  return item;
}

const SHARED_STATE = {
  summaryCounts: null,
  analytics: null,
  students: [...DEMO_BASELINE.students],
  borrowings: DEMO_BASELINE.borrowings.map(normalizeBorrowingRecord),
};

export function computeSharedSummary(overrides = {}) {
  const s = { ...(SHARED_STATE.analytics?.summary || {}), ...(SHARED_STATE.summaryCounts || {}), ...overrides };
  const totalCatalog = Number(s.totalCatalog ?? DEMO_BASELINE.catalogSummary.totalCatalog);
  const physicalBooks = Number(s.physicalBooks ?? DEMO_BASELINE.catalogSummary.physicalBooks);
  const digitalResources = Number(s.digitalResources ?? Math.max(0, totalCatalog - physicalBooks));
  const activeBorrowings = Number(s.activeBorrowings ?? s.borrowedPhysical ?? s.currentlyBorrowed ?? 0);
  const currentlyBorrowed = activeBorrowings;
  const activeCirculation = activeBorrowings;
  const availablePhysical = Number(s.availablePhysical ?? Math.max(0, physicalBooks - currentlyBorrowed));
  const totalStudents = Number(s.totalStudents ?? SHARED_STATE.students.length);
  const activeStudents = Number(
    s.activeStudents ?? SHARED_STATE.students.filter((u) => u.status === "Active").length
  );
  const pendingVerifications = Number(
    s.pendingVerifications ??
      SHARED_STATE.students.filter((u) => (u.verification_status || "Verified") === "Pending Verification").length
  );
  const pendingOnlineBookings = Number(s.pendingOnlineBookings ?? s.pendingBorrowings ?? 0);
  const overdueBorrowings = Number(s.overdueBorrowings ?? 0);
  const totalOverdueFines = Number(s.totalOverdueFines ?? 0);
  const pendingBookRequests = Number(s.pendingBookRequests ?? 0);
  const sentMessages = Number(s.sentMessages ?? DEMO_BASELINE.messages.length);
  const unreadMessages = Number(s.unreadMessages ?? 0);
  const openInquiries = Number(s.openInquiries ?? s.inquiriesCount ?? 0);
  const notificationsCount = Number(s.notificationsCount ?? 0);

  return {
    totalCatalog,
    totalBooks: totalCatalog,
    physicalBooks,
    digitalResources,
    availablePhysical,
    borrowedPhysical: currentlyBorrowed,
    currentlyBorrowed,
    activeBorrowings,
    activeCirculation,
    totalStudents,
    activeStudents,
    pendingVerifications,
    pendingOnlineBookings,
    pendingBorrowings: pendingOnlineBookings,
    overdueBorrowings,
    totalOverdueFines,
    pendingBookRequests,
    sentMessages,
    unreadMessages,
    openInquiries,
    inquiriesCount: openInquiries,
    notificationsCount,
  };
}

export function reconcileAnalyticsPayload(rawAnalytics) {
  if (!rawAnalytics || typeof rawAnalytics !== "object") return rawAnalytics;
  const unifiedSummary = computeSharedSummary(rawAnalytics.summary || {});
  const categories = (rawAnalytics.categoryBreakdown || DEMO_BASELINE.catalogSummary.categoryBreakdown).map((row) => ({
    ...row,
    total: Number(row.total || 0),
    physical: Number(row.physical || 0),
    digital: Number(row.digital || 0),
    available: Number(row.available || 0),
    borrowed: Number(row.borrowed || 0),
  }));
  const normalized = {
    ...rawAnalytics,
    summary: unifiedSummary,
    categoryBreakdown: categories,
  };
  SHARED_STATE.analytics = normalized;
  SHARED_STATE.summaryCounts = {
    ...SHARED_STATE.summaryCounts,
    pendingBorrowings: unifiedSummary.pendingOnlineBookings,
    activeBorrowings: unifiedSummary.activeBorrowings,
    overdueBorrowings: unifiedSummary.overdueBorrowings,
    pendingBookRequests: unifiedSummary.pendingBookRequests,
    totalStudents: unifiedSummary.totalStudents,
    pendingVerifications: unifiedSummary.pendingVerifications,
    openInquiries: unifiedSummary.openInquiries,
    totalCatalog: unifiedSummary.totalCatalog,
    sentMessages: unifiedSummary.sentMessages,
  };
  return normalized;
}

export function reconcileSummaryCountsPayload(rawCounts) {
  if (!rawCounts || typeof rawCounts !== "object") return computeSharedSummary();
  const unified = computeSharedSummary(rawCounts);
  SHARED_STATE.summaryCounts = {
    pendingBorrowings: unified.pendingBorrowings,
    activeBorrowings: unified.activeBorrowings,
    overdueBorrowings: unified.overdueBorrowings,
    pendingBookRequests: unified.pendingBookRequests,
    totalStudents: unified.totalStudents,
    pendingVerifications: unified.pendingVerifications,
    openInquiries: unified.openInquiries,
    totalCatalog: unified.totalCatalog,
    sentMessages: unified.sentMessages,
  };
  if (SHARED_STATE.analytics) {
    SHARED_STATE.analytics = {
      ...SHARED_STATE.analytics,
      summary: { ...SHARED_STATE.analytics.summary, ...unified },
    };
  }
  return SHARED_STATE.summaryCounts;
}

export function reconcileStudentProfilePayload(profileData) {
  if (!profileData || typeof profileData !== "object") return profileData;
  const activeBorrowings = (profileData.activeBorrowings || []).map(normalizeBorrowingRecord);
  const historyBorrowings = (profileData.historyBorrowings || []).map(normalizeBorrowingRecord);
  const messages = profileData.messages || [];
  const bookmarks = profileData.bookmarks || [];
  const bookRequests = profileData.bookRequests || [];

  const pendingOnlineList = activeBorrowings.filter((b) => b.status === "Pending Approval");
  const borrowedList = activeBorrowings.filter((b) => b.status !== "Pending Approval");
  const overdueList = borrowedList.filter((b) => b.isOverdue || b.effectiveStatus === "Overdue");
  const dueSoonOrOverdue = borrowedList.filter(
    (b) => b.isOverdue || b.effectiveStatus === "Overdue" || b.effectiveStatus === "Due Soon" || (b.daysRemaining !== null && b.daysRemaining <= 3)
  ).length;
  const totalFineDue = borrowedList.reduce((sum, b) => sum + Number(b.calculatedFine || 0), 0);
  const unreadMessagesCount = messages.filter((m) => Number(m.is_read) === 0).length;

  return {
    ...profileData,
    activeBorrowings,
    historyBorrowings,
    stats: {
      ...(profileData.stats || {}),
      currentlyBorrowed: borrowedList.length,
      activeBorrowings: borrowedList.length,
      pendingOnlineCount: pendingOnlineList.length,
      overdueCount: overdueList.length,
      dueSoonOrOverdue,
      totalFineDue,
      totalReturned: historyBorrowings.length,
      savedCount: bookmarks.length,
      bookRequestsCount: bookRequests.length,
      unreadMessagesCount,
    },
  };
}

export function reconcileBorrowingsAdminPayload(data) {
  if (!data || typeof data !== "object") return data;
  const borrowings = (data.borrowings || []).map(normalizeBorrowingRecord);
  const stats = data.stats || {};
  const unified = computeSharedSummary({
    activeBorrowings: stats.activeBorrowings,
    pendingOnlineBookings: stats.pendingOnlineCount ?? stats.pendingOnline,
    overdueBorrowings: stats.overdue,
    totalOverdueFines: stats.totalOverdueFines,
    pendingBookRequests: stats.pendingBookRequests,
  });
  return {
    ...data,
    borrowings,
    stats: {
      ...stats,
      activeBorrowings: unified.activeBorrowings,
      pendingOnlineCount: unified.pendingOnlineBookings,
      overdue: unified.overdueBorrowings,
      totalOverdueFines: unified.totalOverdueFines,
    },
  };
}

export function reconcileStudentsAdminPayload(data) {
  if (!data || typeof data !== "object") return data;
  const stats = data.stats || {};
  const unified = computeSharedSummary({
    totalStudents: stats.totalStudents,
    activeStudents: stats.activeStudents,
  });
  return {
    ...data,
    stats: {
      ...stats,
      totalStudents: unified.totalStudents,
      activeStudents: unified.activeStudents,
    },
  };
}

export function getSharedDemoSnapshot() {
  return {
    baseline: DEMO_BASELINE,
    summary: computeSharedSummary(),
  };
}
