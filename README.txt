================================================================================
KIU SMART LIBRARY MANAGEMENT SYSTEM
Karakoram International University - University Semester Project
================================================================================

1. OVERVIEW
-----------
KIU Smart Library Management System is a full-stack academic library web
application built with Python (Flask), local SQLite (kiu_library.db), and plain
HTML/CSS/JavaScript. Everything runs 100% locally and offline from this folder
with zero internet or cloud database requirements.

IMPORTANT: Always launch the application using start_library.bat (or
"python server.py") instead of double-clicking public/index.html directly,
because the Python Flask server provides the REST API, SQLite persistence,
authentication, and local PDF/DOCX resource downloads.


2. TWO-STEP LOCAL SETUP & RUN
-----------------------------
Step 1: Ensure Python 3.10+ is installed on Windows (with "Add Python to PATH").
Step 2: Double-click start_library.bat in this folder.
        - If Flask is already installed, it launches immediately offline.
        - If Flask is missing, it installs only Flask from requirements.txt.
        - Your browser will automatically open http://127.0.0.1:5000/

Manual Alternative (Terminal / Command Prompt):
    python server.py
    Then open http://127.0.0.1:5000/ in your browser.


3. DEMO LOGIN CREDENTIALS
-------------------------
Admin Portal (/admin-login):
  - Super Admin:
      Email / Username : admin@kiu.edu.pk  (or admin.kiu)
      Password         : Admin@123

Library Staff Portals (/admin-login):
  - Circulation Desk Staff:
      Email            : circulation.staff@kiu.edu.pk
      Password         : Staff@123
  - Technical & Cataloging Staff:
      Email            : catalog.staff@kiu.edu.pk
      Password         : Staff@123
  - Reference & Student Support Staff:
      Email            : reference.staff@kiu.edu.pk
      Password         : Staff@123

Student Portal (/login):
  - Zeeshan Ali:
      Email / ID       : zeeshan.ali@kiu.edu.pk  (or 2025-KIU-BS0005)
      Password         : Student@123
  - Sakina Manzoor:
      Email / ID       : sakina.manzoor@kiu.edu.pk  (or 2025-KIU-BS0001)
      Password         : Student@123


4. FOLDER STRUCTURE
-------------------
- server.py              : Flask backend API, static server, and PDF/DOCX generator
- db.py                  : SQLite database layer, schema migrations, and seed data
- kiu_library.db         : Pre-populated local SQLite database (~2,110+ items)
- requirements.txt       : Minimal Python dependency (flask)
- start_library.bat      : One-click Windows offline launcher
- README.txt             : Setup guide and demo credentials
- public/                : Frontend SPA (index.html, css/, js/, assets/, images/)
    - assets/resources/  : Local topic cover images
    - images/library/    : KIU Library campus & hero photographs
================================================================================
