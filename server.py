"""Unified Flask WSGI entrypoint for KIU Smart Library (Vercel root entrypoint & local runner)."""

from __future__ import annotations

import io
import mimetypes
import os
import re
import sqlite3
import struct
import zipfile
import zlib
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape as xml_escape

from flask import Flask, Response, jsonify, make_response, request, send_file

import db

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = Path(os.path.join(BASE_DIR, "public"))

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/png", ".png")
mimetypes.add_type("image/svg+xml", ".svg")

app = Flask(__name__, static_folder=os.path.join(BASE_DIR, "public"), static_url_path="")
app.url_map.strict_slashes = False


def _pdf_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _build_sample_pdf_bytes() -> bytes:
    """Build a valid minimal PDF 1.4 sample file entirely in memory."""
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


_PDF_LOGO_CACHE: tuple[int, int, bytes] | None = None


def _pdf_safe_text(value: Any) -> str:
    text = (
        str(value or "")
        .replace("\u2014", "-")
        .replace("\u2013", "-")
        .replace("\u00b7", "|")
        .replace("\u2018", "'")
        .replace("\u2019", "'")
        .replace("\u201c", '"')
        .replace("\u201d", '"')
    )
    return text.encode("latin-1", "replace").decode("latin-1")


def _wrap_pdf_text(text: str, max_chars: int) -> list[str]:
    clean = " ".join(_pdf_safe_text(text).split())
    if not clean:
        return ["-"]
    words = clean.split(" ")
    lines: list[str] = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}".strip() if cur else w
        if len(cand) <= max_chars:
            cur = cand
        else:
            if cur:
                lines.append(cur)
            cur = w[:max_chars]
    if cur:
        lines.append(cur)
    return lines


