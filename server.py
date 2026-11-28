"""HTTP server and REST API for KIU Smart Library Management System."""

from __future__ import annotations

import json
import mimetypes
import os
import re
import sqlite3
import urllib.parse
import zipfile
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape as xml_escape

import db

PUBLIC_DIR = Path(__file__).resolve().parent / "public"
DOWNLOADS_DIR = PUBLIC_DIR / "downloads"
HOST = os.environ.get("KIU_HOST", "127.0.0.1")
PORT = int(os.environ.get("KIU_PORT", "8000"))

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/png", ".png")
mimetypes.add_type("image/svg+xml", ".svg")


def _pdf_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _build_sample_pdf_bytes() -> bytes:
    """Build a valid minimal PDF 1.4 sample file with accurate xref byte offsets."""
    lines = [
        ("F2", 18, 72, 730, "KIU Smart Library - Sample E-Book Resource"),
        ("F1", 11, 72, 708, "(Karakoram International University Digital Archive)"),
        ("F2", 12, 72, 668, "Digital Resource Access Notice"),
        ("F1", 10.5, 72, 646, "This sample PDF file verifies instant offline & browser download functionality"),
        ("F1", 10.5, 72, 630, "for E-Book entries in the Karakoram International University Smart Library Catalog."),
        ("F1", 10.5, 72, 602, "Catalog Access Guidelines:"),
        ("F1", 10.5, 72, 584, "- Physical Books display real-time shelf status (Available in Library / Borrowed)."),
        ("F1", 10.5, 72, 568, "- Digital E-Books are available immediately as downloadable PDF publications."),
        ("F1", 10.5, 72, 552, "- Lecture Notes, Past Papers, and Research Archives download as DOCX files."),
        ("F1", 10.5, 72, 524, "Academic Integrity: Please cite all KIU Smart Library materials appropriately."),
    ]
    stream_cmds = ["BT"]
    for font, size, x, y, txt in lines:
        stream_cmds.append(f"/{font} {size} Tf 1 0 0 1 {x} {y} Tm ({_pdf_escape(txt)}) Tj")
    stream_cmds.append("ET")
    content_bytes = "\n".join(stream_cmds).encode("latin-1")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
        (
            f"6 0 obj\n<< /Length {len(content_bytes)} >>\nstream\n".encode("ascii")
            + content_bytes
            + b"\nendstream\nendobj\n"
        ),
    ]

    buf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(buf))
        buf.extend(obj)

    xref_pos = len(buf)
    buf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    buf.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    buf.extend(
        (
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(buf)


def ensure_sample_downloads() -> None:
    """Create valid sample.pdf and sample.docx inside public/downloads/ using stdlib only."""
    DOWNLOADS_DIR.mkdir(parents=True, exist_ok=True)

    pdf_path = DOWNLOADS_DIR / "sample.pdf"
    pdf_path.write_bytes(_build_sample_pdf_bytes())

    docx_path = DOWNLOADS_DIR / "sample.docx"
    paragraphs = [
        "KIU Smart Library — Sample Academic Notes / Research / Paper Resource",
        "Karakoram International University · Central Digital Repository",
        "Document Overview:",
        "This valid OOXML Word (.docx) document is provided by the KIU Smart Library server for Notes, Past Papers, and Research Paper catalog items.",
        "Students and researchers can open this document cleanly in Microsoft Word, Google Docs, or LibreOffice Writer.",
        "Citation Reminder: Always acknowledge course instructors, authors, and Karakoram International University repositories in academic submissions.",
    ]
    body_xml = "".join(
        f'<w:p><w:r><w:t xml:space="preserve">{xml_escape(p)}</w:t></w:r></w:p>'
        for p in paragraphs
    )
    content_types_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/word/document.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
        "</Types>"
    )
    rels_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
        'Target="word/document.xml"/>'
        "</Relationships>"
    )
    doc_rels_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>'
    )
    document_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        f"<w:body>{body_xml}<w:sectPr/></w:body>"
        "</w:document>"
    )

    with zipfile.ZipFile(docx_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types_xml)
        zf.writestr("_rels/.rels", rels_xml)
        zf.writestr("word/_rels/document.xml.rels", doc_rels_xml)
        zf.writestr("word/document.xml", document_xml)


