/**
 * Central client data, theme, and auth store backed by the SQLite REST API,
 * with localStorage persistence and reactive subscribers.
 */

import {
  DEMO_BASELINE,
  calculateOverdueFine,
  computeSharedSummary,
  getSharedDemoSnapshot,
  reconcileAnalyticsPayload,
  reconcileBorrowingsAdminPayload,
  reconcileStudentProfilePayload,
  reconcileStudentsAdminPayload,
  reconcileSummaryCountsPayload,
} from "../demo-data.js";

const TOKEN_KEY = "kiu_library_token";
const USER_KEY = "kiu_library_user";
const THEME_KEY = "kiu_library_theme";
const REDIRECT_MSG_KEY = "kiu_library_redirect_msg";
const REDIRECT_PATH_KEY = "kiu_library_redirect_path";

export const CATEGORIES = [
  "Computer Science",
  "Engineering",
  "Science",
  "Literature",
  "Mathematics",
  "Social Sciences",
];

export const RESOURCE_TYPES = [
  "Book",
  "Notes",
  "Papers",
  "Research",
  "E-Book",
];

class LibraryStore {
  constructor() {
    const isLocalHost =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    this.isOnlineHost = !isLocalHost;
    if (this.isOnlineHost) {
      try {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      } catch {}
      this.token = sessionStorage.getItem(TOKEN_KEY) || "";
    } else {
      this.token = localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || "";
    }

    try {
      localStorage.removeItem(THEME_KEY);
    } catch {}
    this.themePreference = "light";
    this.theme = "light";
    document.documentElement.setAttribute("data-theme", "light");

    try {
      const rawUser = this.isOnlineHost
        ? sessionStorage.getItem(USER_KEY) || "null"
        : localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY) || "null";
      this.user = this.token ? JSON.parse(rawUser) : null;
    } catch {
      this.user = null;
    }
    this.bookmarkIds = new Set();
    this.pendingBorrowBookIds = new Set();
    this.unreadMessagesCount = 0;
    this.listeners = new Set();
  }

  resolveTheme(pref = this.themePreference) {
    return pref === "dark" ? "dark" : "light";
  }

  setTheme(mode) {
    const valid = mode === "dark" ? "dark" : "light";
    this.themePreference = valid;
    this.theme = valid;
    document.documentElement.setAttribute("data-theme", valid);
    this.notify();
    return this.theme;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    for (const fn of this.listeners) fn(this);
  }

  toggleTheme() {
    const next = this.theme === "dark" ? "light" : "dark";
    return this.setTheme(next);
  }

  setSession(token, user, { rememberMe = null } = {}) {
    this.token = token || "";
    this.user = user || null;
    if (this.token) {
      const persist =
        !this.isOnlineHost &&
        (rememberMe === null ? Boolean(localStorage.getItem(TOKEN_KEY) || !sessionStorage.getItem(TOKEN_KEY)) : Boolean(rememberMe));
      if (persist) {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(USER_KEY);
        localStorage.setItem(TOKEN_KEY, this.token);
        localStorage.setItem(USER_KEY, JSON.stringify(this.user));
      } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        sessionStorage.setItem(TOKEN_KEY, this.token);
        sessionStorage.setItem(USER_KEY, JSON.stringify(this.user));
      }
    } else {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
      this.bookmarkIds = new Set();
      this.pendingBorrowBookIds = new Set();
      this.unreadMessagesCount = 0;
    }
    this.notify();
  }

  setRedirectMessage(message) {
    if (message) {
      sessionStorage.setItem(REDIRECT_MSG_KEY, message);
    } else {
      sessionStorage.removeItem(REDIRECT_MSG_KEY);
    }
  }

  consumeRedirectMessage() {
    const msg = sessionStorage.getItem(REDIRECT_MSG_KEY) || "";
    sessionStorage.removeItem(REDIRECT_MSG_KEY);
    return msg;
  }

  setRedirectTarget(path) {
    if (path && path.startsWith("/")) {
      sessionStorage.setItem(REDIRECT_PATH_KEY, path);
    } else {
      sessionStorage.removeItem(REDIRECT_PATH_KEY);
    }
  }

  consumeRedirectTarget(fallback = "/management") {
    const path = sessionStorage.getItem(REDIRECT_PATH_KEY) || "";
    sessionStorage.removeItem(REDIRECT_PATH_KEY);
    return path || fallback;
  }

  isAdminOrStaff() {
    return Boolean(this.user && (this.user.role === "admin" || this.user.role === "staff"));
  }

  isAdmin() {
    return Boolean(this.user && this.user.role === "admin");
  }

  isStaff() {
    return Boolean(this.user && this.user.role === "staff");
  }

  getStaffDuty() {
    if (!this.user) return "";
    if (this.user.role === "admin") return "Super Admin";
    return String(this.user.staff_duty || "Circulation Desk");
  }

  hasDuty(duty) {
    if (!this.user) return false;
    if (this.user.role === "admin") return true;
    if (this.user.role !== "staff") return false;
    return this.getStaffDuty() === duty;
  }

  isVerifiedStudent() {
    return Boolean(
      this.user &&
        this.user.role === "student" &&
        this.user.status === "Active" &&
        (this.user.verification_status || "Verified") === "Verified"
    );
  }

  async request(path, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };
    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }
    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = data.code || "";
      err.data = data;
      throw err;
    }
    return data;
  }

  async syncSession() {
    if (!this.token) {
      this.bookmarkIds = new Set();
      this.pendingBorrowBookIds = new Set();
      this.unreadMessagesCount = 0;
      return null;
    }
    try {
      const data = await this.request("/api/auth/me");
      if (!data.authenticated || !data.user) {
        this.setSession("", null);
        return null;
      }
      this.setSession(this.token, data.user);
      await Promise.all([this.syncBookmarks(), this.syncStudentSignals()]);
      return data.user;
    } catch {
      this.setSession("", null);
      return null;
    }
  }

  async studentLogin({ identifier, password, rememberMe = false }) {
    const data = await this.request("/api/auth/student/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password, rememberMe }),
    });
    this.setSession(data.token, data.user, { rememberMe });
    await Promise.all([this.syncBookmarks(), this.syncStudentSignals()]);
    return data.user;
  }

  async studentSignup(payload) {
    return this.request("/api/auth/student/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async verifyStudentOtp({ email, studentId = "", code, rememberMe = true }) {
    const data = await this.request("/api/auth/student/verify", {
      method: "POST",
      body: JSON.stringify({ email, studentId, code, rememberMe }),
    });
    if (data.pendingVerification || !data.token) {
      return {
        pendingVerification: true,
        user: data.user,
        message: data.message,
      };
    }
    this.setSession(data.token, data.user, { rememberMe });
    await Promise.all([this.syncBookmarks(), this.syncStudentSignals()]);
    return { pendingVerification: false, user: data.user };
  }

  async resendStudentOtp({ email, studentId = "" }) {
    return this.request("/api/auth/student/resend-otp", {
      method: "POST",
      body: JSON.stringify({ email, studentId }),
    });
  }

  async adminLogin({ identifier, password, rememberMe = false }) {
    const data = await this.request("/api/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password, rememberMe }),
    });
    this.setSession(data.token, data.user, { rememberMe });
    await this.syncBookmarks();
    return data.user;
  }

  async adminSignup(payload) {
    return this.request("/api/auth/admin/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async resetPassword({ identifier, newPassword, portal = "" }) {
    return this.request("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ identifier, newPassword, portal }),
    });
  }

  async login({ identifier, password, portal = "", rememberMe = false }) {
    const data = await this.request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password, portal, rememberMe }),
    });
    this.setSession(data.token, data.user, { rememberMe });
    return data.user;
  }

  async signup(payload) {
    const data = await this.request("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    this.setSession(data.token, data.user, { rememberMe: true });
    return data.user;
  }

  async logout() {
    try {
      if (this.token) {
        await this.request("/api/auth/logout", { method: "POST" });
      }
    } catch {
      // Clear local session regardless
    }
    this.setSession("", null);
  }

  async getStats() {
    return this.request("/api/stats");
  }

  async listBooks({ q = "", category = "", type = "", status = "", sort = "", limit = "" } = {}) {
    const params = new URLSearchParams();
    if (q && q.trim()) params.set("q", q.trim());
    if (category && category.trim()) params.set("category", category.trim());
    if (type && type.trim()) params.set("type", type.trim());
    if (status && status.trim()) params.set("status", status.trim());
    if (sort && sort.trim()) params.set("sort", sort.trim());
    if (limit) params.set("limit", String(limit));
    const qs = params.toString();
    const data = await this.request(`/api/books${qs ? `?${qs}` : ""}`);
    return data.books || [];
  }

  async listBooksPaginated({ q = "", category = "", type = "", status = "", sort = "", page = 1, limit = 24 } = {}) {
    const params = new URLSearchParams();
    if (q && q.trim()) params.set("q", q.trim());
    if (category && category.trim()) params.set("category", category.trim());
    if (type && type.trim()) params.set("type", type.trim());
    if (status && status.trim()) params.set("status", status.trim());
    if (sort && sort.trim()) params.set("sort", sort.trim());
    params.set("page", String(page || 1));
    params.set("limit", String(limit || 24));
    const data = await this.request(`/api/books?${params.toString()}`);
    const books = data.books || [];
    const total = data.total != null ? Number(data.total) : books.length;
    const perPage = Number(data.limit ?? limit) || 24;
    const totalPages = data.totalPages != null ? Number(data.totalPages) : Math.max(1, Math.ceil(total / perPage));
    return {
      books,
      total,
      page: Number(data.page ?? page ?? 1),
      limit: perPage,
      totalPages,
    };
  }

  async getBook(id) {
    const data = await this.request(`/api/books/${encodeURIComponent(id)}`);
    return data.book;
  }

  async createBook(payload) {
    return this.request("/api/books", { method: "POST", body: JSON.stringify(payload) });
  }

  async updateBook(id, payload) {
    return this.request(`/api/books/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(payload) });
  }

  async deleteBook(id) {
    return this.request(`/api/books/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  async listNotifications(limit = "") {
    const qs = limit ? `?limit=${encodeURIComponent(limit)}` : "";
    const data = await this.request(`/api/notifications${qs}`);
    return data.notifications || [];
  }

  async createBookAdmin(payload) {
    return this.request("/api/admin/books", { method: "POST", body: JSON.stringify(payload) });
  }

  async updateBookAdmin(id, payload) {
    return this.request(`/api/admin/books/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(payload) });
  }

  async deleteBookAdmin(id) {
    return this.request(`/api/admin/books/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  async createNotificationAdmin(payload) {
    return this.request("/api/admin/notifications", { method: "POST", body: JSON.stringify(payload) });
  }

  async deleteNotificationAdmin(id) {
    return this.request(`/api/admin/notifications/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  getDemoBaseline() {
    return DEMO_BASELINE;
  }

  getSharedMetrics(overrides = {}) {
    return computeSharedSummary(overrides);
  }

  getDemoSnapshot() {
    return getSharedDemoSnapshot();
  }

  calculateFine(dueDate, status = "", returnDate = "") {
    return calculateOverdueFine(dueDate, status, returnDate);
  }

  async getManagementAnalytics() {
    const data = await this.request("/api/management/analytics");
    return reconcileAnalyticsPayload(data);
  }

  async downloadReportCsv(reportType) {
    const headers = {};
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    const res = await fetch(`/api/admin/reports/export?type=${encodeURIComponent(reportType)}`, { headers });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `Failed to export report (${res.status})`);
    }
    const blob = await res.blob();
    const disp = res.headers.get("Content-Disposition") || "";
    const match = /filename="([^"]+)"/.exec(disp);
    const filename = match ? match[1] : `kiu-${reportType}-report.csv`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return filename;
  }

  async submitContactInquiry(payload) {
    return this.request("/api/contact", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async listUsers({ role = "", q = "", status = "" } = {}) {
    const params = new URLSearchParams();
    if (role) params.set("role", role);
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    const qs = params.toString();
    const data = await this.request(`/api/users${qs ? `?${qs}` : ""}`);
    return data.users || [];
  }

  async listBorrowings({ status = "", studentId = "" } = {}) {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (studentId) params.set("studentId", studentId);
    const qs = params.toString();
    const data = await this.request(`/api/borrowings${qs ? `?${qs}` : ""}`);
    return data.borrowings || [];
  }

  hasBookmark(bookId) {
    return this.bookmarkIds.has(bookId);
  }

  async syncBookmarks() {
    if (!this.token) {
      this.bookmarkIds = new Set();
      return this.bookmarkIds;
    }
    try {
      const data = await this.request("/api/bookmarks");
      this.bookmarkIds = new Set(data.bookIds || []);
      this.notify();
    } catch {
      // Keep current bookmarks on transient errors
    }
    return this.bookmarkIds;
  }

  async toggleBookmark(bookId) {
    const data = await this.request("/api/bookmarks", {
      method: "POST",
      body: JSON.stringify({ bookId }),
    });
    this.bookmarkIds = new Set(data.bookIds || []);
    this.notify();
    return { saved: Boolean(data.saved), bookIds: data.bookIds || [] };
  }

  async removeBookmark(bookId) {
    const data = await this.request(`/api/bookmarks/${encodeURIComponent(bookId)}`, {
      method: "DELETE",
    });
    this.bookmarkIds = new Set(data.bookIds || []);
    this.notify();
    return { removed: Boolean(data.removed), bookIds: data.bookIds || [] };
  }

  async getStudentProfile() {
    const data = await this.request("/api/student/profile");
    return reconcileStudentProfilePayload(data);
  }

  async updateStudentProfile(payload) {
    const data = await this.request("/api/student/profile", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    if (data.user) {
      this.setSession(this.token, data.user);
    }
    return data.user;
  }

  async createBookRequest(payload) {
    return this.request("/api/book-requests", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async listMyBookRequests() {
    const data = await this.request("/api/book-requests/my");
    return data.requests || [];
  }

  async listStudentsAdmin({ q = "", department = "", program = "", semester = "", status = "", page = 1, limit = 10 } = {}) {
    const params = new URLSearchParams();
    if (q && q.trim()) params.set("q", q.trim());
    if (department && department.trim()) params.set("department", department.trim());
    if (program && program.trim()) params.set("program", program.trim());
    if (semester && semester.trim()) params.set("semester", semester.trim());
    if (status && status.trim()) params.set("status", status.trim());
    params.set("page", String(page || 1));
    params.set("limit", String(limit || 10));
    const data = await this.request(`/api/admin/students?${params.toString()}`);
    return reconcileStudentsAdminPayload(data);
  }

  async getStudentAdminDetail(userId) {
    return this.request(`/api/admin/students/${encodeURIComponent(userId)}`);
  }

  async createStudentAdmin(payload) {
    return this.request("/api/admin/students", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async updateUser(userId, payload) {
    return this.request(`/api/users/${encodeURIComponent(userId)}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  }

  async deleteUser(userId) {
    return this.request(`/api/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
  }

  async listBorrowingsAdmin({ tab = "current", q = "", status = "", date = "", studentId = "", bookId = "", page = 1, limit = 10 } = {}) {
    const params = new URLSearchParams();
    params.set("tab", tab || "current");
    if (q && q.trim()) params.set("q", q.trim());
    if (status && status.trim()) params.set("status", status.trim());
    if (date && date.trim()) params.set("date", date.trim());
    if (studentId && studentId.trim()) params.set("studentId", studentId.trim());
    if (bookId && bookId.trim()) params.set("bookId", bookId.trim());
    params.set("page", String(page || 1));
    params.set("limit", String(limit || 10));
    const data = await this.request(`/api/admin/borrowings?${params.toString()}`);
    return reconcileBorrowingsAdminPayload(data);
  }

  async issueBook(payload) {
    return this.request("/api/borrowings/issue", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async returnBook(borrowingId) {
    return this.request("/api/borrowings/return", {
      method: "POST",
      body: JSON.stringify({ borrowingId }),
    });
  }

  async extendBorrowing(borrowingId, { days = 7, dueDate = "" } = {}) {
    return this.request(`/api/borrowings/${encodeURIComponent(borrowingId)}/extend`, {
      method: "POST",
      body: JSON.stringify({ days, dueDate }),
    });
  }

  async renewStudentBorrowing(borrowingId) {
    return this.request(`/api/student/borrowings/${encodeURIComponent(borrowingId)}/renew`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  }

  async returnStudentBorrowing(borrowingId) {
    return this.request(`/api/student/borrowings/${encodeURIComponent(borrowingId)}/return`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  }

  async sendOverdueReminder(borrowingId, payload = {}) {
    return this.request(`/api/borrowings/${encodeURIComponent(borrowingId)}/remind`, {
      method: "POST",
      body: JSON.stringify(payload || {}),
    });
  }

  async deleteBorrowing(borrowingId) {
    return this.request(`/api/borrowings/${encodeURIComponent(borrowingId)}`, {
      method: "DELETE",
    });
  }

  hasPendingBorrow(bookId) {
    return this.pendingBorrowBookIds.has(bookId);
  }

  async syncPendingBorrowBooks() {
    if (!this.token || this.user?.role !== "student") {
      this.pendingBorrowBookIds = new Set();
      return [];
    }
    try {
      const data = await this.request("/api/borrowings/my-pending-books");
      this.pendingBorrowBookIds = new Set(data.bookIds || []);
      this.notify();
      return data.bookIds || [];
    } catch {
      return [];
    }
  }

  async syncUnreadMessages() {
    if (!this.token || this.user?.role !== "student") {
      this.unreadMessagesCount = 0;
      return 0;
    }
    try {
      const data = await this.request("/api/messages/my");
      this.unreadMessagesCount = Number(data.unreadCount || 0);
      this.notify();
      return this.unreadMessagesCount;
    } catch {
      return this.unreadMessagesCount;
    }
  }

  async syncStudentSignals() {
    if (!this.token || this.user?.role !== "student") {
      this.pendingBorrowBookIds = new Set();
      this.unreadMessagesCount = 0;
      return;
    }
    await Promise.all([this.syncPendingBorrowBooks(), this.syncUnreadMessages()]);
  }

  async requestOnlineBorrowing({ bookId, pickupDate = "", pickupNote = "", requestedDays = 7, extendedReason = "" }) {
    const data = await this.request("/api/borrowings/request", {
      method: "POST",
      body: JSON.stringify({ bookId, pickupDate, pickupNote, requestedDays, extendedReason }),
    });
    if (bookId) {
      this.pendingBorrowBookIds.add(bookId);
      this.notify();
    }
    return data;
  }

  async approveBorrowing(borrowingId) {
    return this.request(`/api/borrowings/${encodeURIComponent(borrowingId)}/approve`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  }

  async rejectBorrowing(borrowingId, reason = "") {
    return this.request(`/api/borrowings/${encodeURIComponent(borrowingId)}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  }

  async listAdminBookRequests({ status = "", q = "" } = {}) {
    const params = new URLSearchParams();
    if (status && status.trim()) params.set("status", status.trim());
    if (q && q.trim()) params.set("q", q.trim());
    const qs = params.toString();
    return this.request(`/api/admin/book-requests${qs ? `?${qs}` : ""}`);
  }

  async updateBookRequestStatus(requestId, status, note = "") {
    return this.request(`/api/book-requests/${encodeURIComponent(requestId)}/status`, {
      method: "POST",
      body: JSON.stringify({ status, note }),
    });
  }

  async sendStudentMessage(payload) {
    return this.request("/api/messages/send", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async listMyMessages() {
    const data = await this.request("/api/messages/my");
    const nextUnread = Number(data.unreadCount || 0);
    if (this.unreadMessagesCount !== nextUnread) {
      this.unreadMessagesCount = nextUnread;
      this.notify();
    }
    return data;
  }

  async markMessageRead(messageId = "all") {
    const data = await this.request(`/api/messages/${encodeURIComponent(messageId)}/read`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    const nextUnread = Number(data.unreadCount || 0);
    if (this.unreadMessagesCount !== nextUnread) {
      this.unreadMessagesCount = nextUnread;
      this.notify();
    }
    return data;
  }

  async listSentMessages(limit = 40) {
    return this.request(`/api/messages/sent?limit=${encodeURIComponent(String(limit || 40))}`);
  }

  async getAdminSummaryCounts() {
    const data = await this.request("/api/admin/summary-counts");
    return reconcileSummaryCountsPayload(data);
  }

  async listStudentVerifications({ status = "", q = "" } = {}) {
    const params = new URLSearchParams();
    if (status && status.trim()) params.set("status", status.trim());
    if (q && q.trim()) params.set("q", q.trim());
    const qs = params.toString();
    return this.request(`/api/admin/verifications${qs ? `?${qs}` : ""}`);
  }

  async approveStudentVerification(userId) {
    return this.request(`/api/admin/verifications/${encodeURIComponent(userId)}/approve`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  }

  async rejectStudentVerification(userId, reason = "") {
    return this.request(`/api/admin/verifications/${encodeURIComponent(userId)}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  }

  async listContactInquiries({ status = "", q = "" } = {}) {
    const params = new URLSearchParams();
    if (status && status.trim()) params.set("status", status.trim());
    if (q && q.trim()) params.set("q", q.trim());
    const qs = params.toString();
    return this.request(`/api/admin/inquiries${qs ? `?${qs}` : ""}`);
  }

  async updateContactInquiryStatus(inqId, status, note = "") {
    return this.request(`/api/admin/inquiries/${encodeURIComponent(inqId)}/status`, {
      method: "POST",
      body: JSON.stringify({ status, note }),
    });
  }

  async listStaffAccounts() {
    return this.request("/api/admin/staff");
  }

  async updateStaffDuty(userId, { staffDuty, status = "" }) {
    return this.request(`/api/admin/staff/${encodeURIComponent(userId)}/duty`, {
      method: "PUT",
      body: JSON.stringify({ staffDuty, status: status || undefined }),
    });
  }

  async getStudentSuspension() {
    return this.request("/api/student/suspension");
  }

  async downloadOverdueReceiptPdf(studentId = "") {
    const headers = {};
    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }
    const res = await fetch("/api/student/suspension/receipt.pdf", { headers });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || `Could not download receipt (${res.status})`);
    }
    const blob = await res.blob();
    const safeId = String(studentId || "student").replace(/[^A-Za-z0-9_-]/g, "") || "student";
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = `KIU-Overdue-Receipt-${safeId}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
  }

  async submitStudentAppeal(payload) {
    return this.request("/api/student/suspension/appeal", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async listStaffViolationReports(status = "") {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return this.request(`/api/staff/violation-reports${qs}`);
  }

  async createViolationReport(payload) {
    return this.request("/api/staff/violation-reports", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async listStaffOverdueClearances() {
    return this.request("/api/staff/overdue-clearances");
  }

  async confirmStaffOverdueClearance(appealId) {
    return this.request(`/api/staff/overdue-clearances/${encodeURIComponent(appealId)}/confirm`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  }

  async listViolationReportsAdmin(status = "") {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return this.request(`/api/admin/violation-reports${qs}`);
  }

  async dismissViolationReport(reportId) {
    return this.request(`/api/admin/violation-reports/${encodeURIComponent(reportId)}/dismiss`, {
      method: "POST",
      body: JSON.stringify({}),
    });
  }

  async suspendStudentAdmin(studentId, payload) {
    return this.request(`/api/admin/students/${encodeURIComponent(studentId)}/suspend`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async reactivateStudentAdmin(studentId, note = "") {
    return this.request(`/api/admin/students/${encodeURIComponent(studentId)}/reactivate`, {
      method: "POST",
      body: JSON.stringify({ note }),
    });
  }

  async listAppealsAdmin() {
    return this.request("/api/admin/appeals");
  }

  async resolveAppealAdmin(appealId, decision, note = "") {
    return this.request(`/api/admin/appeals/${encodeURIComponent(appealId)}/resolve`, {
      method: "POST",
      body: JSON.stringify({ decision, note }),
    });
  }

  async downloadAppealFile(appealId, fileName = "apology-file") {
    const res = await fetch(`/api/admin/appeals/${encodeURIComponent(appealId)}/file`, {
      headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
    });
    if (!res.ok) {
      let msg = "Could not download apology file.";
      try {
        const j = await res.json();
        if (j?.error) msg = j.error;
      } catch {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName || "apology-file";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export const store = new LibraryStore();

export function showToast(message) {
  const mount = document.getElementById("toast-mount");
  if (!mount) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  mount.innerHTML = "";
  mount.appendChild(el);
  setTimeout(() => {
    if (mount.contains(el)) mount.removeChild(el);
  }, 3200);
}