def _load_kiu_logo_rgb_xobject(stride: int = 8) -> tuple[int, int, bytes] | None:
    global _PDF_LOGO_CACHE
    if _PDF_LOGO_CACHE is not None:
        return _PDF_LOGO_CACHE
    logo_path = PUBLIC_DIR / "assets" / "kiu logo.png"
    if not logo_path.exists():
        return None
    data = logo_path.read_bytes()
    if len(data) < 29 or data[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    pos = 8
    width = height = bit_depth = color_type = 0
    idat_parts: list[bytes] = []
    while pos + 8 <= len(data):
        length = struct.unpack(">I", data[pos : pos + 4])[0]
        ctype = data[pos + 4 : pos + 8]
        payload = data[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            width, height, bit_depth, color_type = struct.unpack(">IIBB", payload[:10])
        elif ctype == b"IDAT":
            idat_parts.append(payload)
        elif ctype == b"IEND":
            break
    if not width or not height or bit_depth != 8 or color_type not in (2, 6):
        return None
    bpp = 4 if color_type == 6 else 3
    raw = zlib.decompress(b"".join(idat_parts))
    row_bytes = width * bpp
    recon = bytearray(height * row_bytes)

    def _paeth(a: int, b: int, c: int) -> int:
        p = a + b - c
        pa = abs(p - a)
        pb = abs(p - b)
        pc = abs(p - c)
        if pa <= pb and pa <= pc:
            return a
        return b if pb <= pc else c

    idx = 0
    for y in range(height):
        flt = raw[idx]
        idx += 1
        row_start = y * row_bytes
        prev_start = (y - 1) * row_bytes
        for x in range(row_bytes):
            val = raw[idx + x]
            a = recon[row_start + x - bpp] if x >= bpp else 0
            b = recon[prev_start + x] if y > 0 else 0
            c = recon[prev_start + x - bpp] if (y > 0 and x >= bpp) else 0
            if flt == 1:
                val = (val + a) & 0xFF
            elif flt == 2:
                val = (val + b) & 0xFF
            elif flt == 3:
                val = (val + ((a + b) >> 1)) & 0xFF
            elif flt == 4:
                val = (val + _paeth(a, b, c)) & 0xFF
            recon[row_start + x] = val
        idx += row_bytes

    out_rgb = bytearray()
    out_w = (width + stride - 1) // stride
    out_h = (height + stride - 1) // stride
    for y in range(0, height, stride):
        base = y * row_bytes
        for x in range(0, width, stride):
            px = base + x * bpp
            r, g, b = recon[px], recon[px + 1], recon[px + 2]
            if bpp == 4:
                a = recon[px + 3] / 255.0
                r = int(r * a + 255 * (1.0 - a))
                g = int(g * a + 255 * (1.0 - a))
                b = int(b * a + 255 * (1.0 - a))
            out_rgb.extend((r, g, b))
    compressed = zlib.compress(bytes(out_rgb), level=6)
    _PDF_LOGO_CACHE = (out_w, out_h, compressed)
    return _PDF_LOGO_CACHE


def _build_overdue_receipt_pdf_bytes(ctx: dict[str, Any]) -> bytes:
    u = ctx.get("user") or {}
    overdue_items = list(ctx.get("overdueLoans") or [])
    logo_xobj = _load_kiu_logo_rgb_xobject()
    now_str = datetime.now(timezone.utc).strftime("%d %b %Y")
    stu_code = str(u.get("studentId") or u.get("id") or "KIU-STUDENT")
    receipt_no = f"RCPT-{re.sub(r'[^A-Za-z0-9]', '', stu_code)[-8:]}"
    page_w = 340
    page_h = 500
    margin = 22
    right_x = page_w - margin

    cmds: list[str] = []

    def text_at(font: str, size: float, x: float, y: float, txt: str, rgb: tuple[float, float, float]) -> None:
        safe = _pdf_escape(_pdf_safe_text(txt))
        cmds.append(f"{rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} rg BT /{font} {size} Tf 1 0 0 1 {x:.2f} {y:.2f} Tm ({safe}) Tj ET")

    def hline(y: float, lw: float = 0.6, rgb: tuple[float, float, float] = (0.78, 0.82, 0.87)) -> None:
        cmds.append(f"{lw:.2f} w {rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} RG {margin} {y:.2f} m {right_x} {y:.2f} l S")

    ink = (0.09, 0.13, 0.19)
    muted = (0.40, 0.46, 0.54)
    line_col = (0.78, 0.82, 0.87)

    if logo_xobj:
        cmds.append("q 26 0 0 26 22 454 cm /Im1 Do Q")
        brand_x = 54
    else:
        brand_x = 22

    text_at("F2", 13, brand_x, 466, "KIU Smart Library", ink)
    text_at("F1", 7.5, brand_x, 455, "Karakoram International University | Central Library", muted)
    hline(445, 0.8, (0.55, 0.61, 0.69))

    text_at("F2", 10, margin, 428, "OVERDUE RECEIPT", ink)
    text_at("F1", 7.5, 224, 430, f"Ref: {receipt_no}", muted)
    text_at("F1", 7.5, 224, 420, f"Date: {now_str}", muted)
    hline(412, 0.5, line_col)

    info_rows = [
        ("Name:", str(u.get("fullName") or "-")),
        ("Student ID:", stu_code),
        ("Department:", str(u.get("department") or "-")),
        ("Program:", str(u.get("program") or "-")),
        ("Semester:", str(u.get("semester") or "-")),
        ("Status:", "Suspended (Overdue Hold)"),
        ("Suspended:", str(u.get("suspended_at") or "-")),
    ]
    y = 396
    for lbl, val in info_rows:
        text_at("F2", 8, margin, y, lbl, muted)
        text_at("F1", 8.2, 84, y, val[:36], ink)
        y -= 14

    reason_lines = _wrap_pdf_text(f"Reason: {u.get('suspension_reason') or 'Overdue books exceeding 5-day hold.'}", 48)
    for rline in reason_lines[:2]:
        text_at("F1", 7.6, margin, y, rline, muted)
        y -= 11

    y -= 4
    hline(y, 0.7, (0.55, 0.61, 0.69))
    y -= 14
    text_at("F2", 8.5, margin, y, "Itemized Overdue & Fee Details", ink)
    text_at("F2", 8.5, 266, y, "Amount", ink)
    y -= 6
    hline(y, 0.5, line_col)
    y -= 14

    total_fine = 0
    total_extra = 0
    total_due = 0

    for item in overdue_items[:4]:
        b_title = _pdf_safe_text(item.get("bookTitle") or item.get("bookId") or "Overdue Book")[:33]
        b_id = str(item.get("id") or "-")[:10]
        due_dt = str(item.get("dueDate") or "-")[:12]
        days_over = int(item.get("daysOverdue") or 0)
        fine_amt = int(item.get("overdueFine") or 0)
        extra_amt = int(item.get("extraFee") or item.get("extra_fee") or 0)
        line_total = int(item.get("totalDue") or (fine_amt + extra_amt))
        total_fine += fine_amt
        total_extra += extra_amt
        total_due += line_total

        text_at("F2", 8, margin, y, b_title, ink)
        text_at("F2", 8, 266, y, f"Rs. {line_total:,}", ink)
        y -= 11
        sub_txt = f"{b_id} | Due {due_dt} | {days_over}d | Fine Rs.{fine_amt:,} | Extra Rs.{extra_amt:,}"
        text_at("F1", 7.2, margin, y, sub_txt[:68], muted)
        y -= 15

    if not overdue_items:
        text_at("F1", 8, margin, y, "Manual overdue hold — fee verified at Circulation Desk", muted)
        text_at("F2", 8, 266, y, "Rs. 0", muted)
        y -= 16

    hline(y + 4, 0.6, line_col)
    y -= 12
    text_at("F1", 8.2, margin, y, "Overdue Fine:", muted)
    text_at("F1", 8.5, 266, y, f"Rs. {total_fine:,}" if (overdue_items or total_fine > 0) else "Desk Check", ink)
    y -= 14
    text_at("F1", 8.2, margin, y, "Extra Fee:", muted)
    text_at("F1", 8.5, 266, y, f"Rs. {total_extra:,}" if (overdue_items or total_extra > 0) else "Desk Check", ink)
    y -= 8
    hline(y, 0.8, (0.55, 0.61, 0.69))
    y -= 14
    text_at("F2", 9.5, margin, y, "Total Payable:", ink)
    text_at("F2", 9.5, 266, y, f"Rs. {total_due:,}" if (overdue_items or total_due > 0) else "At Desk", ink)

    hline(48, 0.5, line_col)
    text_at("F1", 7.2, margin, 35, "Pay at KIU Circulation Desk (Mon - Sat, 8:00 AM - 6:00 PM)", muted)
    text_at("F1", 7.2, margin, 24, "library@kiu.edu.pk  |  Digital clearance receipt", muted)

    content_bytes = "\n".join(cmds).encode("latin-1")

    objects: list[bytes] = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    ]
    xobj_ref = " /XObject << /Im1 7 0 R >>" if logo_xobj else ""
    objects.append(
        f"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {page_w} {page_h}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>{xobj_ref} >> /Contents 6 0 R >>\nendobj\n".encode(
            "ascii"
        )
    )
    objects.append(b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n")
    objects.append(b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n")
    objects.append(
        f"6 0 obj\n<< /Length {len(content_bytes)} >>\nstream\n".encode("ascii")
        + content_bytes
        + b"\nendstream\nendobj\n"
    )
    if logo_xobj:
        lw, lh, img_bytes = logo_xobj
        objects.append(
            f"7 0 obj\n<< /Type /XObject /Subtype /Image /Width {lw} /Height {lh} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length {len(img_bytes)} >>\nstream\n".encode(
                "ascii"
            )
            + img_bytes
            + b"\nendstream\nendobj\n"
        )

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


def _build_sample_docx_bytes() -> bytes:
    """Build a valid OOXML Word (.docx) document entirely in memory."""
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

    mem = io.BytesIO()
    with zipfile.ZipFile(mem, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types_xml)
        zf.writestr("_rels/.rels", rels_xml)
        zf.writestr("word/_rels/document.xml.rels", doc_rels_xml)
        zf.writestr("word/document.xml", document_xml)
    return mem.getvalue()


_EXPANDED_CATALOG_CHECKED = False


@app.before_request
def _bootstrap_db() -> None:
    global _EXPANDED_CATALOG_CHECKED
    db.ensure_db_ready()
    if not _EXPANDED_CATALOG_CHECKED:
        db.seed_expanded_catalog_if_needed()
        _EXPANDED_CATALOG_CHECKED = True


@app.after_request
def _no_store_api(resp: Response) -> Response:
    if request.path.startswith("/api/"):
        resp.headers.setdefault("Cache-Control", "no-store")
    return resp


def _json_response(payload: Any, status: int = 200, extra_headers: dict[str, str] | None = None) -> Response:
    resp = make_response(jsonify(payload), status)
    if extra_headers:
        for k, v in extra_headers.items():
            resp.headers[k] = v
    return resp


def _json_body() -> tuple[dict[str, Any] | None, Response | None]:
    raw = request.get_data()
    if not raw:
        return {}, None
    parsed = request.get_json(silent=True)
    if parsed is None or not isinstance(parsed, dict):
        return None, _json_response({"error": "Invalid JSON body"}, 400)
    return parsed, None


def _bearer_token() -> str:
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        return auth[7:].strip()
    return ""


def _current_user() -> dict[str, Any] | None:
    return db.get_user_by_token(_bearer_token())


def _require_staff() -> tuple[dict[str, Any] | None, Response | None]:
    user = _current_user()
    if not user:
        return None, _json_response({"error": "Authentication required"}, 401)
    if user["role"] not in ("admin", "staff"):
        return None, _json_response({"error": "Admin or library staff access required"}, 403)
    return user, None


def _require_admin() -> tuple[dict[str, Any] | None, Response | None]:
    user = _current_user()
    if not user:
        return None, _json_response({"error": "Authentication required"}, 401)
    if user["role"] != "admin":
        return None, _json_response({"error": "Super Admin authorization required for this control."}, 403)
    return user, None


def _require_duty(*allowed_duties: str) -> tuple[dict[str, Any] | None, Response | None]:
    user = _current_user()
    if not user:
        return None, _json_response({"error": "Authentication required"}, 401)
    if user["role"] == "admin":
        return user, None
    if user["role"] != "staff":
        return None, _json_response({"error": "Admin or library staff access required"}, 403)
    duty = str(user.get("staff_duty") or "").strip()
    if duty in allowed_duties:
        return user, None
    return None, _json_response(
        {"error": f"Access restricted to {' or '.join(allowed_duties)} staff (your assigned duty: {duty or 'Unassigned'})."},
        403,
    )


# --- Public & Auth Routes ---


@app.get("/api/stats")
def api_stats() -> Response:
    return _json_response(db.get_stats(), 200, {"Access-Control-Allow-Origin": "*"})


@app.get("/api/auth/me")
def api_auth_me() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"authenticated": False, "user": None})
    return _json_response({"authenticated": True, "user": user})


@app.post("/api/auth/student/signup")
def api_student_signup() -> Response:
    body, err = _json_body()
    if err:
        return err
    try:
        user, otp_code = db.register_student(body or {})
        return _json_response(
            {
                "ok": True,
                "user": user,
                "verificationCode": otp_code,
                "message": "Account created successfully. Please verify your email.",
            },
            201,
        )
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/auth/student/verify")
def api_student_verify() -> Response:
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    email_or_sid = str(body.get("email") or body.get("studentId") or body.get("identifier") or "")
    code = str(body.get("code") or "")
    remember_me = bool(body.get("rememberMe", False))
    try:
        user, token = db.verify_student_otp(email_or_sid, code, remember_me=remember_me)
        if not token:
            return _json_response(
                {
                    "ok": True,
                    "token": None,
                    "pendingVerification": True,
                    "user": user,
                    "message": (
                        f"Your KIU Smart Library registration ({user.get('studentId') or user.get('email')}) has been submitted "
                        "and is currently awaiting verification by KIU Library Administration."
                    ),
                }
            )
        return _json_response({"token": token, "pendingVerification": False, "user": user})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/auth/student/resend-otp")
def api_student_resend_otp() -> Response:
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    email_or_sid = str(body.get("email") or body.get("studentId") or body.get("identifier") or "")
    try:
        otp_code = db.resend_student_otp(email_or_sid)
        return _json_response({"ok": True, "verificationCode": otp_code})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/auth/student/login")
def api_student_login() -> Response:
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    identifier = str(body.get("identifier") or body.get("email") or body.get("studentId") or "")
    password = str(body.get("password") or "")
    remember_me = bool(body.get("rememberMe", False))
    if not identifier.strip() or not password:
        return _json_response({"error": "Student ID / University Email and password are required."}, 400)
    user, token = db.authenticate_user(identifier, password, remember_me=remember_me)
    if not user:
        return _json_response(
            {"error": "Invalid student ID or password. Please check your credentials and try again."},
            401,
        )
    if user["role"] in ("admin", "staff"):
        if token and token not in ("PENDING", "INACTIVE"):
            db.logout_token(token)
        return _json_response(
            {
                "error": "This account belongs to Library Staff or Administration.",
                "code": "ADMIN_ACCOUNT",
            },
            403,
        )
    if token == "EMAIL_OTP_PENDING":
        return _json_response(
            {
                "error": "Your email is not verified yet. Please complete your 6-digit email verification code.",
                "code": "EMAIL_OTP_PENDING",
                "verificationStatus": "Pending Verification",
                "email": user["email"],
                "studentId": user.get("studentId"),
            },
            403,
        )
    if token in ("PENDING", "PENDING_ADMIN_VERIFICATION"):
        return _json_response(
            {
                "error": (
                    f"Your KIU Smart Library registration ({user.get('studentId') or user.get('email')}) is currently Pending Verification "
                    "by KIU Library Administration. Full Student Portal access will be assigned once verified."
                ),
                "code": "PENDING_ADMIN_VERIFICATION",
                "verificationStatus": "Pending Verification",
                "studentId": user.get("studentId"),
                "fullName": user.get("fullName"),
                "email": user.get("email"),
            },
            403,
        )
    if token == "VERIFICATION_REJECTED":
        reason = str(user.get("rejection_reason") or "").strip()
        return _json_response(
            {
                "error": f"Your registration ({user.get('studentId') or user.get('email')}) was Rejected by KIU Library Administration."
                + (f" Reason: {reason}" if reason else ""),
                "code": "VERIFICATION_REJECTED",
                "verificationStatus": "Rejected",
                "rejectionReason": reason,
                "studentId": user.get("studentId"),
                "fullName": user.get("fullName"),
            },
            403,
        )
    if token == "INACTIVE":
        return _json_response(
            {"error": "Your student account is currently Inactive. Please contact KIU Central Library.", "code": "INACTIVE"},
            403,
        )
    return _json_response({"token": token, "user": user})


@app.post("/api/auth/admin/signup")
def api_admin_signup() -> Response:
    body, err = _json_body()
    if err:
        return err
    try:
        user = db.register_staff(body or {})
        return _json_response(
            {
                "ok": True,
                "user": user,
                "message": "Staff account created successfully. You may now sign in.",
            },
            201,
        )
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/auth/admin/login")
def api_admin_login() -> Response:
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    identifier = str(body.get("identifier") or body.get("email") or body.get("username") or "")
    password = str(body.get("password") or "")
    remember_me = bool(body.get("rememberMe", False))
    if not identifier.strip() or not password:
        return _json_response({"error": "Username or email and password are required."}, 400)
    user, token = db.authenticate_user(identifier, password, remember_me=remember_me)
    if not user:
        return _json_response({"error": "Invalid username or password. Please try again."}, 401)
    if user["role"] not in ("admin", "staff"):
        if token and token not in ("PENDING", "INACTIVE"):
            db.logout_token(token)
        return _json_response(
            {"error": "Access denied. This portal is restricted to authorized KIU Library personnel."},
            403,
        )
    if token == "INACTIVE":
        return _json_response(
            {"error": "This staff account is currently Inactive. Contact Library Administration."},
            403,
        )
    return _json_response({"token": token, "user": user})


@app.post("/api/auth/reset-password")
def api_reset_password() -> Response:
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    identifier = str(body.get("identifier") or body.get("email") or "")
    new_password = str(body.get("newPassword") or body.get("password") or "")
    portal = str(body.get("portal") or "")
    try:
        user = db.reset_user_password(identifier, new_password, portal=portal)
        return _json_response(
            {"ok": True, "user": user, "message": "Password reset successfully. You can now sign in."}
        )
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/auth/login")
def api_legacy_login() -> Response:
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    identifier = str(body.get("identifier") or body.get("email") or body.get("username") or "")
    password = str(body.get("password") or "")
    portal = str(body.get("portal") or "")
    remember_me = bool(body.get("rememberMe", False))
    if not identifier or not password:
        return _json_response({"error": "Email/username and password are required"}, 400)
    user, token = db.authenticate_user(identifier, password, remember_me=remember_me)
    if not user:
        return _json_response(
            {"error": "Invalid credentials. Please check your email/username and password."},
            401,
        )
    if token in ("INACTIVE", "PENDING"):
        return _json_response(
            {"error": f"Your account status is {token}. Please complete verification or contact KIU Central Library."},
            403,
        )
    if portal == "admin" and user["role"] not in ("admin", "staff"):
        db.logout_token(token or "")
        return _json_response(
            {"error": "This portal is restricted to Admin and Library Staff accounts."},
            403,
        )
    return _json_response({"token": token, "user": user})


@app.post("/api/auth/signup")
def api_legacy_signup() -> Response:
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    role = str(body.get("role") or "student")
    if role not in ("student", "admin", "staff"):
        return _json_response({"error": "Invalid role"}, 400)
    try:
        user = db.create_user(body)
        _, token = db.authenticate_user(user["email"], str(body.get("password", "")))
        return _json_response({"token": token, "user": user}, 201)
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/auth/logout")
def api_logout() -> Response:
    db.logout_token(_bearer_token())
    return _json_response({"ok": True})


@app.post("/api/contact")
def api_contact() -> Response:
    body, err = _json_body()
    if err:
        return err
    try:
        created = db.create_contact_inquiry(body or {})
        return _json_response({"inquiry": created}, 201)
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


# --- Catalog Books & Digital Downloads ---


@app.get("/api/books")
def api_list_books() -> Response:
    q = (request.args.get("q") or "").strip() or None
    category = (request.args.get("category") or "").strip() or None
    resource_type = (request.args.get("type") or "").strip() or None
    status = (request.args.get("status") or "").strip() or None
    sort = (request.args.get("sort") or "").strip() or None
    limit_raw = (request.args.get("limit") or "").strip()
    page_raw = (request.args.get("page") or "").strip()
    limit = int(limit_raw) if limit_raw.isdigit() else None
    if page_raw.isdigit():
        page = max(1, int(page_raw))
        per_page = limit if limit and limit > 0 else 24
        total = db.count_books(q, category, resource_type, status)
        total_pages = max(1, (total + per_page - 1) // per_page)
        page = min(page, total_pages)
        offset = (page - 1) * per_page
        books = db.list_books(q, category, resource_type, status, sort, per_page, offset)
        return _json_response(
            {
                "books": books,
                "total": total,
                "page": page,
                "limit": per_page,
                "totalPages": total_pages,
            }
        )
    return _json_response({"books": db.list_books(q, category, resource_type, status, sort, limit)})


@app.get("/api/books/<book_id>")
def api_get_book(book_id: str) -> Response:
    book = db.get_book(book_id)
    if not book:
        return _json_response({"error": "Book not found"}, 404)
    return _json_response({"book": book})


@app.post("/api/books")
@app.post("/api/admin/books")
def api_create_book() -> Response:
    staff_user, auth_err = _require_duty("Technical & Cataloging")
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        created = db.create_book(body or {}, actor_user=staff_user)
        fulfilled_req = created.pop("fulfilledRequest", None)
        resp_payload: dict[str, Any] = {"book": created}
        if fulfilled_req:
            resp_payload["fulfilledRequest"] = fulfilled_req
        return _json_response(resp_payload, 201)
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.put("/api/books/<book_id>")
@app.put("/api/admin/books/<book_id>")
def api_update_book(book_id: str) -> Response:
    _, auth_err = _require_duty("Technical & Cataloging")
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        book = db.update_book(book_id, body or {})
        if not book:
            return _json_response({"error": "Book not found"}, 404)
        return _json_response({"book": book})
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.delete("/api/books/<book_id>")
@app.delete("/api/admin/books/<book_id>")
def api_delete_book(book_id: str) -> Response:
    _, auth_err = _require_duty("Technical & Cataloging")
    if auth_err:
        return auth_err
    try:
        ok = db.delete_book(book_id)
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)
    if not ok:
        return _json_response({"error": "Record not found"}, 404)
    return _json_response({"ok": True})


@app.get("/api/resources/<book_id>/download")
def api_download_resource(book_id: str) -> Response:
    book = db.get_book(book_id)
    if not book:
        return _json_response({"error": "Resource not found"}, 404)
    r_type = str(book.get("resourceType") or "Book").strip()
    if r_type.lower() == "book":
        return _json_response({"error": "Physical library books cannot be downloaded."}, 400)

    if r_type.lower() == "e-book":
        data = _build_sample_pdf_bytes()
        content_type = "application/pdf"
        ext = "pdf"
    else:
        data = _build_sample_docx_bytes()
        content_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        ext = "docx"

    slug = re.sub(r"[^A-Za-z0-9]+", "-", str(book.get("title") or book["id"])).strip("-")[:48] or book["id"]
    download_name = f"KIU-{slug}.{ext}"
    resp = send_file(
        io.BytesIO(data),
        mimetype=content_type,
        as_attachment=True,
        download_name=download_name,
    )
    resp.headers["Cache-Control"] = "no-store"
    return resp


# --- Notifications / Announcements ---


@app.get("/api/notifications")
def api_list_notifications() -> Response:
    limit_raw = (request.args.get("limit") or "").strip()
    limit = int(limit_raw) if limit_raw.isdigit() else None
    return _json_response({"notifications": db.list_notifications(limit)})


@app.post("/api/notifications")
@app.post("/api/admin/notifications")
def api_create_notification() -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        return _json_response({"notification": db.create_notification(body or {})}, 201)
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.put("/api/notifications/<notif_id>")
@app.put("/api/admin/notifications/<notif_id>")
def api_update_notification(notif_id: str) -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        notif = db.update_notification(notif_id, body or {})
        if not notif:
            return _json_response({"error": "Notification not found"}, 404)
        return _json_response({"notification": notif})
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.delete("/api/notifications/<notif_id>")
@app.delete("/api/admin/notifications/<notif_id>")
def api_delete_notification(notif_id: str) -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    if not db.delete_notification(notif_id):
        return _json_response({"error": "Record not found"}, 404)
    return _json_response({"ok": True})


# --- Student Bookmarks, Profile & Book Requests ---


@app.get("/api/bookmarks")
def api_get_bookmarks() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"bookIds": []})
    return _json_response({"bookIds": db.list_user_bookmark_ids(user["id"])})