class LibraryRequestHandler(BaseHTTPRequestHandler):
    server_version = "KIUSmartLibrary/1.0"

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        # Clean concise request logs
        print(f"[{self.address_string()}] {format % args}")

    def _send_json(self, status: int, payload: Any, extra_headers: dict[str, str] | None = None) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def _bearer_token(self) -> str:
        auth = self.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            return auth[7:].strip()
        return ""

    def _current_user(self) -> dict[str, Any] | None:
        return db.get_user_by_token(self._bearer_token())

    def _require_staff(self) -> dict[str, Any] | None:
        user = self._current_user()
        if not user:
            self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
            return None
        if user["role"] not in ("admin", "staff"):
            self._send_json(HTTPStatus.FORBIDDEN, {"error": "Admin or library staff access required"})
            return None
        return user

    def do_GET(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed.path).rstrip("/") or "/"
        qs = urllib.parse.parse_qs(parsed.query)

        if path.startswith("/api/"):
            self._handle_api_get(path, qs)
            return

        self._serve_static_or_spa(path)

    def do_POST(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed.path).rstrip("/") or "/"
        try:
            body = self._read_json()
        except json.JSONDecodeError:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
            return

        if path == "/api/auth/student/signup":
            try:
                user, otp_code = db.register_student(body)
                self._send_json(
                    HTTPStatus.CREATED,
                    {
                        "ok": True,
                        "user": user,
                        "verificationCode": otp_code,
                        "message": "Account created successfully. Please verify your email.",
                    },
                )
            except (ValueError, sqlite3.IntegrityError) as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if path == "/api/auth/student/verify":
            email_or_sid = str(body.get("email") or body.get("studentId") or body.get("identifier") or "")
            code = str(body.get("code") or "")
            remember_me = bool(body.get("rememberMe", False))
            try:
                user, token = db.verify_student_otp(email_or_sid, code, remember_me=remember_me)
                self._send_json(HTTPStatus.OK, {"token": token, "user": user})
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if path == "/api/auth/student/resend-otp":
            email_or_sid = str(body.get("email") or body.get("studentId") or body.get("identifier") or "")
            try:
                otp_code = db.resend_student_otp(email_or_sid)
                self._send_json(HTTPStatus.OK, {"ok": True, "verificationCode": otp_code})
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if path == "/api/auth/student/login":
            identifier = str(body.get("identifier") or body.get("email") or body.get("studentId") or "")
            password = str(body.get("password") or "")
            remember_me = bool(body.get("rememberMe", False))
            if not identifier.strip() or not password:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Student ID / University Email and password are required."})
                return
            user, token = db.authenticate_user(identifier, password, remember_me=remember_me)
            if not user:
                self._send_json(
                    HTTPStatus.UNAUTHORIZED,
                    {"error": "Invalid student ID or password. Please check your credentials and try again."},
                )
                return
            if user["role"] in ("admin", "staff"):
                if token and token not in ("PENDING", "INACTIVE"):
                    db.logout_token(token)
                self._send_json(
                    HTTPStatus.FORBIDDEN,
                    {
                        "error": "This account belongs to Library Staff or Administration.",
                        "code": "ADMIN_ACCOUNT",
                    },
                )
                return
            if token == "PENDING":
                self._send_json(
                    HTTPStatus.FORBIDDEN,
                    {
                        "error": "Your email is not verified yet. Please complete your 6-digit verification code.",
                        "code": "PENDING_VERIFICATION",
                        "email": user["email"],
                    },
                )
                return
            if token == "INACTIVE":
                self._send_json(
                    HTTPStatus.FORBIDDEN,
                    {"error": "Your student account is currently Inactive. Please contact KIU Central Library."},
                )
                return
            self._send_json(HTTPStatus.OK, {"token": token, "user": user})
            return

        if path == "/api/auth/admin/signup":
            try:
                user = db.register_staff(body)
                self._send_json(
                    HTTPStatus.CREATED,
                    {
                        "ok": True,
                        "user": user,
                        "message": "Staff account created successfully. You may now sign in.",
                    },
                )
            except (ValueError, sqlite3.IntegrityError) as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if path == "/api/auth/admin/login":
            identifier = str(body.get("identifier") or body.get("email") or body.get("username") or "")
            password = str(body.get("password") or "")
            remember_me = bool(body.get("rememberMe", False))
            if not identifier.strip() or not password:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Username or email and password are required."})
                return
            user, token = db.authenticate_user(identifier, password, remember_me=remember_me)
            if not user:
                self._send_json(
                    HTTPStatus.UNAUTHORIZED,
                    {"error": "Invalid username or password. Please try again."},
                )
                return
            if user["role"] not in ("admin", "staff"):
                if token and token not in ("PENDING", "INACTIVE"):
                    db.logout_token(token)
                self._send_json(
                    HTTPStatus.FORBIDDEN,
                    {"error": "Access denied. This portal is restricted to authorized KIU Library personnel."},
                )
                return
            if token == "INACTIVE":
                self._send_json(
                    HTTPStatus.FORBIDDEN,
                    {"error": "This staff account is currently Inactive. Contact Library Administration."},
                )
                return
            self._send_json(HTTPStatus.OK, {"token": token, "user": user})
            return

        if path == "/api/auth/reset-password":
            identifier = str(body.get("identifier") or body.get("email") or "")
            new_password = str(body.get("newPassword") or body.get("password") or "")
            portal = str(body.get("portal") or "")
            try:
                user = db.reset_user_password(identifier, new_password, portal=portal)
                self._send_json(
                    HTTPStatus.OK,
                    {"ok": True, "user": user, "message": "Password reset successfully. You can now sign in."},
                )
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if path == "/api/auth/login":
            identifier = str(body.get("identifier") or body.get("email") or body.get("username") or "")
            password = str(body.get("password") or "")
            portal = str(body.get("portal") or "")
            remember_me = bool(body.get("rememberMe", False))
            if not identifier or not password:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Email/username and password are required"})
                return
            user, token = db.authenticate_user(identifier, password, remember_me=remember_me)
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Invalid credentials. Please check your email/username and password."})
                return
            if token in ("INACTIVE", "PENDING"):
                self._send_json(HTTPStatus.FORBIDDEN, {"error": f"Your account status is {token}. Please complete verification or contact KIU Central Library."})
                return
            if portal == "admin" and user["role"] not in ("admin", "staff"):
                db.logout_token(token or "")
                self._send_json(HTTPStatus.FORBIDDEN, {"error": "This portal is restricted to Admin and Library Staff accounts."})
                return
            self._send_json(HTTPStatus.OK, {"token": token, "user": user})
            return

        if path == "/api/auth/signup":
            role = str(body.get("role") or "student")
            if role not in ("student", "admin", "staff"):
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid role"})
                return
            try:
                user = db.create_user(body)
                _, token = db.authenticate_user(user["email"], str(body.get("password", "")))
                self._send_json(HTTPStatus.CREATED, {"token": token, "user": user})
            except (ValueError, sqlite3.IntegrityError) as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if path == "/api/auth/logout":
            db.logout_token(self._bearer_token())
            self._send_json(HTTPStatus.OK, {"ok": True})
            return

        if path == "/api/contact":
            try:
                created = db.create_contact_inquiry(body)
                self._send_json(HTTPStatus.CREATED, {"inquiry": created})
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if path == "/api/bookmarks":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            book_id = str(body.get("bookId", "")).strip()
            if not book_id:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "bookId is required"})
                return
            try:
                result = db.toggle_bookmark(user["id"], book_id)
                self._send_json(HTTPStatus.OK, result)
            except ValueError as exc:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": str(exc)})
            return

        if path == "/api/book-requests":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            try:
                created = db.create_book_request(user, body)
                self._send_json(HTTPStatus.CREATED, {"request": created})
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if path == "/api/borrowings/request":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            try:
                created = db.request_online_borrowing(user, body)
                self._send_json(HTTPStatus.CREATED, {"borrowing": created})
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if path.startswith("/api/messages/") and path.endswith("/read"):
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            parts = path.split("/")
            if len(parts) != 5 or not parts[3]:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Message not found"})
                return
            updated = db.mark_message_read(user["id"], parts[3])
            if not updated:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Message not found"})
                return
            self._send_json(HTTPStatus.OK, updated)
            return

        staff_user = self._require_staff()
        if not staff_user:
            return

        try:
            if path in ("/api/books", "/api/admin/books"):
                self._send_json(HTTPStatus.CREATED, {"book": db.create_book(body)})
            elif path == "/api/users":
                self._send_json(HTTPStatus.CREATED, {"user": db.create_user(body)})
            elif path == "/api/admin/students":
                self._send_json(HTTPStatus.CREATED, {"student": db.create_student_admin(body)})
            elif path == "/api/borrowings":
                self._send_json(HTTPStatus.CREATED, {"borrowing": db.create_borrowing(body)})
            elif path == "/api/borrowings/issue":
                self._send_json(HTTPStatus.CREATED, {"borrowing": db.issue_borrowing(body)})
            elif path == "/api/borrowings/return":
                borrowing_id = str(body.get("borrowingId") or body.get("id") or "").strip()
                updated = db.return_borrowing(borrowing_id)
                if not updated:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Borrowing record not found"})
                    return
                self._send_json(HTTPStatus.OK, {"borrowing": updated})
            elif path.startswith("/api/borrowings/") and path.endswith("/approve"):
                parts = path.split("/")
                if len(parts) != 5 or not parts[3]:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Borrowing not found"})
                    return
                updated = db.approve_borrowing_request(parts[3], staff_user)
                if not updated:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Borrowing record not found"})
                    return
                self._send_json(HTTPStatus.OK, {"borrowing": updated})
            elif path.startswith("/api/borrowings/") and path.endswith("/reject"):
                parts = path.split("/")
                if len(parts) != 5 or not parts[3]:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Borrowing not found"})
                    return
                updated = db.reject_borrowing_request(parts[3], staff_user, str(body.get("reason") or ""))
                if not updated:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Borrowing record not found"})
                    return
                self._send_json(HTTPStatus.OK, {"borrowing": updated})
            elif path.startswith("/api/borrowings/") and path.endswith("/extend"):
                parts = path.split("/")
                if len(parts) != 5 or not parts[3]:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Borrowing not found"})
                    return
                updated = db.extend_borrowing_due_date(
                    parts[3],
                    days=int(body.get("days") or 7),
                    new_due_date=body.get("dueDate"),
                )
                if not updated:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Borrowing record not found"})
                    return
                self._send_json(HTTPStatus.OK, {"borrowing": updated})
            elif path.startswith("/api/borrowings/") and path.endswith("/remind"):
                parts = path.split("/")
                if len(parts) != 5 or not parts[3]:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Borrowing not found"})
                    return
                notif = db.send_overdue_reminder(
                    parts[3],
                    admin_user=staff_user,
                    fine_amount=body.get("fineAmount"),
                    custom_body=body.get("body"),
                    category=body.get("category"),
                )
                if not notif:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Borrowing record not found"})
                    return
                self._send_json(HTTPStatus.CREATED, {"notification": notif})
            elif path.startswith("/api/book-requests/") and path.endswith("/status"):
                parts = path.split("/")
                if len(parts) != 5 or not parts[3]:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Book request not found"})
                    return
                updated = db.update_book_request_status(
                    parts[3],
                    str(body.get("status") or ""),
                    staff_user,
                    str(body.get("note") or ""),
                )
                if not updated:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Book request not found"})
                    return
                self._send_json(HTTPStatus.OK, {"request": updated})
            elif path == "/api/messages/send":
                sent = db.send_student_message(staff_user, body)
                self._send_json(HTTPStatus.CREATED, {"message": sent})
            elif path in ("/api/notifications", "/api/admin/notifications"):
                self._send_json(HTTPStatus.CREATED, {"notification": db.create_notification(body)})
            else:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
        except (ValueError, sqlite3.IntegrityError) as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})

    def do_PUT(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed.path).rstrip("/") or "/"
        if path == "/api/student/profile":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            try:
                body = self._read_json()
            except json.JSONDecodeError:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
                return
            try:
                updated = db.update_student_profile(user["id"], body)
                if not updated:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "User not found"})
                    return
                self._send_json(HTTPStatus.OK, {"user": updated})
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if not self._require_staff():
            return
        try:
            body = self._read_json()
        except json.JSONDecodeError:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Invalid JSON body"})
            return

        try:
            if path.startswith("/api/books/") or path.startswith("/api/admin/books/"):
                book_id = path.rsplit("/", 1)[-1]
                book = db.update_book(book_id, body)
                if not book:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Book not found"})
                    return
                self._send_json(HTTPStatus.OK, {"book": book})
            elif path.startswith("/api/users/"):
                user = db.update_user(path.split("/", 3)[3], body)
                if not user:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "User not found"})
                    return
                self._send_json(HTTPStatus.OK, {"user": user})
            elif path.startswith("/api/borrowings/"):
                borrowing = db.update_borrowing(path.split("/", 3)[3], body)
                if not borrowing:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Borrowing not found"})
                    return
                self._send_json(HTTPStatus.OK, {"borrowing": borrowing})
            elif path.startswith("/api/notifications/") or path.startswith("/api/admin/notifications/"):
                notif_id = path.rsplit("/", 1)[-1]
                notif = db.update_notification(notif_id, body)
                if not notif:
                    self._send_json(HTTPStatus.NOT_FOUND, {"error": "Notification not found"})
                    return
                self._send_json(HTTPStatus.OK, {"notification": notif})
            else:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
        except (ValueError, sqlite3.IntegrityError) as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})

    def do_DELETE(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        path = urllib.parse.unquote(parsed.path).rstrip("/") or "/"
        if path.startswith("/api/bookmarks/"):
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            book_id = path.split("/", 3)[3]
            result = db.remove_bookmark(user["id"], book_id)
            self._send_json(HTTPStatus.OK, result)
            return

        if not self._require_staff():
            return

        try:
            if path.startswith("/api/books/") or path.startswith("/api/admin/books/"):
                ok = db.delete_book(path.rsplit("/", 1)[-1])
            elif path.startswith("/api/users/"):
                ok = db.delete_user(path.split("/", 3)[3])
            elif path.startswith("/api/borrowings/"):
                ok = db.delete_borrowing(path.split("/", 3)[3])
            elif path.startswith("/api/notifications/") or path.startswith("/api/admin/notifications/"):
                ok = db.delete_notification(path.rsplit("/", 1)[-1])
            else:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
                return
        except ValueError as exc:
            self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return

        if not ok:
            self._send_json(HTTPStatus.NOT_FOUND, {"error": "Record not found"})
            return
        self._send_json(HTTPStatus.OK, {"ok": True})

    def _handle_api_get(self, path: str, qs: dict[str, list[str]]) -> None:
        if path == "/api/stats":
            self._send_json(HTTPStatus.OK, db.get_stats(), {"Access-Control-Allow-Origin": "*"})
            return

        if path == "/api/auth/me":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.OK, {"authenticated": False, "user": None})
                return
            self._send_json(HTTPStatus.OK, {"authenticated": True, "user": user})
            return

        if path == "/api/books":
            q = (qs.get("q", [""])[0] or "").strip() or None
            category = (qs.get("category", [""])[0] or "").strip() or None
            resource_type = (qs.get("type", [""])[0] or "").strip() or None
            status = (qs.get("status", [""])[0] or "").strip() or None
            sort = (qs.get("sort", [""])[0] or "").strip() or None
            limit_raw = (qs.get("limit", [""])[0] or "").strip()
            page_raw = (qs.get("page", [""])[0] or "").strip()
            limit = int(limit_raw) if limit_raw.isdigit() else None
            if page_raw.isdigit():
                page = max(1, int(page_raw))
                per_page = limit if limit and limit > 0 else 24
                total = db.count_books(q, category, resource_type, status)
                total_pages = max(1, (total + per_page - 1) // per_page)
                page = min(page, total_pages)
                offset = (page - 1) * per_page
                books = db.list_books(q, category, resource_type, status, sort, per_page, offset)
                self._send_json(
                    HTTPStatus.OK,
                    {
                        "books": books,
                        "total": total,
                        "page": page,
                        "limit": per_page,
                        "totalPages": total_pages,
                    },
                )
            else:
                self._send_json(
                    HTTPStatus.OK,
                    {"books": db.list_books(q, category, resource_type, status, sort, limit)},
                )
            return

        if path.startswith("/api/books/"):
            book = db.get_book(path.split("/", 3)[3])
            if not book:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Book not found"})
                return
            self._send_json(HTTPStatus.OK, {"book": book})
            return

        if path == "/api/notifications":
            limit_raw = qs.get("limit", [None])[0]
            limit = int(limit_raw) if limit_raw and limit_raw.isdigit() else None
            self._send_json(HTTPStatus.OK, {"notifications": db.list_notifications(limit)})
            return

        if path == "/api/users":
            if not self._require_staff():
                return
            role = qs.get("role", [None])[0]
            q = qs.get("q", [None])[0]
            status = qs.get("status", [None])[0]
            self._send_json(HTTPStatus.OK, {"users": db.list_users(role, q, status)})
            return

        if path.startswith("/api/users/"):
            user = self._current_user()
            target_id = path.split("/", 3)[3]
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            if user["role"] not in ("admin", "staff") and user["id"] != target_id:
                self._send_json(HTTPStatus.FORBIDDEN, {"error": "Forbidden"})
                return
            found = db.get_user(target_id)
            if not found:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "User not found"})
                return
            self._send_json(HTTPStatus.OK, {"user": found})
            return

        if path == "/api/admin/students":
            if not self._require_staff():
                return
            q = qs.get("q", [None])[0]
            department = qs.get("department", [None])[0]
            program = qs.get("program", [None])[0]
            semester = qs.get("semester", [None])[0]
            status = qs.get("status", [None])[0]
            page_raw = qs.get("page", ["1"])[0]
            limit_raw = qs.get("limit", ["10"])[0]
            page = int(page_raw) if str(page_raw).isdigit() else 1
            limit = int(limit_raw) if str(limit_raw).isdigit() else 10
            self._send_json(
                HTTPStatus.OK,
                db.list_students_admin(q, department, program, semester, status, page, limit),
            )
            return

        if path.startswith("/api/admin/students/"):
            if not self._require_staff():
                return
            target_id = path.split("/", 4)[4]
            detail = db.get_student_profile_data(target_id)
            if not detail:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Student not found"})
                return
            self._send_json(HTTPStatus.OK, detail)
            return

        if path == "/api/management/analytics":
            if not self._require_staff():
                return
            self._send_json(HTTPStatus.OK, db.get_management_analytics())
            return

        if path == "/api/admin/reports/export":
            if not self._require_staff():
                return
            report_type = (qs.get("type", ["inventory"])[0] or "inventory").strip()
            try:
                filename, csv_content = db.export_report_csv(report_type)
            except ValueError as exc:
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
                return
            data = csv_content.encode("utf-8-sig")
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/csv; charset=utf-8")
            self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
            return

        if path == "/api/admin/summary-counts":
            if not self._require_staff():
                return
            self._send_json(HTTPStatus.OK, db.get_admin_summary_counts())
            return

        if path == "/api/admin/book-requests":
            if not self._require_staff():
                return
            status = qs.get("status", [None])[0]
            q = qs.get("q", [None])[0]
            self._send_json(HTTPStatus.OK, {"requests": db.list_all_book_requests_admin(status, q)})
            return

        if path == "/api/messages/sent":
            if not self._require_staff():
                return
            limit_raw = qs.get("limit", ["60"])[0]
            limit = int(limit_raw) if str(limit_raw).isdigit() else 60
            self._send_json(HTTPStatus.OK, {"messages": db.list_sent_messages_admin(limit)})
            return

        if path == "/api/messages/my":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            self._send_json(HTTPStatus.OK, db.list_student_messages(user["id"]))
            return

        if path == "/api/borrowings/my-pending-books":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.OK, {"bookIds": []})
                return
            self._send_json(HTTPStatus.OK, {"bookIds": db.list_pending_borrow_book_ids(user)})
            return

        if path == "/api/admin/borrowings":
            if not self._require_staff():
                return
            tab = qs.get("tab", ["current"])[0]
            q = qs.get("q", [None])[0]
            status = qs.get("status", [None])[0]
            date_filter = qs.get("date", [None])[0]
            student_id = qs.get("studentId", [None])[0]
            book_id = qs.get("bookId", [None])[0]
            page_raw = qs.get("page", ["1"])[0]
            limit_raw = qs.get("limit", ["10"])[0]
            page = int(page_raw) if str(page_raw).isdigit() else 1
            limit = int(limit_raw) if str(limit_raw).isdigit() else 10
            self._send_json(
                HTTPStatus.OK,
                db.list_borrowings_admin(tab, q, status, date_filter, student_id, book_id, page, limit),
            )
            return

        if path == "/api/borrowings":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            status = qs.get("status", [None])[0]
            if user["role"] in ("admin", "staff"):
                student_id = qs.get("studentId", [None])[0]
                self._send_json(HTTPStatus.OK, {"borrowings": db.list_borrowings(student_id, status)})
            else:
                self._send_json(HTTPStatus.OK, {"borrowings": db.list_borrowings(user.get("studentId"), status)})
            return

        if path == "/api/student/profile":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            profile = db.get_student_profile_data(user["id"])
            if not profile:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Profile not found"})
                return
            self._send_json(HTTPStatus.OK, profile)
            return

        if path == "/api/bookmarks":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.OK, {"bookIds": []})
                return
            self._send_json(HTTPStatus.OK, {"bookIds": db.list_user_bookmark_ids(user["id"])})
            return

        if path == "/api/book-requests/my":
            user = self._current_user()
            if not user:
                self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "Authentication required"})
                return
            self._send_json(HTTPStatus.OK, {"requests": db.list_user_book_requests(user["id"])})
            return

        if path.startswith("/api/resources/") and path.endswith("/download"):
            parts = path.split("/")
            if len(parts) != 5 or not parts[3]:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Resource not found"})
                return
            book = db.get_book(parts[3])
            if not book:
                self._send_json(HTTPStatus.NOT_FOUND, {"error": "Resource not found"})
                return
            r_type = str(book.get("resourceType") or "Book").strip()
            if r_type.lower() == "book":
                self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Physical library books cannot be downloaded."})
                return

            ensure_sample_downloads()
            if r_type.lower() == "e-book":
                file_path = DOWNLOADS_DIR / "sample.pdf"
                content_type = "application/pdf"
                ext = "pdf"
            else:
                file_path = DOWNLOADS_DIR / "sample.docx"
                content_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                ext = "docx"

            slug = re.sub(r"[^A-Za-z0-9]+", "-", str(book.get("title") or book["id"])).strip("-")[:48] or book["id"]
            download_name = f"KIU-{slug}.{ext}"
            data = file_path.read_bytes()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Disposition", f'attachment; filename="{download_name}"')
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
            return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    def _serve_static_or_spa(self, path: str) -> None:
        rel = path.lstrip("/")
        candidate = (PUBLIC_DIR / rel).resolve() if rel else (PUBLIC_DIR / "index.html")

        # Prevent directory traversal outside PUBLIC_DIR
        if PUBLIC_DIR.resolve() not in candidate.parents and candidate != PUBLIC_DIR.resolve():
            self.send_error(HTTPStatus.FORBIDDEN)
            return

        # Serve existing static files (assets, css, js, etc.), otherwise SPA fallback to index.html
        if candidate.is_file():
            target = candidate
        elif "." in Path(rel).name:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        else:
            target = PUBLIC_DIR / "index.html"

        data = target.read_bytes()
        mime_type, _ = mimetypes.guess_type(str(target))
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", mime_type or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def run() -> None:
    db.init_db()
    ensure_sample_downloads()
    server = ThreadingHTTPServer((HOST, PORT), LibraryRequestHandler)
    print(f"KIU Smart Library server running at http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down KIU Smart Library server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    run()