@app.post("/api/bookmarks")
def api_toggle_bookmark() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    body, err = _json_body()
    if err:
        return err
    book_id = str((body or {}).get("bookId", "")).strip()
    if not book_id:
        return _json_response({"error": "bookId is required"}, 400)
    try:
        return _json_response(db.toggle_bookmark(user["id"], book_id))
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 404)


@app.delete("/api/bookmarks/<book_id>")
def api_remove_bookmark(book_id: str) -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    return _json_response(db.remove_bookmark(user["id"], book_id))


@app.get("/api/student/profile")
def api_get_student_profile() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    profile = db.get_student_profile_data(user["id"])
    if not profile:
        return _json_response({"error": "Profile not found"}, 404)
    return _json_response(profile)


@app.put("/api/student/profile")
def api_update_student_profile() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    body, err = _json_body()
    if err:
        return err
    try:
        updated = db.update_student_profile(user["id"], body or {})
        if not updated:
            return _json_response({"error": "User not found"}, 404)
        return _json_response({"user": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/book-requests")
def api_create_book_request() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    body, err = _json_body()
    if err:
        return err
    try:
        return _json_response({"request": db.create_book_request(user, body or {})}, 201)
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/book-requests/my")
def api_my_book_requests() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    return _json_response({"requests": db.list_user_book_requests(user["id"])})


@app.get("/api/admin/book-requests")
def api_admin_book_requests() -> Response:
    _, auth_err = _require_duty("Technical & Cataloging")
    if auth_err:
        return auth_err
    status = request.args.get("status")
    q = request.args.get("q")
    return _json_response({"requests": db.list_all_book_requests_admin(status, q)})


@app.post("/api/book-requests/<req_id>/status")
@app.post("/api/admin/book-requests/<req_id>/status")
def api_update_book_request_status(req_id: str) -> Response:
    staff_user, auth_err = _require_duty("Technical & Cataloging")
    if auth_err:
        return auth_err
    assert staff_user is not None
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    try:
        updated = db.update_book_request_status(
            req_id,
            str(body.get("status") or ""),
            staff_user,
            str(body.get("note") or ""),
        )
        if not updated:
            return _json_response({"error": "Book request not found"}, 404)
        return _json_response({"request": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


# --- Users & Admin Student Directory ---


@app.get("/api/users")
def api_list_users() -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    return _json_response(
        {
            "users": db.list_users(
                request.args.get("role"),
                request.args.get("q"),
                request.args.get("status"),
            )
        }
    )


@app.post("/api/users")
def api_create_user() -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        return _json_response({"user": db.create_user(body or {})}, 201)
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/users/<user_id>")
def api_get_user(user_id: str) -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    if user["role"] != "admin" and user["id"] != user_id:
        return _json_response({"error": "Forbidden"}, 403)
    found = db.get_user(user_id)
    if not found:
        return _json_response({"error": "User not found"}, 404)
    return _json_response({"user": found})


@app.put("/api/users/<user_id>")
def api_update_user(user_id: str) -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        updated = db.update_user(user_id, body or {})
        if not updated:
            return _json_response({"error": "User not found"}, 404)
        return _json_response({"user": updated})
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.delete("/api/users/<user_id>")
def api_delete_user(user_id: str) -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    target = db.get_user(user_id)
    if target and target.get("role") == "student":
        return _json_response({"error": "Student records cannot be deleted; use Deactivate or Suspend Portal instead."}, 403)
    if not db.delete_user(user_id):
        return _json_response({"error": "Record not found"}, 404)
    return _json_response({"ok": True})


@app.get("/api/admin/students")
def api_admin_list_students() -> Response:
    _, auth_err = _require_staff()
    if auth_err:
        return auth_err
    page_raw = request.args.get("page") or "1"
    limit_raw = request.args.get("limit") or "10"
    page = int(page_raw) if page_raw.isdigit() else 1
    limit = int(limit_raw) if limit_raw.isdigit() else 10
    return _json_response(
        db.list_students_admin(
            request.args.get("q"),
            request.args.get("department"),
            request.args.get("program"),
            request.args.get("semester"),
            request.args.get("status"),
            page,
            limit,
        )
    )


@app.post("/api/admin/students")
def api_admin_create_student() -> Response:
    _, auth_err = _require_duty("Reference & Student Support")
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        return _json_response({"student": db.create_student_admin(body or {})}, 201)
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/admin/students/<student_id>")
def api_admin_student_detail(student_id: str) -> Response:
    _, auth_err = _require_duty("Reference & Student Support", "Circulation Desk")
    if auth_err:
        return auth_err
    detail = db.get_student_profile_data(student_id)
    if not detail:
        return _json_response({"error": "Student not found"}, 404)
    return _json_response(detail)


# --- Management Analytics & Reports ---


@app.get("/api/management/analytics")
def api_management_analytics() -> Response:
    _, auth_err = _require_staff()
    if auth_err:
        return auth_err
    return _json_response(db.get_management_analytics())


@app.get("/api/admin/summary-counts")
def api_admin_summary_counts() -> Response:
    _, auth_err = _require_staff()
    if auth_err:
        return auth_err
    return _json_response(db.get_admin_summary_counts())


@app.get("/api/admin/reports/export")
def api_admin_reports_export() -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    report_type = (request.args.get("type") or "inventory").strip()
    try:
        filename, csv_content = db.export_report_csv(report_type)
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)
    data = csv_content.encode("utf-8-sig")
    resp = send_file(
        io.BytesIO(data),
        mimetype="text/csv; charset=utf-8",
        as_attachment=True,
        download_name=filename,
    )
    resp.headers["Cache-Control"] = "no-store"
    return resp


# --- Borrowings & Online Booking Workflow ---


@app.get("/api/admin/borrowings")
def api_admin_borrowings() -> Response:
    _, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    page_raw = request.args.get("page") or "1"
    limit_raw = request.args.get("limit") or "10"
    page = int(page_raw) if page_raw.isdigit() else 1
    limit = int(limit_raw) if limit_raw.isdigit() else 10
    return _json_response(
        db.list_borrowings_admin(
            request.args.get("tab") or "current",
            request.args.get("q"),
            request.args.get("status"),
            request.args.get("date"),
            request.args.get("studentId"),
            request.args.get("bookId"),
            page,
            limit,
        )
    )


@app.get("/api/borrowings/my-pending-books")
def api_my_pending_borrow_books() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"bookIds": []})
    return _json_response({"bookIds": db.list_pending_borrow_book_ids(user)})


@app.get("/api/borrowings")
def api_list_borrowings() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    status = request.args.get("status")
    if user["role"] in ("admin", "staff"):
        return _json_response({"borrowings": db.list_borrowings(request.args.get("studentId"), status)})
    return _json_response({"borrowings": db.list_borrowings(user.get("studentId"), status)})


@app.post("/api/borrowings")
def api_create_borrowing() -> Response:
    _, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        return _json_response({"borrowing": db.create_borrowing(body or {})}, 201)
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.put("/api/borrowings/<borrowing_id>")
def api_update_borrowing(borrowing_id: str) -> Response:
    _, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        borrowing = db.update_borrowing(borrowing_id, body or {})
        if not borrowing:
            return _json_response({"error": "Borrowing not found"}, 404)
        return _json_response({"borrowing": borrowing})
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.delete("/api/borrowings/<borrowing_id>")
def api_delete_borrowing(borrowing_id: str) -> Response:
    _, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    if not db.delete_borrowing(borrowing_id):
        return _json_response({"error": "Record not found"}, 404)
    return _json_response({"ok": True})


@app.post("/api/borrowings/request")
def api_request_online_borrowing() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    body, err = _json_body()
    if err:
        return err
    try:
        return _json_response({"borrowing": db.request_online_borrowing(user, body or {})}, 201)
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/borrowings/issue")
def api_issue_borrowing() -> Response:
    _, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        return _json_response({"borrowing": db.issue_borrowing(body or {})}, 201)
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/borrowings/return")
@app.post("/api/admin/borrowings/return")
def api_return_borrowing() -> Response:
    _, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    borrowing_id = str(body.get("borrowingId") or body.get("id") or "").strip()
    try:
        updated = db.return_borrowing(borrowing_id)
        if not updated:
            return _json_response({"error": "Borrowing record not found"}, 404)
        return _json_response({"borrowing": updated})
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/admin/borrowings/<borrowing_id>/return")
def api_return_borrowing_by_id(borrowing_id: str) -> Response:
    _, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    try:
        updated = db.return_borrowing(borrowing_id)
        if not updated:
            return _json_response({"error": "Borrowing record not found"}, 404)
        return _json_response({"borrowing": updated})
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/student/borrowings/<borrowing_id>/renew")
def api_student_renew_borrowing(borrowing_id: str) -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    if user.get("role") != "student":
        return _json_response({"error": "Student account required"}, 403)
    try:
        updated = db.renew_student_borrowing(borrowing_id, user)
        if not updated:
            return _json_response({"error": "Borrowing record not found"}, 404)
        return _json_response({"borrowing": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/student/borrowings/<borrowing_id>/return")
def api_student_return_borrowing(borrowing_id: str) -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    if user.get("role") != "student":
        return _json_response({"error": "Student account required"}, 403)
    try:
        updated = db.return_student_borrowing(borrowing_id, user)
        if not updated:
            return _json_response({"error": "Borrowing record not found"}, 404)
        return _json_response({"borrowing": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/borrowings/<borrowing_id>/approve")
@app.post("/api/admin/borrowings/<borrowing_id>/approve")
def api_approve_borrowing(borrowing_id: str) -> Response:
    staff_user, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    assert staff_user is not None
    try:
        updated = db.approve_borrowing_request(borrowing_id, staff_user)
        if not updated:
            return _json_response({"error": "Borrowing record not found"}, 404)
        return _json_response({"borrowing": updated})
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/borrowings/<borrowing_id>/reject")
@app.post("/api/borrowings/<borrowing_id>/decline")
@app.post("/api/admin/borrowings/<borrowing_id>/reject")
@app.post("/api/admin/borrowings/<borrowing_id>/decline")
def api_reject_borrowing(borrowing_id: str) -> Response:
    staff_user, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    assert staff_user is not None
    body, err = _json_body()
    if err:
        return err
    try:
        updated = db.reject_borrowing_request(borrowing_id, staff_user, str((body or {}).get("reason") or ""))
        if not updated:
            return _json_response({"error": "Borrowing record not found"}, 404)
        return _json_response({"borrowing": updated})
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/borrowings/<borrowing_id>/extend")
def api_extend_borrowing(borrowing_id: str) -> Response:
    _, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    try:
        updated = db.extend_borrowing_due_date(
            borrowing_id,
            days=int(body.get("days") or 7),
            new_due_date=body.get("dueDate"),
        )
        if not updated:
            return _json_response({"error": "Borrowing record not found"}, 404)
        return _json_response({"borrowing": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/borrowings/<borrowing_id>/remind")
def api_remind_borrowing(borrowing_id: str) -> Response:
    staff_user, auth_err = _require_duty("Circulation Desk")
    if auth_err:
        return auth_err
    assert staff_user is not None
    body, err = _json_body()
    if err:
        return err
    assert body is not None
    try:
        notif = db.send_overdue_reminder(
            borrowing_id,
            admin_user=staff_user,
            fine_amount=body.get("fineAmount"),
            custom_body=body.get("body"),
            category=body.get("category"),
        )
        if not notif:
            return _json_response({"error": "Borrowing record not found"}, 404)
        return _json_response({"notification": notif}, 201)
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/messages/send")
@app.post("/api/admin/messages")
def api_send_message() -> Response:
    staff_user, auth_err = _require_duty("Circulation Desk", "Reference & Student Support")
    if auth_err:
        return auth_err
    assert staff_user is not None
    body, err = _json_body()
    if err:
        return err
    try:
        return _json_response({"message": db.send_student_message(staff_user, body or {})}, 201)
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/messages/sent")
def api_sent_messages() -> Response:
    _, auth_err = _require_duty("Circulation Desk", "Reference & Student Support")
    if auth_err:
        return auth_err
    limit_raw = request.args.get("limit") or "60"
    limit = int(limit_raw) if limit_raw.isdigit() else 60
    return _json_response({"messages": db.list_sent_messages_admin(limit)})


@app.get("/api/messages/my")
def api_my_messages() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    return _json_response(db.list_student_messages(user["id"]))


@app.post("/api/messages/<msg_id>/read")
def api_mark_message_read(msg_id: str) -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    updated = db.mark_message_read(user["id"], msg_id)
    if not updated:
        return _json_response({"error": "Message not found"}, 404)
    return _json_response(updated)


# --- Student Verification Queue, Reference Inquiries & Staff Duty Management ---


@app.get("/api/admin/verifications")
def api_list_verifications() -> Response:
    _, auth_err = _require_duty("Reference & Student Support")
    if auth_err:
        return auth_err
    status = request.args.get("status")
    q = request.args.get("q")
    return _json_response(db.list_student_verifications(status, q))


@app.post("/api/admin/verifications/<user_id>/approve")
def api_approve_verification(user_id: str) -> Response:
    staff_user, auth_err = _require_duty("Reference & Student Support")
    if auth_err:
        return auth_err
    try:
        result = db.approve_student_verification(user_id, staff_user)
        if not result:
            return _json_response({"error": "Student registration not found"}, 404)
        return _json_response(result)
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/admin/verifications/<user_id>/reject")
def api_reject_verification(user_id: str) -> Response:
    staff_user, auth_err = _require_duty("Reference & Student Support")
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    reason = str((body or {}).get("reason") or (body or {}).get("note") or "")
    try:
        updated = db.reject_student_verification(user_id, staff_user, reason=reason)
        if not updated:
            return _json_response({"error": "Student registration not found"}, 404)
        return _json_response({"user": updated})
    except (ValueError, sqlite3.IntegrityError, *db.DbIntegrityError) as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/admin/inquiries")
def api_list_inquiries() -> Response:
    _, auth_err = _require_duty("Reference & Student Support")
    if auth_err:
        return auth_err
    status = request.args.get("status")
    q = request.args.get("q")
    return _json_response({"inquiries": db.list_contact_inquiries(status, q)})


@app.post("/api/admin/inquiries/<inq_id>/status")
def api_update_inquiry_status(inq_id: str) -> Response:
    staff_user, auth_err = _require_duty("Reference & Student Support")
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        updated = db.update_contact_inquiry_status(
            inq_id,
            str((body or {}).get("status") or ""),
            staff_user,
            str((body or {}).get("note") or ""),
        )
        if not updated:
            return _json_response({"error": "Inquiry not found"}, 404)
        return _json_response({"inquiry": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/admin/staff")
def api_list_staff_accounts() -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    return _json_response({"staff": db.list_staff_accounts()})


@app.put("/api/admin/staff/<user_id>/duty")
def api_update_staff_duty(user_id: str) -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    body, err = _json_body()
    if err:
        return err
    try:
        updated = db.update_staff_duty(
            user_id,
            str((body or {}).get("staffDuty") or (body or {}).get("staff_duty") or ""),
            (body or {}).get("status"),
        )
        if not updated:
            return _json_response({"error": "Staff account not found"}, 404)
        return _json_response({"user": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/student/suspension")
def api_get_student_suspension() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    if user.get("role") != "student":
        return _json_response({"error": "Student account required"}, 403)
    ctx = db.get_student_suspension_context(user["id"])
    if not ctx:
        return _json_response({"error": "Student not found"}, 404)
    return _json_response(ctx)


@app.get("/api/student/suspension/receipt.pdf")
def api_download_student_overdue_receipt() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    if user.get("role") != "student":
        return _json_response({"error": "Student account required"}, 403)
    ctx = db.get_student_suspension_context(user["id"])
    if not ctx:
        return _json_response({"error": "Student not found"}, 404)
    pdf_bytes = _build_overdue_receipt_pdf_bytes(ctx)
    stu_id = re.sub(r"[^A-Za-z0-9_-]", "", str((ctx.get("user") or {}).get("studentId") or "student"))
    resp = Response(pdf_bytes, status=200, mimetype="application/pdf")
    resp.headers["Content-Disposition"] = f'attachment; filename="KIU-Overdue-Receipt-{stu_id}.pdf"'
    resp.headers["Cache-Control"] = "no-store"
    return resp


@app.post("/api/student/suspension/appeal")
def api_submit_student_appeal() -> Response:
    user = _current_user()
    if not user:
        return _json_response({"error": "Authentication required"}, 401)
    if user.get("role") != "student":
        return _json_response({"error": "Student account required"}, 403)
    body, err = _json_body()
    if err:
        return err
    try:
        appeal = db.submit_student_appeal(user, body or {})
        return _json_response({"appeal": appeal}, 201)
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/staff/violation-reports")
def api_list_staff_violation_reports() -> Response:
    _, auth_err = _require_staff()
    if auth_err:
        return auth_err
    return _json_response({"reports": db.list_violation_reports_admin(request.args.get("status"))})


@app.post("/api/staff/violation-reports")
def api_create_violation_report() -> Response:
    staff_user, auth_err = _require_staff()
    if auth_err:
        return auth_err
    assert staff_user is not None
    body, err = _json_body()
    if err:
        return err
    try:
        cat_or_reason = str((body or {}).get("category") or (body or {}).get("reason") or "").strip()
        extra_reason = str((body or {}).get("reason") or "").strip()
        if (body or {}).get("category") and extra_reason and extra_reason != cat_or_reason:
            cat_or_reason = f"{cat_or_reason} — {extra_reason}"
        report = db.create_violation_report(
            staff_user,
            str((body or {}).get("studentId") or (body or {}).get("student_id") or (body or {}).get("userId") or ""),
            cat_or_reason,
            str((body or {}).get("details") or ""),
        )
        return _json_response({"report": report}, 201)
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/staff/overdue-clearances")
def api_list_staff_overdue_clearances() -> Response:
    _, auth_err = _require_staff()
    if auth_err:
        return auth_err
    return _json_response({"appeals": db.list_appeals_for_staff()})


@app.post("/api/staff/overdue-clearances/<appeal_id>/confirm")
def api_confirm_staff_overdue_clearance(appeal_id: str) -> Response:
    staff_user, auth_err = _require_staff()
    if auth_err:
        return auth_err
    assert staff_user is not None
    try:
        updated = db.staff_confirm_overdue_clearance(appeal_id, staff_user)
        if not updated:
            return _json_response({"error": "Clearance appeal not found"}, 404)
        return _json_response({"appeal": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/admin/violation-reports")
def api_list_violation_reports_admin() -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    return _json_response({"reports": db.list_violation_reports_admin(request.args.get("status"))})


@app.post("/api/admin/violation-reports/<report_id>/dismiss")
def api_dismiss_violation_report(report_id: str) -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    updated = db.dismiss_violation_report(report_id)
    if not updated:
        return _json_response({"error": "Violation report not found"}, 404)
    return _json_response({"report": updated})


@app.post("/api/admin/students/<student_id>/suspend")
def api_suspend_student_portal(student_id: str) -> Response:
    admin_user, auth_err = _require_admin()
    if auth_err:
        return auth_err
    assert admin_user is not None
    body, err = _json_body()
    if err:
        return err
    try:
        updated = db.suspend_student_portal(
            student_id,
            str((body or {}).get("suspensionType") or (body or {}).get("suspension_type") or "violation"),
            str((body or {}).get("reason") or ""),
            admin_user,
            report_id=(body or {}).get("reportId"),
            overdue_fine=int((body or {}).get("overdueFine") or (body or {}).get("overdue_fine") or 0),
            extra_fee=int((body or {}).get("extraFee") or (body or {}).get("extra_fee") or 0),
        )
        if not updated:
            return _json_response({"error": "Student not found"}, 404)
        return _json_response({"user": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.post("/api/admin/students/<student_id>/reactivate")
def api_reactivate_student_portal(student_id: str) -> Response:
    admin_user, auth_err = _require_admin()
    if auth_err:
        return auth_err
    assert admin_user is not None
    body, err = _json_body()
    if err:
        return err
    try:
        updated = db.admin_reactivate_student_direct(
            student_id,
            admin_user,
            str((body or {}).get("note") or ""),
        )
        if not updated:
            return _json_response({"error": "Student not found"}, 404)
        return _json_response({"user": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.get("/api/admin/appeals")
def api_list_appeals_admin() -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    return _json_response({"appeals": db.list_appeals_admin()})


@app.get("/api/admin/appeals/<appeal_id>/file")
def api_download_appeal_file(appeal_id: str) -> Response:
    _, auth_err = _require_admin()
    if auth_err:
        return auth_err
    info = db.get_appeal_file_admin(appeal_id)
    if not info:
        return _json_response({"error": "Apology file not found"}, 404)
    safe_name = re.sub(r'[^A-Za-z0-9._-]+', "_", str(info["file_name"] or "apology-file"))
    return Response(
        info["file_bytes"],
        status=200,
        headers={
            "Content-Type": info["file_mime"] or "application/octet-stream",
            "Content-Disposition": f'attachment; filename="{safe_name}"',
            "Cache-Control": "no-store",
        },
    )


@app.post("/api/admin/appeals/<appeal_id>/resolve")
def api_resolve_appeal_admin(appeal_id: str) -> Response:
    admin_user, auth_err = _require_admin()
    if auth_err:
        return auth_err
    assert admin_user is not None
    body, err = _json_body()
    if err:
        return err
    try:
        updated = db.admin_resolve_appeal(
            appeal_id,
            str((body or {}).get("decision") or ""),
            admin_user,
            str((body or {}).get("note") or (body or {}).get("adminNote") or ""),
        )
        if not updated:
            return _json_response({"error": "Appeal not found"}, 404)
        return _json_response({"appeal": updated})
    except ValueError as exc:
        return _json_response({"error": str(exc)}, 400)


@app.route("/api/<path:_unknown>", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
def api_not_found(_unknown: str) -> Response:
    return _json_response({"error": "Endpoint not found"}, 404)


@app.errorhandler(Exception)
def handle_api_exception(exc: Exception) -> Any:
    if request.path.startswith("/api/"):
        app.logger.exception("API error on %s %s: %s", request.method, request.path, exc)
        return _json_response({"error": str(exc) or "Server error while processing request"}, 500)
    raise exc


# --- Explicit HTML Page Routes, Static Files & SPA Catch-All ---


@app.get("/")
@app.get("/books")
@app.get("/login")
@app.get("/signup")
@app.get("/admin-login")
@app.get("/admin-signup")
@app.get("/student-profile")
@app.get("/staff-portal")
@app.get("/students")
@app.get("/borrowing")
@app.get("/management")
@app.get("/about")
def serve_html_page() -> Response:
    return send_file(PUBLIC_DIR / "index.html", mimetype="text/html")


@app.get("/<path:subpath>")
def serve_static_or_spa(subpath: str = "") -> Response:
    rel = subpath.lstrip("/")
    public_root = PUBLIC_DIR.resolve()
    candidate = (public_root / rel).resolve() if rel else (public_root / "index.html")

    if public_root not in candidate.parents and candidate != public_root:
        return make_response("Forbidden", 403)

    if candidate.is_file():
        target = candidate
    elif "." in Path(rel).name:
        return make_response("Not Found", 404)
    else:
        target = public_root / "index.html"

    mime_type, _ = mimetypes.guess_type(str(target))
    return send_file(target, mimetype=mime_type or "application/octet-stream")


if __name__ == "__main__":
    db.ensure_db_ready()
    db.seed_expanded_catalog_if_needed()
    host = os.environ.get("KIU_HOST", "0.0.0.0")
    port = int(os.environ.get("KIU_PORT", "5000"))
    app.run(host=host, port=port, threaded=True, use_reloader=False)
