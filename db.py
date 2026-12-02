"""SQLite database layer and CRUD operations for KIU Smart Library Management System."""

from __future__ import annotations

import base64
import csv
import hashlib
import hmac
import io
import json
import os
import re
import secrets
import sqlite3
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent
IS_VERCEL = bool(os.environ.get("VERCEL"))
DATABASE_URL = (os.environ.get("DATABASE_URL") or os.environ.get("POSTGRES_URL") or "").strip()
DB_PATH = (
    Path("/tmp/library.db")
    if IS_VERCEL
    else (BASE_DIR / "kiu_library.db" if (BASE_DIR / "kiu_library.db").exists() else BASE_DIR / "library.db")
)
SESSION_SECRET = os.environ.get("KIU_SESSION_SECRET", "kiu-smart-library-stateless-token-secret-2026").encode("utf-8")
STAFF_AUTH_CODE = "KIU-STAFF-2026"
STUDENT_ID_RE = re.compile(r"^\d{4}-KIU-[A-Z]{2}\d{4}$")
VALID_STAFF_DUTIES = (
    "Circulation Desk",
    "Technical & Cataloging",
    "Reference & Student Support",
)
STAFF_SEED_DEFS = [
    (
        "USR-2001",
        "Nadia Karim",
        "circulation.staff@kiu.edu.pk",
        "circulation.staff",
        "Circulation Desk",
        "Circulation Desk Section",
        "2026-08-20",
    ),
    (
        "USR-2002",
        "Kamran Hussain",
        "catalog.staff@kiu.edu.pk",
        "catalog.staff",
        "Technical & Cataloging",
        "Technical & Cataloging Section",
        "2026-08-22",
    ),
    (
        "USR-2003",
        "Sanaullah Baig",
        "reference.staff@kiu.edu.pk",
        "reference.staff",
        "Reference & Student Support",
        "Reference & Student Support Section",
        "2026-08-24",
    ),
]
_DB_INIT_LOCK = threading.Lock()
_DB_INITIALIZED = False

try:
    import psycopg2  # type: ignore[import-not-found]
    import psycopg2.extras  # type: ignore[import-not-found]

    DbIntegrityError: tuple[type[BaseException], ...] = (sqlite3.IntegrityError, psycopg2.IntegrityError)
except ImportError:
    psycopg2 = None  # type: ignore[assignment]
    DbIntegrityError = (sqlite3.IntegrityError,)


def normalize_student_id(raw: Any) -> str:
    sid = str(raw or "").strip().upper()
    if not STUDENT_ID_RE.match(sid):
        raise ValueError("Student ID must follow YYYY-KIU-XX0000 (e.g., 2025-KIU-BS0042).")
    return sid

CATEGORIES = (
    "Computer Science",
    "Engineering",
    "Science",
    "Literature",
    "Mathematics",
    "Social Sciences",
)

RESOURCE_TYPES = (
    "Book",
    "Notes",
    "Papers",
    "Research",
    "E-Book",
)

SEED_BOOKS = [
    # Computer Science (5)
    ("BK-1001", "Introduction to Algorithms", "Thomas H. Cormen, Charles E. Leiserson", "978-0262046305", "Computer Science", "Book", "Borrowed", "2026-10-12"),
    ("BK-1002", "Database Management Systems", "Raghu Ramakrishnan, Johannes Gehrke", "978-0072465631", "Computer Science", "Book", "Borrowed", "2026-10-18"),
    ("BK-1003", "Computer Networks", "Andrew S. Tanenbaum, David J. Wetherall", "978-0132126953", "Computer Science", "Book", "Available", "2026-11-24"),
    ("BK-1013", "Operating System Concepts — Lecture Notes", "Dr. Salman Qureshi (KIU CS Dept.)", "978-1119800361", "Computer Science", "Notes", "Available", "2026-11-28"),
    ("BK-1014", "Deep Learning for Mountain Weather Forecasting", "KIU AI Research Lab", "978-0262035613", "Computer Science", "Research", "Available", "2026-11-21"),

    # Engineering (5)
    ("BK-1006", "Fundamentals of Electric Circuits", "Charles K. Alexander, Matthew N. O. Sadiku", "978-1260226409", "Engineering", "Book", "Borrowed", "2026-11-25"),
    ("BK-1007", "Engineering Mechanics: Statics", "R. C. Hibbeler", "978-0133918922", "Engineering", "Book", "Available", "2026-11-08"),
    ("BK-1015", "Power Systems Analysis — Past Exam Archive", "KIU Electrical Engineering Faculty", "978-0073529578", "Engineering", "Papers", "Available", "2026-11-23"),
    ("BK-1016", "Structural Analysis & Seismic Design Guide", "Aslam Kassimali", "978-1337630931", "Engineering", "E-Book", "Available", "2026-11-19"),
    ("BK-1017", "Hydro-Electric Turbine Design for Northern Pakistan", "Engr. Kamranullah Baig", "978-0128148761", "Engineering", "Research", "Available", "2026-11-15"),

    # Science (5)
    ("BK-1008", "University Physics with Modern Physics", "Hugh D. Young, Roger A. Freedman", "978-0135159552", "Science", "Book", "Available", "2026-11-10"),
    ("BK-1009", "Organic Chemistry", "Paula Yurkanis Bruice", "978-0134042282", "Science", "Book", "Available", "2026-11-26"),
    ("BK-1018", "Glacier Hydrology & Climate Trends in Karakoram", "Dr. Nighat Yasmin", "978-0444639844", "Science", "Research", "Available", "2026-11-22"),
    ("BK-1019", "Molecular Cell Biology — Lab Manual & Notes", "Harvey Lodish, Arnold Berk", "978-1319208523", "Science", "Notes", "Available", "2026-11-17"),
    ("BK-1020", "Environmental Chemistry Digital Compendium", "Stanley E. Manahan", "978-1498776936", "Science", "E-Book", "Available", "2026-11-13"),

    # Mathematics (4)
    ("BK-1004", "Calculus and Analytical Geometry", "George B. Thomas, Ross L. Finney", "978-0201531749", "Mathematics", "Book", "Borrowed", "2026-10-25"),
    ("BK-1005", "Linear Algebra and Its Applications", "Gilbert Strang", "978-0030105678", "Mathematics", "Book", "Available", "2026-11-02"),
    ("BK-1021", "Differential Equations — Solved Course Notes", "Dr. Tariq Aziz (KIU Math Dept.)", "978-1285740621", "Mathematics", "Notes", "Available", "2026-11-20"),
    ("BK-1022", "Discrete Mathematics & Combinatorics Papers", "Kenneth H. Rosen", "978-1259676512", "Mathematics", "Papers", "Available", "2026-11-16"),

    # Literature (4)
    ("BK-1010", "A History of Urdu Literature", "Muhammad Sadiq", "978-0195772937", "Literature", "Book", "Available", "2026-11-14"),
    ("BK-1023", "The Norton Anthology of English Literature", "Stephen Greenblatt", "978-0393603132", "Literature", "Book", "Available", "2026-11-24"),
    ("BK-1024", "Folklore & Oral Poetry of Gilgit-Baltistan", "Prof. Javed Hussain", "978-0199401284", "Literature", "Research", "Available", "2026-11-19"),
    ("BK-1025", "Academic Writing & Literary Criticism Guide", "Wayne C. Booth, Gregory G. Colomb", "978-0226239736", "Literature", "E-Book", "Available", "2026-11-12"),

    # Social Sciences (5)
    ("BK-1011", "Research Methodology: Methods and Techniques", "C. R. Kothari", "978-8122436235", "Social Sciences", "Book", "Available", "2026-11-18"),
    ("BK-1012", "Introduction to Sociology", "Anthony Giddens, Mitchell Duneier", "978-0393639452", "Social Sciences", "Book", "Available", "2026-11-27"),
    ("BK-1026", "Pakistan Economy & CPEC Regional Impact Papers", "Dr. Farah Deeba", "978-0199409822", "Social Sciences", "Papers", "Available", "2026-11-25"),
    ("BK-1027", "International Relations Theory — Lecture Notes", "John Baylis, Steve Smith", "978-0198825548", "Social Sciences", "Notes", "Available", "2026-11-21"),
    ("BK-1028", "Principles of Macroeconomics (Digital Edition)", "N. Gregory Mankiw", "978-0357133491", "Social Sciences", "E-Book", "Available", "2026-11-11"),
]

_AZ_TOPICS: dict[str, dict[str, str]] = {
    "Computer Science": {
        "A": "Algorithms & Automata Theory",
        "B": "Blockchain & Distributed Ledgers",
        "C": "Compiler Construction & Parsing",
        "D": "Database Systems & Query Optimization",
        "E": "Embedded Systems & Microcontrollers",
        "F": "Formal Verification & Logic Design",
        "G": "Graph Algorithms & Network Flows",
        "H": "Human-Computer Interaction & UX",
        "I": "Information Retrieval & Search Engines",
        "J": "Java Enterprise & Concurrent Systems",
        "K": "Kernel Architecture & Systems Programming",
        "L": "Linux Administration & Shell Scripting",
        "M": "Machine Learning & Pattern Recognition",
        "N": "Natural Language Processing & Transformers",
        "O": "Operating Systems & Memory Management",
        "P": "Parallel Computing & GPU Architectures",
        "Q": "Quantum Computing & Information Theory",
        "R": "Reinforcement Learning & Robotics",
        "S": "Software Engineering & Design Patterns",
        "T": "Theory of Computation & Complexity",
        "U": "Ubiquitous Computing & IoT Protocols",
        "V": "Virtualization & Cloud Infrastructure",
        "W": "Web Security & Cryptographic Protocols",
        "X": "XML, JSON & Data Interchange Standards",
        "Y": "YAML Automation & DevOps Pipelines",
        "Z": "Zero-Knowledge Proofs & Privacy Systems",
    },
    "Engineering": {
        "A": "Applied Thermodynamics & Heat Transfer",
        "B": "Bridge Engineering & Steel Structures",
        "C": "Control Systems & Feedback Loops",
        "D": "Digital Signal Processing & Filtering",
        "E": "Electromagnetic Fields & Wave Propagation",
        "F": "Fluid Mechanics & Open-Channel Hydraulics",
        "G": "Geotechnical Foundation Engineering",
        "H": "High-Voltage Power Transmission",
        "I": "Industrial Automation & PLC Design",
        "J": "Jet Propulsion & Aerodynamic Systems",
        "K": "Kinematics & Dynamics of Machinery",
        "L": "Linear Circuit Analysis & Synthesis",
        "M": "Materials Science & Metallurgy",
        "N": "Numerical Methods for Engineers",
        "O": "Optical Fiber Communication Systems",
        "P": "Power Electronics & Motor Drives",
        "Q": "Quality Assurance & Reliability Engineering",
        "R": "Renewable Hydro & Solar Microgrids",
        "S": "Structural Mechanics & Seismic Design",
        "T": "Transportation & Highway Geometric Design",
        "U": "Urban Water Supply & Wastewater Systems",
        "V": "VLSI Circuit Layout & CMOS Design",
        "W": "Wireless RF & Antenna Engineering",
        "X": "X-Ray Non-Destructive Material Testing",
        "Y": "Yield Optimization in Manufacturing",
        "Z": "Zero-Energy Sustainable Building Design",
    },
    "Science": {
        "A": "Analytical Spectroscopy & Chromatography",
        "B": "Biochemistry & Metabolic Pathways",
        "C": "Condensed Matter & Solid-State Physics",
        "D": "Developmental Biology & Morphogenesis",
        "E": "Environmental Toxicology & Ecology",
        "F": "Field Geology of the Karakoram Range",
        "G": "Genetics & Molecular Inheritance",
        "H": "Hydrology & Alpine Glacier Dynamics",
        "I": "Inorganic Coordination Chemistry",
        "J": "Jurassic Stratigraphy & Paleobiology",
        "K": "Kinetics & Chemical Reaction Dynamics",
        "L": "Laser Physics & Photonics",
        "M": "Microbiology & Microbial Ecology",
        "N": "Nuclear & Particle Physics",
        "O": "Organic Synthesis & Stereochemistry",
        "P": "Plant Physiology & Mountain Botany",
        "Q": "Quantum Mechanics & Wave Functions",
        "R": "Radiation Biology & Medical Physics",
        "S": "Statistical Thermodynamics",
        "T": "Theoretical Astrophysics & Cosmology",
        "U": "Ultrasonic Acoustics & Biophysics",
        "V": "Virology & Immunological Defense",
        "W": "Wildlife Conservation in Northern Areas",
        "X": "X-Ray Crystallography & Molecular Structure",
        "Y": "Yeast Genetics & Fermentation Science",
        "Z": "Zoology & Himalayan Biodiversity",
    },
    "Literature": {
        "A": "Academic Prose & Literary Rhetoric",
        "B": "British Romantic Poetry & Criticism",
        "C": "Classical Persian & Urdu Ghazal",
        "D": "Drama, Tragedy & Stagecraft",
        "E": "Eighteenth-Century Satire & Essays",
        "F": "Folklore & Oral Epics of Gilgit",
        "G": "Gothic Fiction & Narrative Theory",
        "H": "Historical Linguistics & Philology",
        "I": "Iqbal Studies & Philosophical Verse",
        "J": "Journalistic Writing & Editorial Craft",
        "K": "Karakoram Cultural Narratives",
        "L": "Literary Modernism & Stream of Consciousness",
        "M": "Medieval Epics & Comparative Poetics",
        "N": "Nineteenth-Century Realist Novels",
        "O": "Oral Traditions of Central Asia",
        "P": "Postcolonial Literature & Identity",
        "Q": "Qasida, Marsiya & Classical Prosody",
        "R": "Renaissance Humanism & Sonnets",
        "S": "South Asian English Fiction",
        "T": "Translation Studies & Semiotics",
        "U": "Urdu Progressive Writers Movement",
        "V": "Victorian Poetry & Social Realism",
        "W": "World Mythology & Archetypal Criticism",
        "X": "Xenophon to Modern Classical Prose",
        "Y": "Young Adult & Contemporary Short Fiction",
        "Z": "Zafar Ali Khan & Early Urdu Journalism",
    },
    "Mathematics": {
        "A": "Abstract Algebra & Group Theory",
        "B": "Bayesian Inference & Decision Theory",
        "C": "Complex Analysis & Conformal Mapping",
        "D": "Differential Geometry & Manifolds",
        "E": "Elliptic Curves & Number Theory",
        "F": "Functional Analysis & Hilbert Spaces",
        "G": "Graph Theory & Combinatorial Design",
        "H": "Harmonic Analysis & Fourier Transforms",
        "I": "Integral Equations & Variational Calculus",
        "J": "Jacobian Matrices & Multivariable Calculus",
        "K": "Knot Theory & Algebraic Topology",
        "L": "Linear Programming & Convex Optimization",
        "M": "Measure Theory & Lebesgue Integration",
        "N": "Numerical Linear Algebra",
        "O": "Ordinary & Partial Differential Equations",
        "P": "Probability Theory & Stochastic Processes",
        "Q": "Quadratic Forms & Diophantine Equations",
        "R": "Real Analysis & Metric Spaces",
        "S": "Statistical Modeling & Time Series",
        "T": "Topology & Homotopy Foundations",
        "U": "Uniform Convergence & Infinite Series",
        "V": "Vector Calculus & Tensor Analysis",
        "W": "Wavelet Transforms & Signal Mathematics",
        "X": "X-Bar Control Charts & Applied Statistics",
        "Y": "Young Tableaux & Representation Theory",
        "Z": "Zeta Functions & Analytic Number Theory",
    },
    "Social Sciences": {
        "A": "Anthropology of Mountain Communities",
        "B": "Behavioral Economics & Public Choice",
        "C": "Comparative Politics & Governance",
        "D": "Development Economics & Rural Policy",
        "E": "Environmental Sociology & Climate Justice",
        "F": "Foreign Policy of South Asia",
        "G": "Globalization & Regional Trade Corridors",
        "H": "Human Rights & Constitutional Law",
        "I": "International Political Economy",
        "J": "Judicial Institutions & Civic Reform",
        "K": "Kinship, Heritage & Social Organization",
        "L": "Labor Economics & Demographic Trends",
        "M": "Macroeconomic Policy & Monetary Systems",
        "N": "Negotiation, Diplomacy & Peace Studies",
        "O": "Organizational Behavior & Public Admin",
        "P": "Pakistan Constitutional & Economic History",
        "Q": "Qualitative Fieldwork & Ethnography",
        "R": "Regional Integration & CPEC Studies",
        "S": "Social Stratification & Urban Sociology",
        "T": "Tourism Economics in Gilgit-Baltistan",
        "U": "Urbanization & Sustainable Communities",
        "V": "Voting Systems & Electoral Behavior",
        "W": "Welfare Economics & Poverty Alleviation",
        "X": "Xenophobia, Migration & Identity Studies",
        "Y": "Youth Civic Engagement & Education Policy",
        "Z": "Zakat, Islamic Finance & Social Safety Nets",
    },
}

_CATEGORY_AUTHORS: dict[str, list[str]] = {
    "Computer Science": [
        "Dr. Salman Qureshi", "Prof. Tariq Javed", "Dr. Ayesha Siddiqui", "Prof. Robert Sedgewick",
        "Dr. Nadia Karim", "Stuart Russell, Peter Norvig", "Dr. Kamran Haider", "Martin Kleppmann",
        "Dr. Farhan Ali", "Ian Goodfellow, Yoshua Bengio", "Dr. Hina Bashir", "Abraham Silberschatz",
        "Dr. Zubair Ahmed",
    ],
    "Engineering": [
        "Engr. Kamranullah Baig", "Dr. Waqar Ahmed", "R. C. Hibbeler", "Dr. Saima Nawaz",
        "Alan V. Oppenheim", "Engr. Shahzad Alam", "Charles K. Alexander", "Dr. Rashid Mehmood",
        "Aslam Kassimali", "Engr. Imranullah Khan", "Yunus A. Cengel", "Dr. Faisal Hayat",
        "Matthew N. O. Sadiku",
    ],
    "Science": [
        "Dr. Nighat Yasmin", "Hugh D. Young", "Dr. Azhar Hussain", "Paula Yurkanis Bruice",
        "Dr. Lubna Batool", "David J. Griffiths", "Dr. Shaukat Ali", "Harvey Lodish",
        "Dr. Rubina Kausar", "Stanley E. Manahan", "Dr. Sohail Akhtar", "Neil A. Campbell",
        "Dr. Samina Gul",
    ],
    "Literature": [
        "Prof. Javed Hussain", "Dr. Muhammad Sadiq", "Dr. Ghazala Rahman", "Stephen Greenblatt",
        "Prof. Shamsur Rahman Faruqi", "Dr. Humaira Ashfaq", "Terry Eagleton", "Prof. Nasir Abbas",
        "Wayne C. Booth", "Dr. Tahira Kazmi", "M. H. Abrams", "Prof. Asadullah Khan",
        "Dr. Sadia Zafar",
    ],
    "Mathematics": [
        "Dr. Tariq Aziz", "Gilbert Strang", "Dr. Munir Ahmed", "Walter Rudin",
        "Dr. Shumaila Jabeen", "Kenneth H. Rosen", "Dr. Nadeem Iqbal", "Sheldon Axler",
        "Dr. Khalid Mahmood", "George B. Thomas", "Dr. Amna Bibi", "Erwin Kreyszig",
        "Dr. Zeeshan Haider",
    ],
    "Social Sciences": [
        "Dr. Farah Deeba", "Anthony Giddens", "Dr. Manzoor Ali", "C. R. Kothari",
        "Dr. Riffat Sultana", "N. Gregory Mankiw", "Dr. Ejaz Hussain", "John Baylis, Steve Smith",
        "Dr. Shabnam Gul", "Amartya Sen", "Dr. Arshad Mehmood", "Robert O. Keohane",
        "Dr. Yasmin Khan",
    ],
}

_RESOURCE_PATTERNS: dict[str, str] = {
    "Book": "{topic} — Textbook & Reference",
    "Notes": "{topic} — KIU Lecture Notes",
    "Papers": "{topic} — Past Exam Papers",
    "Research": "{topic} — Research Monograph",
    "E-Book": "{topic} (Digital E-Book)",
}


def _build_full_catalog_780() -> list[tuple[str, str, str, str, str, str, str, str]]:
    """Build 780 A-Z catalog rows (26 letters x 5 resource types x 6 categories), preserving SEED_BOOKS."""
    occupied: dict[tuple[str, str, str], tuple[str, str, str, str, str, str, str, str]] = {}
    for row in SEED_BOOKS:
        _, title, _, _, category, rtype, _, _ = row
        letter = title.strip()[0].upper()
        occupied[(category, rtype, letter)] = row

    rows: list[tuple[str, str, str, str, str, str, str, str]] = list(SEED_BOOKS)
    used_isbns = {r[3] for r in SEED_BOOKS}
    next_num = 1029
    seq_idx = 0

    for cat_idx, category in enumerate(CATEGORIES):
        topics = _AZ_TOPICS[category]
        authors = _CATEGORY_AUTHORS[category]
        for type_idx, rtype in enumerate(RESOURCE_TYPES):
            pattern = _RESOURCE_PATTERNS[rtype]
            for letter_idx in range(26):
                letter = chr(ord("A") + letter_idx)
                if (category, rtype, letter) in occupied:
                    continue
                topic = topics[letter]
                title = pattern.format(topic=topic)
                author = authors[(letter_idx + type_idx * 3) % len(authors)]
                book_id = f"BK-{next_num}"
                next_num += 1

                isbn = f"978-969-{cat_idx + 1}{type_idx + 1}-{1000 + seq_idx:04d}-{(cat_idx + type_idx + letter_idx) % 10}"
                while isbn in used_isbns:
                    seq_idx += 1
                    isbn = f"978-969-{cat_idx + 1}{type_idx + 1}-{1000 + seq_idx:04d}-{(seq_idx) % 10}"
                used_isbns.add(isbn)

                status = "Borrowed" if (seq_idx % 4 == 3) else "Available"
                # Keep generated dates in Aug-Oct 2026 so featured Nov 2026 SEED_BOOKS remain top Latest Resources
                day_offset = seq_idx % 60
                month = 8 + (day_offset // 30)
                day = 1 + (day_offset % 28)
                added_at = f"2026-{month:02d}-{day:02d}"
                seq_idx += 1

                rows.append((book_id, title, author, isbn, category, rtype, status, added_at))

    return rows


_EXTRA_BOOKS_BY_CATEGORY: dict[str, list[tuple[str, str]]] = {
    "Computer Science": [
        ("Clean Code: A Handbook of Agile Software Craftsmanship", "Robert C. Martin"),
        ("Design Patterns: Elements of Reusable Object-Oriented Software", "Erich Gamma, Richard Helm, Ralph Johnson"),
        ("Artificial Intelligence: A Modern Approach", "Stuart Russell, Peter Norvig"),
        ("Designing Data-Intensive Applications", "Martin Kleppmann"),
        ("Structure and Interpretation of Computer Programs", "Harold Abelson, Gerald Jay Sussman"),
        ("Compilers: Principles, Techniques, and Tools", "Alfred V. Aho, Monica S. Lam, Ravi Sethi"),
        ("Computer Organization and Design", "David A. Patterson, John L. Hennessy"),
        ("Computer Architecture: A Quantitative Approach", "John L. Hennessy, David A. Patterson"),
        ("Pattern Recognition and Machine Learning", "Christopher M. Bishop"),
        ("Deep Learning", "Ian Goodfellow, Yoshua Bengio, Aaron Courville"),
        ("Operating System Concepts", "Abraham Silberschatz, Peter B. Galvin, Greg Gagne"),
        ("Modern Operating Systems", "Andrew S. Tanenbaum, Herbert Bos"),
        ("The Pragmatic Programmer", "David Thomas, Andrew Hunt"),
        ("Refactoring: Improving the Design of Existing Code", "Martin Fowler"),
        ("Introduction to the Theory of Computation", "Michael Sipser"),
        ("Algorithm Design", "Jon Kleinberg, Eva Tardos"),
        ("The Art of Computer Programming, Vol. 1: Fundamental Algorithms", "Donald E. Knuth"),
        ("Code Complete: A Practical Handbook of Software Construction", "Steve McConnell"),
        ("Domain-Driven Design: Tackling Complexity in Software", "Eric Evans"),
        ("Clean Architecture: A Craftsman's Guide to Software Structure", "Robert C. Martin"),
        ("Site Reliability Engineering", "Betsy Beyer, Chris Jones, Jennifer Petoff"),
        ("Building Microservices", "Sam Newman"),
        ("Computer Networking: A Top-Down Approach", "James F. Kurose, Keith W. Ross"),
        ("TCP/IP Illustrated, Vol. 1: The Protocols", "Kevin R. Fall, W. Richard Stevens"),
        ("Cryptography and Network Security", "William Stallings"),
        ("Applied Cryptography", "Bruce Schneier"),
        ("Speech and Language Processing", "Daniel Jurafsky, James H. Martin"),
        ("Reinforcement Learning: An Introduction", "Richard S. Sutton, Andrew G. Barto"),
        ("Probabilistic Graphical Models", "Daphne Koller, Nir Friedman"),
        ("Mining of Massive Datasets", "Jure Leskovec, Anand Rajaraman, Jeffrey D. Ullman"),
        ("Information Retrieval: Implementing and Evaluating Search Engines", "Stefan Buttcher, Charles L. A. Clarke"),
        ("Hands-On Machine Learning with Scikit-Learn and PyTorch", "Aurelien Geron"),
        ("Distributed Systems: Principles and Paradigms", "Maarten van Steen, Andrew S. Tanenbaum"),
        ("Database Internals: Deep Dive into Distributed Storage", "Alex Petrov"),
        ("The Art of Multiprocessor Programming", "Maurice Herlihy, Nir Shavit"),
        ("Types and Programming Languages", "Benjamin C. Pierce"),
        ("Concepts of Programming Languages", "Robert W. Sebesta"),
        ("Software Engineering: A Practitioner's Approach", "Roger S. Pressman, Bruce R. Maxim"),
        ("Computer Graphics: Principles and Practice", "John F. Hughes, Andries van Dam"),
        ("Digital Image Processing", "Rafael C. Gonzalez, Richard E. Woods"),
        ("Multiple View Geometry in Computer Vision", "Richard Hartley, Andrew Zisserman"),
        ("Fundamentals of Database Systems", "Ramez Elmasri, Shamkant B. Navathe"),
        ("High Performance Browser Networking", "Ilya Grigorik"),
        ("Kubernetes Up & Running", "Brendan Burns, Joe Beda, Kelsey Hightower"),
        ("Cloud Native DevOps with Kubernetes", "John Arundel, Justin Domingus"),
        ("Effective C++: Specific Ways to Improve Your Programs", "Scott Meyers"),
        ("Programming Rust: Fast, Safe Systems Development", "Jim Blandy, Jason Orendorff"),
        ("Fluent Python: Clear, Concise, and Effective Programming", "Luciano Ramalho"),
        ("Data Science from Scratch: First Principles with Python", "Joel Grus"),
        ("Quantum Computation and Quantum Information", "Michael A. Nielsen, Isaac L. Chuang"),
    ],
    "Engineering": [
        ("Thermodynamics: An Engineering Approach", "Yunus A. Cengel, Michael A. Boles"),
        ("Heat and Mass Transfer: Fundamentals and Applications", "Yunus A. Cengel, Afshin J. Ghajar"),
        ("Fluid Mechanics", "Frank M. White"),
        ("Engineering Mechanics: Dynamics", "R. C. Hibbeler"),
        ("Mechanics of Materials", "Ferdinand P. Beer, E. Russell Johnston"),
        ("Shigley's Mechanical Engineering Design", "Richard G. Budynas, J. Keith Nisbett"),
        ("Materials Science and Engineering: An Introduction", "William D. Callister, David G. Rethwisch"),
        ("Signals and Systems", "Alan V. Oppenheim, Alan S. Willsky"),
        ("Discrete-Time Signal Processing", "Alan V. Oppenheim, Ronald W. Schafer"),
        ("Microelectronic Circuits", "Adel S. Sedra, Kenneth C. Smith"),
        ("Digital Design: With an Introduction to Verilog HDL", "M. Morris Mano, Michael D. Ciletti"),
        ("Control Systems Engineering", "Norman S. Nise"),
        ("Modern Control Engineering", "Katsuhiko Ogata"),
        ("Power System Analysis and Design", "J. Duncan Glover, Thomas J. Overbye"),
        ("Power System Analysis", "Hadi Saadat"),
        ("Electric Machinery Fundamentals", "Stephen J. Chapman"),
        ("Principles of Power Electronics", "John G. Kassakian, Martin F. Schlecht"),
        ("Communication Systems", "Simon Haykin, Michael Moher"),
        ("Digital Communications", "John G. Proakis, Masoud Salehi"),
        ("Antenna Theory: Analysis and Design", "Constantine A. Balanis"),
        ("Microwave Engineering", "David M. Pozar"),
        ("Field and Wave Electromagnetics", "David K. Cheng"),
        ("CMOS VLSI Design: A Circuits and Systems Perspective", "Neil H. E. Weste, David Money Harris"),
        ("Design of Analog CMOS Integrated Circuits", "Behzad Razavi"),
        ("Reinforced Concrete Design", "Chu-Kia Wang, Charles G. Salmon"),
        ("Design of Reinforced Concrete", "Jack C. McCormac, Russell H. Brown"),
        ("Steel Design", "William T. Segui"),
        ("Principles of Geotechnical Engineering", "Braja M. Das, Khaled Sobhan"),
        ("Principles of Foundation Engineering", "Braja M. Das"),
        ("Water Resources Engineering", "Larry W. Mays"),
        ("Open-Channel Hydraulics", "Ven Te Chow"),
        ("Highway Engineering", "Paul H. Wright, Karen K. Dixon"),
        ("Traffic and Highway Engineering", "Nicholas J. Garber, Lester A. Hoel"),
        ("Surveying: Principles and Applications", "Barry F. Kavanagh, Tom Mastin"),
        ("Environmental Engineering", "Howard S. Peavy, Donald R. Rowe"),
        ("Introduction to Chemical Engineering Thermodynamics", "J. M. Smith, H. C. Van Ness"),
        ("Transport Phenomena", "R. Byron Bird, Warren E. Stewart"),
        ("Unit Operations of Chemical Engineering", "Warren L. McCabe, Julian C. Smith"),
        ("Elements of Chemical Reaction Engineering", "H. Scott Fogler"),
        ("Process Dynamics and Control", "Dale E. Seborg, Thomas F. Edgar"),
        ("Manufacturing Engineering and Technology", "Serope Kalpakjian, Steven R. Schmid"),
        ("Robotics: Modelling, Planning and Control", "Bruno Siciliano, Lorenzo Sciavicco"),
        ("Introduction to Flight", "John D. Anderson"),
        ("Fundamentals of Aerodynamics", "John D. Anderson"),
        ("Mechanics of Aircraft Structures", "C. T. Sun"),
        ("Finite Element Procedures", "Klaus-Jurgen Bathe"),
        ("Engineering Vibration", "Daniel J. Inman"),
        ("Hydropower Engineering Handbook", "John S. Gulliver, Roger E. A. Arndt"),
        ("Solar Engineering of Thermal Processes", "John A. Duffie, William A. Beckman"),
        ("Engineering Economy", "William G. Sullivan, Elin M. Wicks"),
    ],
    "Science": [
        ("Campbell Biology", "Lisa A. Urry, Michael L. Cain, Steven A. Wasserman"),
        ("Introduction to Electrodynamics", "David J. Griffiths"),
        ("Introduction to Quantum Mechanics", "David J. Griffiths, Darrell F. Schroeter"),
        ("Classical Mechanics", "Herbert Goldstein, Charles P. Poole, John L. Safko"),
        ("Classical Electrodynamics", "John David Jackson"),
        ("Thermal Physics", "Charles Kittel, Herbert Kroemer"),
        ("Introduction to Solid State Physics", "Charles Kittel"),
        ("Principles of Quantum Mechanics", "R. Shankar"),
        ("Optics", "Eugene Hecht"),
        ("Modern Physics", "Kenneth S. Krane"),
        ("An Introduction to Thermal Physics", "Daniel V. Schroeder"),
        ("Astrophysics for Physicists", "Arnab Rai Choudhuri"),
        ("An Introduction to Modern Astrophysics", "Bradley W. Carroll, Dale A. Ostlie"),
        ("Physical Chemistry", "Peter Atkins, Julio de Paula"),
        ("Inorganic Chemistry", "Gary L. Miessler, Paul J. Fischer, Donald A. Tarr"),
        ("Analytical Chemistry", "Gary D. Christian, Purnendu K. Dasgupta"),
        ("Principles of Instrumental Analysis", "Douglas A. Skoog, F. James Holler"),
        ("March's Advanced Organic Chemistry", "Michael B. Smith"),
        ("Spectrometric Identification of Organic Compounds", "Robert M. Silverstein, Francis X. Webster"),
        ("Lehninger Principles of Biochemistry", "David L. Nelson, Michael M. Cox"),
        ("Biochemistry", "Jeremy M. Berg, John L. Tymoczko, Lubert Stryer"),
        ("Molecular Biology of the Cell", "Bruce Alberts, Rebecca Heald"),
        ("Brock Biology of Microorganisms", "Michael T. Madigan, Kelly S. Bender"),
        ("Genetics: A Conceptual Approach", "Benjamin A. Pierce"),
        ("Principles of Genetics", "D. Peter Snustad, Michael J. Simmons"),
        ("Janeway's Immunobiology", "Kenneth Murphy, Casey Weaver"),
        ("Plant Physiology and Development", "Lincoln Taiz, Eduardo Zeiger"),
        ("Ecology: Concepts and Applications", "Manuel C. Molles, Anna A. Sher"),
        ("Conservation Biology for All", "Navjot S. Sodhi, Paul R. Ehrlich"),
        ("Evolution", "Douglas J. Futuyma, Mark Kirkpatrick"),
        ("Essentials of Geology", "Stephen Marshak"),
        ("Structural Geology", "Haakon Fossen"),
        ("Sedimentology and Stratigraphy", "Gary Nichols"),
        ("Manual of Mineral Science", "Cornelis Klein, Barbara Dutrow"),
        ("Principles of Igneous and Metamorphic Petrology", "Anthony R. Philpotts, Jay J. Ague"),
        ("Glaciers and Glaciation", "Douglas I. Benn, David J. A. Evans"),
        ("Mountain Meteorology: Fundamentals and Applications", "C. David Whiteman"),
        ("Atmospheric Science: An Introductory Survey", "John M. Wallace, Peter V. Hobbs"),
        ("Hydrology: An Introduction", "Wilfried Brutsaert"),
        ("Groundwater Hydrology", "David Keith Todd, Larry W. Mays"),
        ("Environmental Science: Earth as a Living Planet", "Daniel B. Botkin, Edward A. Keller"),
        ("Principles of Environmental Chemistry", "James E. Girard"),
        ("Soil Science and Management", "Edward J. Plaster"),
        ("Fundamentals of Neuroscience", "Larry Squire, Darwin Berg"),
        ("Human Physiology: An Integrated Approach", "Dee Unglaub Silverthorn"),
        ("Vertebrate Life", "F. Harvey Pough, Christine M. Janis"),
        ("Analytical Mechanics", "Grant R. Fowles, George L. Cassiday"),
        ("Laser Fundamentals", "William T. Silfvast"),
        ("Introduction to Nuclear and Particle Physics", "Ashok Das, Thomas Ferbel"),
        ("Biostatistics: A Foundation for Analysis in the Health Sciences", "Wayne W. Daniel, Chad L. Cross"),
    ],
    "Literature": [
        ("Literary Theory: An Introduction", "Terry Eagleton"),
        ("A Glossary of Literary Terms", "M. H. Abrams, Geoffrey Galt Harpham"),
        ("The Mirror and the Lamp: Romantic Theory and Critical Tradition", "M. H. Abrams"),
        ("Orientalism", "Edward W. Said"),
        ("Culture and Imperialism", "Edward W. Said"),
        ("Aspects of the Novel", "E. M. Forster"),
        ("Anatomy of Criticism: Four Essays", "Northrop Frye"),
        ("Poetics", "Aristotle (trans. Malcolm Heath)"),
        ("The Well Wrought Urn: Studies in the Structure of Poetry", "Cleanth Brooks"),
        ("Seven Types of Ambiguity", "William Empson"),
        ("A Room of One's Own", "Virginia Woolf"),
        ("The Anxiety of Influence: A Theory of Poetry", "Harold Bloom"),
        ("The Western Canon: The Books and School of the Ages", "Harold Bloom"),
        ("How to Read Literature Like a Professor", "Thomas C. Foster"),
        ("Mimesis: The Representation of Reality in Western Literature", "Erich Auerbach"),
        ("The Dialogic Imagination: Four Essays", "Mikhail Bakhtin"),
        ("Mythologies", "Roland Barthes"),
        ("Beginning Theory: An Introduction to Literary and Cultural Theory", "Peter Barry"),
        ("Critical Theory Today: A User-Friendly Guide", "Lois Tyson"),
        ("The Norton Anthology of Theory and Criticism", "Vincent B. Leitch"),
        ("A History of English Literature", "Edward Albert"),
        ("The Oxford History of English Literature", "Andrew Sanders"),
        ("Shakespeare: The Invention of the Human", "Harold Bloom"),
        ("Paradise Lost: Authoritative Text and Criticism", "John Milton (ed. Gordon Teskey)"),
        ("Lyrical Ballads: Critical Edition", "William Wordsworth, Samuel Taylor Coleridge"),
        ("Keats's Odes: A Lover's Discourse", "Anahid Nersessian"),
        ("A Portrait of the Artist as a Young Man", "James Joyce"),
        ("Mrs. Dalloway", "Virginia Woolf"),
        ("Heart of Darkness: Norton Critical Edition", "Joseph Conrad"),
        ("Things Fall Apart", "Chinua Achebe"),
        ("Midnight's Children", "Salman Rushdie"),
        ("Twilight in Delhi", "Ahmed Ali"),
        ("Ice-Candy-Man", "Bapsi Sidhwa"),
        ("The Shadow Lines", "Amitav Ghosh"),
        ("Ab-e-Hayat: Shaping the Canon of Urdu Poetry", "Muhammad Husain Azad"),
        ("Kulliyat-e-Iqbal: Annotated Critical Edition", "Allama Muhammad Iqbal"),
        ("The Reconstruction of Religious Thought in Islam", "Allama Muhammad Iqbal"),
        ("Diwan-e-Ghalib: Text, Translation and Commentary", "Mirza Asadullah Khan Ghalib"),
        ("Poems by Faiz", "Faiz Ahmed Faiz (trans. V. G. Kiernan)"),
        ("Aag Ka Darya (River of Fire)", "Qurratulain Hyder"),
        ("Basti: A Novel of Memory and Displacement", "Intizar Husain"),
        ("Angaaray: Early Urdu Progressive Stories", "Sajjad Zaheer, Rashid Jahan"),
        ("Classical Persian Poetry", "A. J. Arberry"),
        ("The Conference of the Birds", "Farid ud-Din Attar"),
        ("Masnavi of Rumi: Book One", "Jalal al-Din Rumi (trans. Jawid Mojaddedi)"),
        ("Introducing Translation Studies: Theories and Applications", "Jeremy Munday"),
        ("The Craft of Research", "Wayne C. Booth, Gregory G. Colomb"),
        ("Style: Lessons in Clarity and Grace", "Joseph M. Williams, Joseph Bizup"),
        ("On Writing Well: Classic Guide to Writing Nonfiction", "William Zinsser"),
        ("The Rhetoric of Fiction", "Wayne C. Booth"),
    ],
    "Mathematics": [
        ("Principles of Mathematical Analysis", "Walter Rudin"),
        ("Real and Complex Analysis", "Walter Rudin"),
        ("Functional Analysis", "Walter Rudin"),
        ("Linear Algebra Done Right", "Sheldon Axler"),
        ("Abstract Algebra", "David S. Dummit, Richard M. Foote"),
        ("Algebra", "Michael Artin"),
        ("Contemporary Abstract Algebra", "Joseph A. Gallian"),
        ("Topology", "James R. Munkres"),
        ("Algebraic Topology", "Allen Hatcher"),
        ("Advanced Engineering Mathematics", "Erwin Kreyszig"),
        ("Complex Variables and Applications", "James Ward Brown, Ruel V. Churchill"),
        ("Complex Analysis", "Elias M. Stein, Rami Shakarchi"),
        ("Fourier Analysis: An Introduction", "Elias M. Stein, Rami Shakarchi"),
        ("Real Analysis: Measure Theory, Integration, and Hilbert Spaces", "Elias M. Stein, Rami Shakarchi"),
        ("Partial Differential Equations", "Lawrence C. Evans"),
        ("Ordinary Differential Equations", "Morris Tenenbaum, Harry Pollard"),
        ("Differential Equations and Dynamical Systems", "Lawrence Perko"),
        ("Nonlinear Dynamics and Chaos", "Steven H. Strogatz"),
        ("Numerical Analysis", "Richard L. Burden, J. Douglas Faires"),
        ("Numerical Linear Algebra", "Lloyd N. Trefethen, David Bau III"),
        ("Matrix Computations", "Gene H. Golub, Charles F. Van Loan"),
        ("Convex Optimization", "Stephen Boyd, Lieven Vandenberghe"),
        ("Introduction to Linear Optimization", "Dimitris Bertsimas, John N. Tsitsiklis"),
        ("Introduction to Probability", "Joseph K. Blitzstein, Jessica Hwang"),
        ("A First Course in Probability", "Sheldon Ross"),
        ("Probability and Measure", "Patrick Billingsley"),
        ("Statistical Inference", "George Casella, Roger L. Berger"),
        ("Mathematical Statistics with Applications", "Dennis D. Wackerly, William Mendenhall"),
        ("All of Statistics: A Concise Course in Statistical Inference", "Larry Wasserman"),
        ("Introductory Functional Analysis with Applications", "Erwin Kreyszig"),
        ("Introduction to Graph Theory", "Douglas B. West"),
        ("Graph Theory", "Reinhard Diestel"),
        ("Concrete Mathematics: A Foundation for Computer Science", "Ronald L. Graham, Donald E. Knuth"),
        ("A Walk Through Combinatorics", "Miklos Bona"),
        ("Elementary Number Theory", "David M. Burton"),
        ("An Introduction to the Theory of Numbers", "Ivan Niven, Herbert S. Zuckerman"),
        ("Differential Geometry of Curves and Surfaces", "Manfredo P. do Carmo"),
        ("Riemannian Geometry", "Manfredo P. do Carmo"),
        ("Introduction to Smooth Manifolds", "John M. Lee"),
        ("Vector Calculus", "Jerrold E. Marsden, Anthony Tromba"),
        ("Calculus on Manifolds", "Michael Spivak"),
        ("Calculus, Vol. 1: One-Variable Calculus", "Tom M. Apostol"),
        ("Mathematical Analysis", "Tom M. Apostol"),
        ("Understanding Analysis", "Stephen Abbott"),
        ("Naive Set Theory", "Paul R. Halmos"),
        ("Finite-Dimensional Vector Spaces", "Paul R. Halmos"),
        ("Book of Proof", "Richard Hammack"),
        ("How to Prove It: A Structured Approach", "Daniel J. Velleman"),
        ("A Mathematical Introduction to Logic", "Herbert B. Enderton"),
        ("Stochastic Differential Equations: An Introduction", "Bernt Oksendal"),
    ],
    "Social Sciences": [
        ("Economics", "Paul A. Samuelson, William D. Nordhaus"),
        ("Principles of Microeconomics", "N. Gregory Mankiw"),
        ("Macroeconomics", "Olivier Blanchard"),
        ("Development as Freedom", "Amartya Sen"),
        ("Why Nations Fail: Origins of Power, Prosperity, and Poverty", "Daron Acemoglu, James A. Robinson"),
        ("The Wealth of Nations", "Adam Smith"),
        ("Capital in the Twenty-First Century", "Thomas Piketty"),
        ("Poor Economics: A Radical Rethinking of Global Poverty", "Abhijit V. Banerjee, Esther Duflo"),
        ("Thinking, Fast and Slow", "Daniel Kahneman"),
        ("Nudge: Improving Decisions About Health, Wealth, and Happiness", "Richard H. Thaler, Cass R. Sunstein"),
        ("The Sociological Imagination", "C. Wright Mills"),
        ("The Division of Labor in Society", "Emile Durkheim"),
        ("Economy and Society: An Outline of Interpretive Sociology", "Max Weber"),
        ("The Presentation of Self in Everyday Life", "Erving Goffman"),
        ("Distinction: A Social Critique of the Judgement of Taste", "Pierre Bourdieu"),
        ("Social Research Methods", "Alan Bryman"),
        ("Qualitative Inquiry and Research Design", "John W. Creswell, Cheryl N. Poth"),
        ("Designing Social Inquiry: Scientific Inference in Qualitative Research", "Gary King, Robert O. Keohane"),
        ("Politics Among Nations: The Struggle for Power and Peace", "Hans J. Morgenthau"),
        ("Theory of International Politics", "Kenneth N. Waltz"),
        ("After Hegemony: Cooperation and Discord in World Political Economy", "Robert O. Keohane"),
        ("Social Theory of International Politics", "Alexander Wendt"),
        ("The Tragedy of Great Power Politics", "John J. Mearsheimer"),
        ("Diplomacy", "Henry Kissinger"),
        ("World Order", "Henry Kissinger"),
        ("Comparative Politics Today: A World View", "G. Bingham Powell, Russell J. Dalton"),
        ("Patterns of Democracy: Government Forms and Performance", "Arend Lijphart"),
        ("Imagined Communities: Reflections on the Origin of Nationalism", "Benedict Anderson"),
        ("Bowling Alone: The Collapse and Revival of American Community", "Robert D. Putnam"),
        ("The Origins of Political Order", "Francis Fukuyama"),
        ("The Spirit of the Laws", "Montesquieu"),
        ("A Theory of Justice", "John Rawls"),
        ("On Liberty", "John Stuart Mill"),
        ("The Social Contract", "Jean-Jacques Rousseau"),
        ("Guns, Germs, and Steel: The Fates of Human Societies", "Jared Diamond"),
        ("Collapse: How Societies Choose to Fail or Succeed", "Jared Diamond"),
        ("Sapiens: A Brief History of Humankind", "Yuval Noah Harari"),
        ("The Interpretation of Cultures", "Clifford Geertz"),
        ("Debt: The First 5,000 Years", "David Graeber"),
        ("Seeing Like a State", "James C. Scott"),
        ("Pakistan: A Hard Country", "Anatol Lieven"),
        ("The Struggle for Pakistan: A Muslim Homeland and Global Politics", "Ayesha Jalal"),
        ("Issues in Pakistan's Economy", "S. Akbar Zaidi"),
        ("Foreign Policy of Pakistan: An Analysis", "Abdul Sattar"),
        ("Governance and Public Policy in South Asia", "Mushtaq Ahmad"),
        ("Introduction to Psychology", "James W. Kalat"),
        ("Social Psychology", "Elliot Aronson, Timothy D. Wilson"),
        ("Human Geography: Places and Regions in Global Context", "Paul L. Knox, Sallie A. Marston"),
        ("Urban Sociology: Cities and Urban Life", "John J. Macionis, Vincent N. Parrillo"),
        ("International Law", "Malcolm N. Shaw"),
    ],
}


def _build_extra_300_books() -> list[tuple[str, str, str, str, str, str, str, str]]:
    """Build 50 additional realistic Book records per category (300 total -> 76 Books per category)."""
    rows: list[tuple[str, str, str, str, str, str, str, str]] = []
    next_num = 1781
    seq = 0
    for cat_idx, category in enumerate(CATEGORIES):
        for idx, (title, author) in enumerate(_EXTRA_BOOKS_BY_CATEGORY[category]):
            book_id = f"BK-{next_num}"
            next_num += 1
            isbn = f"978-0-30{cat_idx + 1}-{2000 + idx:04d}-{(cat_idx + idx) % 10}"
            status = "Borrowed" if (seq % 4 == 2) else "Available"
            day_offset = seq % 56
            month = 9 if day_offset < 28 else 10
            day = 1 + (day_offset % 28)
            added_at = f"2026-{month:02d}-{day:02d}"
            seq += 1
            rows.append((book_id, title, author, isbn, category, "Book", status, added_at))
    return rows


_PROGRAMMING_CS_BOOKS: list[tuple[str, str]] = [
    # C & C++
    ("The C++ Programming Language", "Bjarne Stroustrup"),
    ("Effective Modern C++", "Scott Meyers"),
    ("The C Programming Language", "Brian W. Kernighan, Dennis M. Ritchie"),
    ("C++ Primer", "Stanley B. Lippman, Josee Lajoie, Barbara E. Moo"),
    # Python
    ("Python Crash Course", "Eric Matthes"),
    ("Automate the Boring Stuff with Python", "Al Sweigart"),
    ("Effective Python: 90 Specific Ways to Write Better Python", "Brett Slatkin"),
    ("Python for Data Analysis", "Wes McKinney"),
    # JavaScript & Web Dev
    ("Eloquent JavaScript: A Modern Introduction to Programming", "Marijn Haverbeke"),
    ("You Don't Know JS Yet: Get Started", "Kyle Simpson"),
    ("JavaScript: The Definitive Guide", "David Flanagan"),
    ("Learning React: Modern Patterns for Developing React Apps", "Alex Banks, Eve Porcello"),
    ("HTML & CSS: Design and Build Websites", "Jon Duckett"),
    ("Programming TypeScript: Making Your JavaScript Applications Scale", "Boris Cherny"),
    ("JavaScript & jQuery: Interactive Front-End Web Development", "Jon Duckett"),
    # Java, C#, Go, Rust & SQL
    ("Effective Java", "Joshua Bloch"),
    ("Head First Java", "Kathy Sierra, Bert Bates"),
    ("The Rust Programming Language", "Steve Klabnik, Carol Nichols"),
    ("The Go Programming Language", "Alan A. A. Donovan, Brian W. Kernighan"),
    ("C# 12 in a Nutshell: The Definitive Reference", "Joseph Albahari"),
    ("Learning SQL: Generate, Manipulate, and Retrieve Data", "Alan Beaulieu"),
    ("SQL Performance Explained", "Markus Winand"),
    ("Concurrency in Go: Tools and Techniques for Developers", "Katherine Cox-Buday"),
    # Core CS & AI
    ("Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow", "Aurelien Geron"),
    ("Head First Design Patterns", "Eric Freeman, Elisabeth Robson"),
    ("Grokking Algorithms: An Illustrated Guide", "Aditya Bhargava"),
    ("Programming in Scala", "Martin Odersky, Lex Spoon, Bill Venners"),
    ("Cracking the Coding Interview", "Gayle Laakmann McDowell"),
]


def _build_programming_cs_books() -> list[tuple[str, str, str, str, str, str, str, str]]:
    rows: list[tuple[str, str, str, str, str, str, str, str]] = []
    next_num = 2081
    for idx, (title, author) in enumerate(_PROGRAMMING_CS_BOOKS):
        book_id = f"BK-{next_num}"
        next_num += 1
        isbn = f"978-0-310-{4000 + idx:04d}-{(idx * 3 + 1) % 10}"
        status = "Borrowed" if (idx % 4 == 3) else "Available"
        day = 1 + (idx % 28)
        added_at = f"2026-10-{day:02d}"
        rows.append((book_id, title, author, isbn, "Computer Science", "Book", status, added_at))
    return rows


_EXPANDED_TOPICS_BY_CATEGORY: dict[str, list[str]] = {
    "Computer Science": [
        "Distributed Consensus Systems", "Compiler Design & Code Generation", "Natural Language Understanding",
        "Neural Architecture Search", "Cloud Native Container Orchestration", "Graph Algorithms & Network Flows",
        "Embedded Real-Time Kernels", "Formal Program Verification", "Applied Cryptographic Protocols",
        "High-Performance GPU Computing", "Semantic Web & Knowledge Graphs", "Zero-Trust Network Security",
        "Reinforcement Learning Agents", "Database Query Optimization", "Human-Centered Interaction Design",
        "Functional Type Systems", "Mobile Edge Inference", "Automated Software Testing",
        "Blockchain Consensus Ledgers", "Computer Vision Transformers", "Parallel File Systems",
        "Information Retrieval Ranking", "Streaming Data Pipelines", "Reverse Engineering & Malware Analysis",
        "Quantum Circuit Simulation", "Microservice Observability", "Spatial Data Indexing",
        "Ethical AI & Fairness Auditing", "Federated Learning Systems", "Compiler Loop Vectorization",
        "WebAssembly Runtime Engineering", "Software Architecture Patterns", "Recommender System Modeling",
        "Static Program Analysis",
    ],
    "Engineering": [
        "Hydropower Turbine Design", "Reinforced Concrete Frame Analysis", "Power System Stability Control",
        "Microgrid Inverter Topologies", "Geotechnical Slope Stabilization", "Heat Exchanger Optimization",
        "Finite Element Structural Modeling", "Digital Signal Filtering", "Control Systems State Feedback",
        "Bridge Aerodynamics & Seismic Isolation", "Embedded FPGA Hardware Design", "Solar Photovoltaic Arrays",
        "Fluid Pipeline Cavitation", "Robotics Kinematics & Trajectory", "High-Voltage Insulation Systems",
        "Smart Grid Load Forecasting", "Materials Fatigue & Fracture", "Municipal Water Distribution",
        "RF Microwave Waveguides", "Automated Mechatronic Actuators", "Transportation Corridor Planning",
        "Thermodynamic Gas Cycles", "VLSI Low-Power CMOS Circuits", "Industrial Telemetry & SCADA",
        "Structural Steel Connections", "Acoustic Vibration Damping", "Renewable Wind Rotor Aerodynamics",
        "Precast Earthquake-Resistant Housing", "Autonomous Drone Navigation", "Optical Fiber Communication Links",
        "Soil Liquefaction Mitigation", "Additive Manufacturing Metallurgy", "Battery Thermal Management",
        "Hydraulic Spillway Engineering",
    ],
    "Science": [
        "Karakoram Glacier Mass Balance", "Alpine Watershed Biogeochemistry", "Quantum Optics & Laser Spectroscopy",
        "Molecular Genetics & Epigenomics", "Atmospheric Aerosol Physics", "Organic Synthesis Catalysis",
        "Condensed Matter Crystallography", "High-Altitude Biodiversity Ecology", "Electrochemical Energy Storage",
        "Isotope Geochemistry", "Computational Fluid Astrophysics", "Microbial Enzymology",
        "Solid-State Semiconductor Physics", "Environmental Toxicology Monitoring", "Nuclear Magnetic Resonance",
        "Plate Tectonics & Himalayan Faults", "Cellular Signal Transduction", "Photocatalytic Water Purification",
        "Statistical Thermodynamics", "Plant Stress Physiology", "Bioinformatics Sequence Alignment",
        "Atmospheric Boundary Meteorology", "Polymer Nanocomposite Mechanics", "Radiometric Mineral Dating",
        "Marine & Freshwater Plankton", "Cryospheric Permafrost Hydrology", "Analytical Mass Spectrometry",
        "Medicinal Phytochemistry", "Non-Linear Plasma Waves", "Soil Microbiome Carbon Cycling",
        "Conservation Genetics of Ibex", "Ultrafast Photon Dynamics", "Geophysical Seismic Imaging",
        "Synthetic Biology Pathways",
    ],
    "Literature": [
        "Postcolonial South Asian Fiction", "Classical Persian & Urdu Ghazal", "Shina & Brushaski Oral Ballads",
        "Modernist Narrative Poetics", "Comparative Epic Traditions", "Romantic Lyric & Mountain Pastoral",
        "World Drama & Stagecraft", "Literary Hermeneutics & Theory", "Contemporary Pakistani Anglophone Novels",
        "Translation Studies & Cultural Memory", "Victorian Social Realism", "Sufi Mystical Verse Anthologies",
        "Linguistic Stylistics & Discourse", "Ecocriticism & Himalayan Travelogues", "Renaissance Tragedy & Sonnets",
        "Feminist Literary Criticism", "Folklore Morphology of Gilgit", "Twentieth-Century Short Fiction",
        "Rhetoric & Academic Composition", "Postmodern Metafiction", "Arabic Classical Rhetoric",
        "Creative Nonfiction & Memoir", "Structuralist Narratology", "Early Modern Print Culture",
        "South Asian Progressive Writers", "Diaspora Identity in Literature", "Ancient Greek & Roman Drama",
        "Phonology & Syntax in Literature", "Children's & Young Adult Literature", "Digital Humanities Text Mining",
        "Oral Historiography & Storytelling", "Satire & Political Allegory", "Modern Urdu Criticism",
        "Comparative Poetics Across Borders",
    ],
    "Mathematics": [
        "Measure Theory & Lebesgue Integration", "Partial Differential Equations", "Algebraic Topology & Homology",
        "Numerical Linear Algebra", "Convex Optimization Theory", "Stochastic Calculus & Martingales",
        "Commutative Ring Theory", "Spectral Graph Theory", "Differential Geometry of Manifolds",
        "Fourier & Harmonic Analysis", "Galois Field Extensions", "Bayesian Statistical Inference",
        "Combinatorial Enumerative Methods", "Dynamical Systems & Chaos", "Functional Banach Spaces",
        "Operations Research & Simplex", "Analytic Number Theory", "Finite Element Error Bounds",
        "Probability Measure Foundations", "Tensor Algebra & Multilinear Maps", "Lie Groups & Lie Algebras",
        "Variational Calculus Methods", "Time Series Econometric Modeling", "Mathematical Logic & Model Theory",
        "Complex Analytic Functions", "Matrix Perturbation Theory", "Discrete Metric Spaces",
        "Information & Coding Theory", "Non-Parametric Hypothesis Testing", "Bifurcation & Stability Theory",
        "Riemannian Curvature Geometry", "Elliptic Curve Arithmetic", "Monte Carlo Markov Chains",
        "Wavelet Multiresolution Analysis",
    ],
    "Social Sciences": [
        "Mountain Rural Development Economics", "Comparative South Asian Governance", "Quantitative Social Research Design",
        "Macroeconomic Monetary Policy", "Cognitive & Behavioral Psychology", "Urban Migration & Regional Planning",
        "International Trade & Tariffs", "Environmental Resource Sociology", "Constitutional Politics & Federalism",
        "Public Finance & Fiscal Policy", "Anthropology of Highland Communities", "Diplomatic History of Central Asia",
        "Educational Equity & Literacy", "Labor Markets & Human Capital", "Conflict Resolution & Peace Studies",
        "Social Stratification & Mobility", "Applied Econometric Panel Data", "Gender & Community Leadership",
        "Global Political Economy", "Organizational Behavior Analysis", "Cultural Heritage Preservation",
        "Microfinance & Poverty Alleviation", "Public Health Policy Evaluation", "Demography & Population Dynamics",
        "Geopolitics of Trade Corridors", "Media Framing & Civic Discourse", "Institutional Economics & Law",
        "Social Psychology of Groups", "Rural Cooperative Governance", "Climate Adaptation Policy",
        "Urban Poverty & Informal Sectors", "Comparative Electoral Systems", "Qualitative Ethnographic Fieldwork",
        "Human Security & Disaster Policy",
    ],
}

_EXPANDED_AUTHORS_BY_CATEGORY: dict[str, list[str]] = {
    "Computer Science": [
        "Dr. Imran Qureshi", "Prof. Elena Rostova", "Dr. Tariq Javed",
        "Dr. Hannah Lindqvist", "Salman Raza", "Dr. Kenji Takahashi",
    ],
    "Engineering": [
        "Engr. Farhan Ali", "Dr. Marcus Weber", "Engr. Ayesha Siddiqui",
        "Dr. Hiroshi Sato", "Engr. Kamran Baig", "Prof. Laura Bianchi",
    ],
    "Science": [
        "Dr. Nadia Gilani", "Prof. Henrik Olsen", "Dr. Waqar Ahmed",
        "Dr. Mei-Ling Zhou", "Dr. Sajid Hussain", "Prof. Claire Moreau",
    ],
    "Literature": [
        "Prof. Zafar Iqbal", "Dr. Eleanor Vance", "Dr. Samina Bukhari",
        "Prof. Rashid Mehmood", "Dr. Amara Dar", "Prof. Julian Mercer",
    ],
    "Mathematics": [
        "Dr. Bilal Mahmood", "Prof. Sofia Kovalev", "Dr. Asad Ullah",
        "Prof. David Park", "Dr. Hina Farooq", "Prof. Matteo Conti",
    ],
    "Social Sciences": [
        "Dr. Rubina Karim", "Prof. Thomas Adler", "Dr. Fawad Khan",
        "Prof. Miriam Okafor", "Dr. Shahzad Alam", "Prof. Nadia Benali",
    ],
}

_EXPANDED_TYPE_CYCLE = ("Book", "E-Book", "Notes", "Papers", "Research")


def _compute_isbn13(base12: str) -> str:
    digits = [int(ch) for ch in base12]
    total = sum(d if i % 2 == 0 else d * 3 for i, d in enumerate(digits))
    check = (10 - (total % 10)) % 10
    return f"{base12[:3]}-{base12[3:6]}-{base12[6:8]}-{base12[8:12]}-{check}"


def _build_expanded_catalog_1002() -> list[tuple[str, str, str, str, str, str, str, str]]:
    rows: list[tuple[str, str, str, str, str, str, str, str]] = []
    next_id = 3001
    for cat_idx, category in enumerate(CATEGORIES):
        topics = _EXPANDED_TOPICS_BY_CATEGORY[category]
        authors = _EXPANDED_AUTHORS_BY_CATEGORY[category]
        type_counts = {t: 0 for t in RESOURCE_TYPES}
        for slot_idx in range(167):
            rtype = _EXPANDED_TYPE_CYCLE[slot_idx % len(_EXPANDED_TYPE_CYCLE)]
            n_in_type = type_counts[rtype]
            type_counts[rtype] = n_in_type + 1
            topic = topics[n_in_type % len(topics)]
            author = authors[(slot_idx + cat_idx) % len(authors)]
            course_num = 101 + ((cat_idx * 47 + slot_idx * 7) % 490)
            edition = 2 + (n_in_type % 5)

            if rtype == "Book":
                title = f"{topic}: Principles & Applications ({edition}th Ed.)"
                isbn = _compute_isbn13(f"978969{cat_idx + 1}{1}{3000 + next_id % 6999:04d}")
                author_label = author
            elif rtype == "E-Book":
                title = f"{topic} — Digital Edition Vol. {n_in_type + 1}"
                isbn = ""
                author_label = author
            elif rtype == "Notes":
                title = f"KIU-{category[:2].upper()}-{course_num} {topic} Lecture Notes"
                isbn = ""
                author_label = f"{author} (KIU Faculty)"
            elif rtype == "Papers":
                sem_year = 2022 + (n_in_type % 5)
                term = "Fall" if n_in_type % 2 == 0 else "Spring"
                title = f"{category[:2].upper()}-{course_num} {topic} Exam Papers ({term} {sem_year})"
                isbn = ""
                author_label = "KIU Examination Cell"
            else:
                title = f"{topic}: KIU Research Monograph Series #{n_in_type + 1}"
                isbn = ""
                author_label = f"{author}, KIU Research Wing"

            month = 7 + (slot_idx % 3)
            day = 1 + ((slot_idx * 3 + cat_idx) % 28)
            added_at = f"2026-{month:02d}-{day:02d}"
            rows.append((f"BK-{next_id}", title, author_label, isbn, category, rtype, "Available", added_at))
            next_id += 1
    return rows


def seed_expanded_catalog_if_needed() -> int:
    with get_connection() as conn:
        current_count = int(conn.execute("SELECT COUNT(*) FROM books").fetchone()[0])
        if current_count >= 2000:
            return 0
        existing_ids = {r["id"] for r in conn.execute("SELECT id FROM books").fetchall()}
        existing_isbns = {
            r["isbn"] for r in conn.execute("SELECT isbn FROM books WHERE COALESCE(isbn, '') != ''").fetchall()
        }
        to_insert = []
        for row in _build_expanded_catalog_1002():
            book_id, title, author, isbn, category, resource_type, status, added_at = row
            if book_id in existing_ids:
                continue
            if isbn and isbn in existing_isbns:
                continue
            existing_ids.add(book_id)
            if isbn:
                existing_isbns.add(isbn)
            to_insert.append(row)
        if to_insert:
            conn.executemany(
                """
                INSERT INTO books (id, title, author, isbn, category, resourceType, status, addedAt)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                to_insert,
            )
        return len(to_insert)


SEED_NOTIFICATIONS = [
    (
        "NTF-109",
        "New Programming & AI Textbooks Arrived",
        "28+ core programming language and AI volumes covering C++, Python, JavaScript, Rust, Go, Java, and SQL are now available in the Computer Science section.",
        "update",
        "New Arrival",
        "2026-11-28",
        "/assets/notices/ntf-programming-ai.jpg",
    ),
    (
        "NTF-104",
        "AI, Machine Learning & Data Science Collection",
        "Latest 2026 editions covering Deep Learning, Big Data Analytics, and Python Systems Engineering are now cataloged in the Computer Science section.",
        "update",
        "New Arrival",
        "2026-11-27",
        "/assets/notices/ntf-new-arrivals.jpg",
    ),
    (
        "NTF-101",
        "Fall 2026 Final Exam Extended Library Hours",
        "KIU Central Library will remain open from 8:00 AM to 9:00 PM Monday through Saturday during Fall 2026 final examinations.",
        "info",
        "Library Hours",
        "2026-11-26",
        "/assets/notices/ntf-library-hours.jpg",
    ),
    (
        "NTF-105",
        "HEC & IEEE Digital Library Access Renewed",
        "Campus-wide and remote VPN access to IEEE Xplore, SpringerLink, and HEC National Digital Library journals has been renewed for 2026–2027.",
        "update",
        "Digital Access",
        "2026-11-25",
        "/assets/notices/ntf-digital-access.jpg",
    ),
    (
        "NTF-102",
        "Overdue Clearance Before Semester Exams",
        "Students with overdue books are requested to return borrowed volumes at the circulation desk before December 5, 2026 to receive exam clearance.",
        "warning",
        "Exam Alert",
        "2026-11-24",
        "/assets/notices/ntf-exam-alert.jpg",
    ),
    (
        "NTF-110",
        "KIU Research Grant & Thesis Submission Guidelines",
        "Updated MS and PhD thesis formatting templates, ORIC research grant archiving checklists, and Turnitin clearance rules are published for Fall 2026.",
        "info",
        "Academic Notice",
        "2026-11-23",
        "/assets/notices/ntf-academic-notice.jpg",
    ),
    (
        "NTF-106",
        "Winter Book Fair Registration Open",
        "Faculty and students can submit textbook and reference recommendations for the December 2026 KIU Annual Winter Book Exhibition.",
        "info",
        "Campus Update",
        "2026-11-22",
        "/assets/notices/ntf-fellowship.jpg",
    ),
    (
        "NTF-111",
        "BS AI & CS Lab Reference Desk Hours",
        "Dedicated technical reference librarians are available Monday–Friday from 9:00 AM to 4:00 PM to assist CS, AI, and Engineering final-year projects.",
        "info",
        "Library Hours",
        "2026-11-21",
        "/assets/notices/ntf-programming-ai.jpg",
    ),
    (
        "NTF-103",
        "Semester Break Borrowing Extension & New Arrivals",
        "Up to 4 textbooks may be kept over the winter break; new editions in Engineering, Organic Chemistry, and Social Sciences are now shelved.",
        "update",
        "New Arrival",
        "2026-11-20",
        "/assets/notices/ntf-new-arrivals.jpg",
    ),
    (
        "NTF-112",
        "KIU Scholarship & Career Resource Corner",
        "Visit the new Career & Scholarship shelf on Floor 1 for GRE, GAT, HEC Indigenous Scholarship guides, and graduate fellowship preparation materials.",
        "info",
        "Academic Notice",
        "2026-11-19",
        "/assets/notices/ntf-fellowship.jpg",
    ),
    (
        "NTF-107",
        "Quiet Study Zone Booking & Acoustic Pods Open",
        "2nd-floor Quiet Study Zone now features reservable acoustic study pods, high-speed campus Wi-Fi, and power desks for individual exam study.",
        "info",
        "Campus Update",
        "2026-11-18",
        "/assets/notices/ntf-campus-update.jpg",
    ),
    (
        "NTF-108",
        "Digital E-Book Portal Upgrade & Inter-Library Sharing",
        "The upgraded Digital E-Book Portal supports offline PDF study packets, and Inter-Library Sharing requests with partner Pakistani universities remain open.",
        "warning",
        "Digital Access",
        "2026-11-15",
        "/assets/notices/ntf-digital-access.jpg",
    ),
]


def _utc_today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _utc_iso(dt: datetime | None = None) -> str:
    return (dt or datetime.now(timezone.utc)).strftime("%Y-%m-%dT%H:%M:%SZ")


def _is_valid_university_email(email: str) -> bool:
    return bool(re.match(r"^[a-z0-9._%+-]+@([a-z0-9-]+\.)?kiu\.edu\.pk$", email.strip().lower()))


def _validate_password_strength(password: str) -> str | None:
    if len(password) < 8:
        return "Password must be at least 8 characters long."
    if not any(ch.isupper() for ch in password):
        return "Password must contain at least one uppercase letter."
    if not any(ch.isdigit() for ch in password):
        return "Password must contain at least one number."
    return None


def _hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if stored_hash.startswith("pbkdf2_sha256$"):
        _, salt, expected = stored_hash.split("$", 2)
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000).hex()
        return hmac.compare_digest(candidate, expected)
    return hmac.compare_digest(password, stored_hash)


_CAMEL_MAP = {
    "fullname": "fullName",
    "studentid": "studentId",
    "resourcetype": "resourceType",
    "addedat": "addedAt",
    "issuedate": "issueDate",
    "duedate": "dueDate",
    "returndate": "returnDate",
    "booktitle": "bookTitle",
    "bookauthor": "bookAuthor",
    "bookisbn": "bookIsbn",
    "bookcategory": "bookCategory",
    "bookresourcetype": "bookResourceType",
    "bookstatus": "bookStatus",
    "studentname": "studentName",
    "studentemail": "studentEmail",
    "createdat": "createdAt",
    "rememberme": "rememberMe",
    "expiresat": "expiresAt",
    "otpcode": "otpCode",
    "otpexpiresat": "otpExpiresAt",
    "userid": "userId",
    "bookid": "bookId",
    "bookmarkid": "bookmarkId",
    "savedat": "savedAt",
    "isbnedition": "isbnEdition",
    "booksborrowed": "booksBorrowed",
    "sessionexpiresat": "sessionExpiresAt",
    "bookcurrentstatus": "bookCurrentStatus",
    "studentuserid": "studentUserId",
    "studentdepartment": "studentDepartment",
}


class _CompatRow(dict):
    def __init__(self, raw: dict[str, Any] | None = None) -> None:
        mapped = {_CAMEL_MAP.get(str(k).lower(), k): v for k, v in (raw or {}).items()}
        super().__init__(mapped)
        self._ordered_vals = list(self.values())
        self._lower_map = {str(k).lower(): v for k, v in self.items()}

    def __getitem__(self, key: Any) -> Any:
        if isinstance(key, int):
            return self._ordered_vals[key]
        if key in self:
            return super().__getitem__(key)
        low = str(key).lower()
        if low in self._lower_map:
            return self._lower_map[low]
        return super().__getitem__(key)

    def get(self, key: Any, default: Any = None) -> Any:
        if key in self:
            return super().get(key, default)
        low = str(key).lower()
        if low in self._lower_map:
            return self._lower_map[low]
        return default


def _translate_sql_to_postgres(sql: str) -> str:
    """Convert SQLite parameter placeholders (?) and ASCII LIKE clauses for PostgreSQL safely."""
    out: list[str] = []
    in_quote = False
    i = 0
    n = len(sql)
    while i < n:
        ch = sql[i]
        if ch == "'":
            out.append(ch)
            if in_quote and i + 1 < n and sql[i + 1] == "'":
                out.append("'")
                i += 2
                continue
            in_quote = not in_quote
            i += 1
        elif not in_quote and ch == "?":
            out.append("%s")
            i += 1
        elif not in_quote and sql[i : i + 6].upper() == " LIKE ":
            out.append(" ILIKE ")
            i += 6
        else:
            out.append(ch)
            i += 1
    return "".join(out)


class _PgCursorWrapper:
    def __init__(self, cur: Any) -> None:
        self._cur = cur

    @property
    def rowcount(self) -> int:
        return int(self._cur.rowcount or 0)

    def fetchone(self) -> _CompatRow | None:
        row = self._cur.fetchone()
        return _CompatRow(row) if row is not None else None

    def fetchall(self) -> list[_CompatRow]:
        return [_CompatRow(r) for r in self._cur.fetchall()]


class _PgConnWrapper:
    def __init__(self, pg_conn: Any) -> None:
        self._conn = pg_conn

    def __enter__(self) -> "_PgConnWrapper":
        return self

    def __exit__(self, exc_type: Any, _exc_val: Any, _exc_tb: Any) -> None:
        try:
            if exc_type is None:
                self._conn.commit()
            else:
                self._conn.rollback()
        finally:
            self._conn.close()

    def execute(self, sql: str, params: Any = ()) -> _PgCursorWrapper:
        cur = self._conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
        pg_sql = _translate_sql_to_postgres(sql)
        cur.execute(pg_sql, tuple(params) if params is not None else ())
        return _PgCursorWrapper(cur)

    def executemany(self, sql: str, seq: Any) -> _PgCursorWrapper:
        cur = self._conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
        pg_sql = _translate_sql_to_postgres(sql)
        cur.executemany(pg_sql, list(seq))
        return _PgCursorWrapper(cur)


class _SqliteConnWrapper:
    def __init__(self, sq_conn: sqlite3.Connection) -> None:
        self._conn = sq_conn

    def __enter__(self) -> sqlite3.Connection:
        return self._conn

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        try:
            self._conn.__exit__(exc_type, exc_val, exc_tb)
        finally:
            self._conn.close()


def _get_postgres_dsn() -> str:
    return (DATABASE_URL or os.environ.get("DATABASE_URL") or os.environ.get("POSTGRES_URL") or "").strip()


def _using_postgres() -> bool:
    return bool(_get_postgres_dsn() and psycopg2 is not None)


def get_connection() -> Any:
    dsn = _get_postgres_dsn()
    if dsn and psycopg2 is not None:
        pg_conn = psycopg2.connect(dsn)
        return _PgConnWrapper(pg_conn)
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return _SqliteConnWrapper(conn)


def ensure_db_ready() -> None:
    """Thread-safe lazy DB initializer & auto-seeder for Vercel/Postgres and SQLite."""
    global _DB_INITIALIZED
    if _using_postgres():
        if _DB_INITIALIZED:
            return
        with _DB_INIT_LOCK:
            if not _DB_INITIALIZED:
                init_db()
                _DB_INITIALIZED = True
        return

    if _DB_INITIALIZED and DB_PATH.exists():
        return
    with _DB_INIT_LOCK:
        if not DB_PATH.exists() or not _DB_INITIALIZED:
            init_db()
            _DB_INITIALIZED = True


def sanitize_user(row: sqlite3.Row | dict[str, Any] | None) -> dict[str, Any] | None:
    if row is None:
        return None
    data = dict(row)
    otp_pending = bool(str(data.get("otpCode") or "").strip())
    data.pop("password", None)
    data.pop("otpCode", None)
    data.pop("otpExpiresAt", None)
    if not data.get("verification_status"):
        data["verification_status"] = (
            "Pending Verification" if (data.get("role") == "student" and data.get("status") == "Pending") else "Verified"
        )
    if data.get("role") == "admin" and not data.get("staff_duty"):
        data["staff_duty"] = "Super Admin"
    elif data.get("role") == "staff" and not data.get("staff_duty"):
        data["staff_duty"] = "Circulation Desk"
    data["otpCompleted"] = not otp_pending
    if not data.get("suspension_status"):
        data["suspension_status"] = "Active"
    return data


def _seed_staff_accounts(conn: Any) -> None:
    """Safely seed the 3 specialized KIU Library Staff accounts only if missing."""
    conn.execute(
        "UPDATE users SET staff_duty = 'Super Admin' WHERE role = 'admin' AND (staff_duty IS NULL OR staff_duty = '')"
    )
    conn.execute(
        "UPDATE users SET staff_duty = 'Circulation Desk' WHERE role = 'staff' AND (staff_duty IS NULL OR staff_duty = '')"
    )
    staff_hash = _hash_password("Staff@123")
    for uid, name, email, username, duty, section_label, created in STAFF_SEED_DEFS:
        if conn.execute("SELECT 1 FROM users WHERE lower(email) = ?", (email.lower(),)).fetchone():
            conn.execute(
                """
                UPDATE users
                SET staff_duty = COALESCE(NULLIF(staff_duty, ''), ?),
                    verification_status = COALESCE(NULLIF(verification_status, ''), 'Verified')
                WHERE lower(email) = ?
                """,
                (duty, email.lower()),
            )
            continue
        target_id = uid
        if conn.execute("SELECT 1 FROM users WHERE id = ?", (target_id,)).fetchone():
            target_id = _next_id(conn, "users", "USR-", 2004)
        conn.execute(
            """
            INSERT INTO users (
                id, fullName, email, studentId, username, password, role,
                program, department, semester, status, otpCode, otpExpiresAt,
                verification_status, verified_by, verified_at, rejection_reason, staff_duty, createdAt
            )
            VALUES (?, ?, ?, NULL, ?, ?, 'staff', ?, 'Central Library', 'Staff', 'Active', '', '', 'Verified', 'System Seed', ?, '', ?, ?)
            """,
            (target_id, name, email.lower(), username, staff_hash, section_label, created, duty, created),
        )


def _next_id(conn: sqlite3.Connection, table: str, prefix: str, start: int = 1001) -> str:
    rows = conn.execute(f"SELECT id FROM {table}").fetchall()
    max_num = start - 1
    for r in rows:
        val = str(r["id"])
        if val.startswith(prefix):
            suffix = val[len(prefix):]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    return f"{prefix}{max_num + 1}"


def _id_candidates(raw_id: Any, default_prefix: str = "") -> list[str]:
    clean = str(raw_id or "").strip()
    if not clean:
        return []
    candidates: list[str] = [clean]
    if clean.upper() not in candidates:
        candidates.append(clean.upper())
    if default_prefix:
        stripped = re.sub(r"^[A-Za-z_-]+", "", clean).strip()
        if stripped:
            prefixed = f"{default_prefix}{stripped}"
            if prefixed not in candidates:
                candidates.append(prefixed)
            if stripped not in candidates:
                candidates.append(stripped)
    return candidates


def _resolve_record_id(conn: Any, table: str, raw_id: Any, default_prefix: str = "") -> str | None:
    for cand in _id_candidates(raw_id, default_prefix):
        row = conn.execute(
            f"SELECT id FROM {table} WHERE LOWER(CAST(id AS TEXT)) = LOWER(?)",
            (cand,),
        ).fetchone()
        if row:
            return str(row["id"])
    return None


def _safe_float(value: Any, default: float = 0.0) -> float:
    if value is None or value == "":
        return default
    try:
        return float(value)
    except (ValueError, TypeError):
        return default


def _rget(row: Any, key: str, default: Any = None) -> Any:
    if row is None:
        return default
    if isinstance(row, dict):
        return row.get(key, default)
    try:
        val = row[key]
        return default if val is None else val
    except (KeyError, IndexError, TypeError):
        return default


def _normalize_message_category(raw_cat: Any) -> str:
    val = str(raw_cat or "General").strip()
    if val in ("Borrowing", "Due Date", "Overdue Fine", "Book Request", "General"):
        return val
    low = val.lower()
    if "overdue" in low or "fine" in low:
        return "Overdue Fine"
    if "due" in low:
        return "Due Date"
    if "borrow" in low or "pickup" in low:
        return "Borrowing"
    if "request" in low or "book" in low:
        return "Book Request"
    return "General"


def _init_postgres_db(conn: Any) -> None:
    ddl_statements = [
        """
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            fullName TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            studentId TEXT UNIQUE,
            username TEXT UNIQUE,
            password TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('student', 'admin', 'staff')),
            program TEXT DEFAULT '',
            department TEXT DEFAULT '',
            semester TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Inactive', 'Pending')),
            otpCode TEXT DEFAULT '',
            otpExpiresAt TEXT DEFAULT '',
            verification_status TEXT NOT NULL DEFAULT 'Verified',
            verified_by TEXT DEFAULT '',
            verified_at TEXT DEFAULT '',
            rejection_reason TEXT DEFAULT '',
            staff_duty TEXT DEFAULT '',
            createdAt TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS books (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            author TEXT NOT NULL,
            isbn TEXT NOT NULL,
            category TEXT NOT NULL,
            resourceType TEXT NOT NULL DEFAULT 'Book',
            status TEXT NOT NULL CHECK(status IN ('Available', 'Borrowed')),
            addedAt TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS borrowings (
            id TEXT PRIMARY KEY,
            studentId TEXT NOT NULL,
            bookId TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
            issueDate TEXT NOT NULL,
            dueDate TEXT NOT NULL,
            returnDate TEXT,
            status TEXT NOT NULL CHECK(status IN ('Pending Approval', 'Active', 'Due Soon', 'Overdue', 'Returned', 'Rejected')),
            pickup_note TEXT DEFAULT '',
            pickup_status TEXT DEFAULT 'Collected',
            fine_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
            renew_count INTEGER NOT NULL DEFAULT 0
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS notifications (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('info', 'warning', 'update')),
            tag TEXT NOT NULL DEFAULT 'Notice',
            image TEXT NOT NULL DEFAULT '',
            createdAt TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            rememberMe INTEGER NOT NULL DEFAULT 0,
            expiresAt TEXT DEFAULT '',
            createdAt TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS bookmarks (
            id TEXT PRIMARY KEY,
            userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            bookId TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
            createdAt TEXT NOT NULL,
            UNIQUE(userId, bookId)
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS book_requests (
            id TEXT PRIMARY KEY,
            userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            studentName TEXT NOT NULL,
            studentId TEXT DEFAULT '',
            bookTitle TEXT NOT NULL,
            author TEXT NOT NULL,
            category TEXT DEFAULT '',
            resourceType TEXT DEFAULT 'Book',
            isbnEdition TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'Received' CHECK(status IN ('Received', 'Under Processing', 'Done', 'Fulfilled', 'Declined')),
            createdAt TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            student_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            student_id_code TEXT DEFAULT '',
            sender_name TEXT NOT NULL,
            sender_role TEXT NOT NULL,
            category TEXT NOT NULL CHECK(category IN ('Borrowing', 'Due Date', 'Overdue Fine', 'Book Request', 'General')),
            subject TEXT NOT NULL,
            body TEXT NOT NULL,
            fine_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
            is_read INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS contact_inquiries (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            student_id TEXT DEFAULT '',
            subject TEXT NOT NULL,
            message TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Open',
            staff_note TEXT DEFAULT '',
            resolved_by TEXT DEFAULT '',
            resolved_at TEXT DEFAULT '',
            created_at TEXT NOT NULL
        )
        """,
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_status TEXT NOT NULL DEFAULT 'Verified'",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS verified_by TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS verified_at TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS rejection_reason TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS staff_duty TEXT DEFAULT ''",
        "ALTER TABLE contact_inquiries ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Open'",
        "ALTER TABLE contact_inquiries ADD COLUMN IF NOT EXISTS staff_note TEXT DEFAULT ''",
        "ALTER TABLE contact_inquiries ADD COLUMN IF NOT EXISTS resolved_by TEXT DEFAULT ''",
        "ALTER TABLE contact_inquiries ADD COLUMN IF NOT EXISTS resolved_at TEXT DEFAULT ''",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS pickup_note TEXT DEFAULT ''",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS pickup_status TEXT DEFAULT 'Collected'",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS fine_amount DOUBLE PRECISION NOT NULL DEFAULT 0",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS renew_count INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS requested_days INTEGER NOT NULL DEFAULT 7",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS extended_reason TEXT DEFAULT ''",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS extra_fee INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS overdue_notified INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS staff_return_verified INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS staff_return_verified_by TEXT DEFAULT ''",
        "ALTER TABLE borrowings ADD COLUMN IF NOT EXISTS staff_return_verified_at TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS suspension_status TEXT NOT NULL DEFAULT 'Active'",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS suspension_type TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS suspension_reason TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_by TEXT DEFAULT ''",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TEXT DEFAULT ''",
        """
        CREATE TABLE IF NOT EXISTS violation_reports (
            id TEXT PRIMARY KEY,
            student_id TEXT NOT NULL,
            reported_by_id TEXT DEFAULT '',
            reported_by_name TEXT DEFAULT '',
            reason TEXT NOT NULL,
            details TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'Pending Review' CHECK(status IN ('Pending Review', 'Suspended', 'Dismissed')),
            created_at TEXT NOT NULL
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS suspension_appeals (
            id TEXT PRIMARY KEY,
            student_id TEXT NOT NULL,
            appeal_type TEXT NOT NULL CHECK(appeal_type IN ('overdue_clearance', 'violation_apology')),
            student_note TEXT DEFAULT '',
            file_name TEXT DEFAULT '',
            file_mime TEXT DEFAULT '',
            file_data_base64 TEXT DEFAULT '',
            staff_approved INTEGER NOT NULL DEFAULT 0,
            staff_approved_by TEXT DEFAULT '',
            staff_approved_at TEXT DEFAULT '',
            admin_status TEXT NOT NULL DEFAULT 'Pending' CHECK(admin_status IN ('Pending', 'Approved', 'Rejected')),
            admin_note TEXT DEFAULT '',
            created_at TEXT NOT NULL
        )
        """,
        "ALTER TABLE messages ADD COLUMN IF NOT EXISTS student_id_code TEXT DEFAULT ''",
        "ALTER TABLE messages ADD COLUMN IF NOT EXISTS sender_name TEXT NOT NULL DEFAULT 'KIU Central Library'",
        "ALTER TABLE messages ADD COLUMN IF NOT EXISTS sender_role TEXT NOT NULL DEFAULT 'Admin'",
        "ALTER TABLE messages ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'General'",
        "ALTER TABLE messages ADD COLUMN IF NOT EXISTS fine_amount DOUBLE PRECISION NOT NULL DEFAULT 0",
        "ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_read INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE messages ADD COLUMN IF NOT EXISTS created_at TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE book_requests ADD COLUMN IF NOT EXISTS studentId TEXT DEFAULT ''",
        "ALTER TABLE book_requests ADD COLUMN IF NOT EXISTS category TEXT DEFAULT ''",
        "ALTER TABLE book_requests ADD COLUMN IF NOT EXISTS resourceType TEXT DEFAULT 'Book'",
        "ALTER TABLE book_requests ADD COLUMN IF NOT EXISTS isbnEdition TEXT DEFAULT ''",
        "ALTER TABLE book_requests ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT ''",
        "ALTER TABLE book_requests ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Received'",
        "ALTER TABLE book_requests DROP CONSTRAINT IF EXISTS book_requests_status_check",
        "ALTER TABLE book_requests ADD CONSTRAINT book_requests_status_check CHECK (status IN ('Received', 'Under Processing', 'Done', 'Fulfilled', 'Declined'))",
        "ALTER TABLE notifications ADD COLUMN IF NOT EXISTS tag TEXT NOT NULL DEFAULT 'Notice'",
        "ALTER TABLE notifications ADD COLUMN IF NOT EXISTS image TEXT NOT NULL DEFAULT ''",
        "CREATE INDEX IF NOT EXISTS idx_books_cat_type ON books(category, resourceType)",
        "CREATE INDEX IF NOT EXISTS idx_books_status ON books(status)",
        "CREATE INDEX IF NOT EXISTS idx_books_added ON books(addedAt DESC, id DESC)",
        "CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(userId)",
        "CREATE INDEX IF NOT EXISTS idx_book_requests_user ON book_requests(userId)",
        "CREATE INDEX IF NOT EXISTS idx_messages_student_user ON messages(student_user_id, is_read)",
    ]
    for stmt in ddl_statements:
        conn.execute(stmt)

    if conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        conn.execute(
            """
            INSERT INTO users (id, fullName, email, studentId, username, password, role, program, department, semester, status, verification_status, staff_duty, createdAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Verified', 'Super Admin', ?)
            """,
            ("USR-2000", "Dr. Tariq Mehmood", "admin@kiu.edu.pk", None, "admin.kiu", _hash_password("Admin@123"), "admin", "Library Administration", "Central Library", "Staff", "Active", "2026-08-15"),
        )
        pw_hash = _hash_password("Student@123")
        seeded_students = [
            ("USR-1000", "Sakina Manzoor", "sakina.manzoor@kiu.edu.pk", "2025-KIU-BS0001", "BS Artificial Intelligence", "Computer Science & AI", "Semester 3", "Active", "2026-09-01"),
            ("USR-1001", "Samana Ulfat", "samana.ulfat@kiu.edu.pk", "2025-KIU-BS0002", "BS Artificial Intelligence", "Computer Science & AI", "Semester 3", "Active", "2026-09-02"),
            ("USR-1002", "Saqib Rahim", "saqib.rahim@kiu.edu.pk", "2025-KIU-BS0003", "BS Artificial Intelligence", "Computer Science & AI", "Semester 3", "Active", "2026-09-03"),
            ("USR-1003", "Uzma Sharif", "uzma.sharif@kiu.edu.pk", "2025-KIU-BS0004", "BS Artificial Intelligence", "Computer Science & AI", "Semester 3", "Active", "2026-09-04"),
            ("USR-1004", "Zeeshan Ali", "zeeshan.ali@kiu.edu.pk", "2025-KIU-BS0005", "BS Artificial Intelligence", "Computer Science & AI", "Semester 3", "Active", "2026-09-05"),
            ("USR-1005", "Zainab Noor", "zainab.noor@kiu.edu.pk", "2025-KIU-BS0006", "BS Software Engineering", "Computer Science & AI", "Semester 5", "Active", "2026-09-06"),
            ("USR-1006", "Shahida Murad", "shahida.murad@kiu.edu.pk", "2025-KIU-BS0007", "BS Mathematics", "Mathematics", "Semester 4", "Inactive", "2026-09-07"),
            ("USR-1007", "Zuneera Wali", "zuneera.wali@kiu.edu.pk", "2025-KIU-BS0008", "BS English Literature", "Literature & Humanities", "Semester 2", "Active", "2026-09-08"),
            ("USR-1008", "Ibadullah Khan", "ibadullah.khan@kiu.edu.pk", "2025-KIU-BS0009", "BE Civil Engineering", "Engineering", "Semester 6", "Inactive", "2026-09-09"),
        ]
        conn.executemany(
            """
            INSERT INTO users (id, fullName, email, studentId, username, password, role, program, department, semester, status, verification_status, createdAt)
            VALUES (?, ?, ?, ?, NULL, ?, 'student', ?, ?, ?, ?, 'Verified', ?)
            """,
            [(uid, name, email, sid, pw_hash, prog, dept, sem, st, created) for uid, name, email, sid, prog, dept, sem, st, created in seeded_students],
        )

    conn.execute("UPDATE users SET verification_status = 'Verified' WHERE verification_status IS NULL OR verification_status = ''")
    _seed_staff_accounts(conn)

    if conn.execute("SELECT COUNT(*) FROM books").fetchone()[0] < 1108:
        existing_book_ids = {r["id"] for r in conn.execute("SELECT id FROM books").fetchall()}
        existing_isbns = {r["isbn"] for r in conn.execute("SELECT isbn FROM books").fetchall()}
        to_insert = []
        for row in _build_full_catalog_780() + _build_extra_300_books() + _build_programming_cs_books():
            if row[0] in existing_book_ids or row[3] in existing_isbns:
                continue
            existing_book_ids.add(row[0])
            existing_isbns.add(row[3])
            to_insert.append(row)
        if to_insert:
            conn.executemany(
                "INSERT INTO books (id, title, author, isbn, category, resourceType, status, addedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                to_insert,
            )

    if conn.execute("SELECT COUNT(*) FROM books").fetchone()[0] < 2000:
        existing_ids = {r["id"] for r in conn.execute("SELECT id FROM books").fetchall()}
        existing_isbns = {
            r["isbn"] for r in conn.execute("SELECT isbn FROM books WHERE COALESCE(isbn, '') != ''").fetchall()
        }
        expanded_insert = []
        for row in _build_expanded_catalog_1002():
            if row[0] in existing_ids or (row[3] and row[3] in existing_isbns):
                continue
            existing_ids.add(row[0])
            if row[3]:
                existing_isbns.add(row[3])
            expanded_insert.append(row)
        if expanded_insert:
            conn.executemany(
                "INSERT INTO books (id, title, author, isbn, category, resourceType, status, addedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                expanded_insert,
            )

    if conn.execute("SELECT COUNT(*) FROM borrowings").fetchone()[0] == 0:
        synced_borrowings = [
            ("BR-1021", "2025-KIU-BS0001", "BK-1003", "2026-10-20", "2026-11-03", "2026-11-01", "Returned", "", "Collected", 0),
            ("BR-1022", "2025-KIU-BS0002", "BK-1001", "2026-11-02", "2026-11-16", None, "Overdue", "", "Collected", 0),
            ("BR-1023", "2025-KIU-BS0001", "BK-1002", "2026-11-16", "2026-11-30", None, "Due Soon", "", "Collected", 0),
            ("BR-1024", "2025-KIU-BS0003", "BK-1029", "2026-11-28", "2026-12-12", None, "Pending Approval", "Morning pickup at Central Circulation Desk", "Online Request", 0),
            ("BR-1025", "2025-KIU-BS0003", "BK-2106", "2026-10-25", "2026-11-08", "2026-11-07", "Returned", "", "Collected", 0),
            ("BR-1026", "2025-KIU-BS0005", "BK-2104", "2026-11-15", "2026-11-30", None, "Due Soon", "", "Collected", 0),
            ("BR-1027", "2025-KIU-BS0006", "BK-2105", "2026-11-04", "2026-11-18", None, "Overdue", "", "Collected", 0),
            ("BR-1028", "2025-KIU-BS0004", "BK-1004", "2026-11-22", "2026-12-06", None, "Active", "", "Collected", 0),
            ("BR-1029", "2025-KIU-BS0007", "BK-1005", "2026-10-12", "2026-10-26", "2026-10-25", "Returned", "", "Collected", 0),
            ("BR-1030", "2025-KIU-BS0006", "BK-2108", "2026-11-01", "2026-11-15", "2026-11-14", "Returned", "", "Collected", 0),
            ("BR-1031", "2025-KIU-BS0005", "BK-1030", "2026-11-23", "2026-12-07", None, "Active", "", "Online Request", 0),
            ("BR-1032", "2025-KIU-BS0008", "BK-1023", "2026-11-21", "2026-12-05", None, "Active", "", "Collected", 0),
            ("BR-1033", "2025-KIU-BS0008", "BK-1010", "2026-10-18", "2026-11-01", "2026-10-31", "Returned", "", "Collected", 0),
            ("BR-1034", "2025-KIU-BS0009", "BK-1007", "2026-10-10", "2026-10-24", "2026-10-23", "Returned", "", "Collected", 0),
        ]
        conn.executemany(
            "INSERT INTO borrowings (id, studentId, bookId, issueDate, dueDate, returnDate, status, pickup_note, pickup_status, fine_amount) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            synced_borrowings,
        )
        conn.execute("UPDATE books SET status = 'Borrowed' WHERE id IN (SELECT bookId FROM borrowings WHERE status IN ('Active', 'Due Soon', 'Overdue'))")

    if conn.execute("SELECT COUNT(*) FROM notifications").fetchone()[0] == 0:
        conn.executemany(
            "INSERT INTO notifications (id, title, message, type, tag, image, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
            [(ntf_id, title, msg, nt_type, tag, img, created) for ntf_id, title, msg, nt_type, tag, created, img in SEED_NOTIFICATIONS],
        )


def init_db() -> None:
    with get_connection() as conn:
        if _using_postgres():
            _init_postgres_db(conn)
            return
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                fullName TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                studentId TEXT UNIQUE,
                username TEXT UNIQUE,
                password TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('student', 'admin', 'staff')),
                program TEXT DEFAULT '',
                department TEXT DEFAULT '',
                semester TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Inactive', 'Pending')),
                otpCode TEXT DEFAULT '',
                otpExpiresAt TEXT DEFAULT '',
                verification_status TEXT NOT NULL DEFAULT 'Verified',
                verified_by TEXT DEFAULT '',
                verified_at TEXT DEFAULT '',
                rejection_reason TEXT DEFAULT '',
                staff_duty TEXT DEFAULT '',
                createdAt TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS books (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                author TEXT NOT NULL,
                isbn TEXT NOT NULL DEFAULT '',
                category TEXT NOT NULL CHECK(category IN (
                    'Computer Science', 'Engineering', 'Science',
                    'Literature', 'Mathematics', 'Social Sciences'
                )),
                resourceType TEXT NOT NULL DEFAULT 'Book',
                status TEXT NOT NULL DEFAULT 'Available' CHECK(status IN ('Available', 'Borrowed')),
                addedAt TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS borrowings (
                id TEXT PRIMARY KEY,
                studentId TEXT NOT NULL,
                bookId TEXT NOT NULL,
                issueDate TEXT NOT NULL,
                dueDate TEXT NOT NULL,
                returnDate TEXT,
                status TEXT NOT NULL CHECK(status IN ('Pending Approval', 'Active', 'Due Soon', 'Overdue', 'Returned', 'Rejected')),
                pickup_note TEXT DEFAULT '',
                pickup_status TEXT DEFAULT 'Collected',
                fine_amount REAL NOT NULL DEFAULT 0,
                renew_count INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (bookId) REFERENCES books(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                type TEXT NOT NULL CHECK(type IN ('info', 'warning', 'update')),
                tag TEXT NOT NULL DEFAULT 'Notice',
                image TEXT NOT NULL DEFAULT '',
                createdAt TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                userId TEXT NOT NULL,
                rememberMe INTEGER NOT NULL DEFAULT 0,
                expiresAt TEXT DEFAULT '',
                createdAt TEXT NOT NULL,
                FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS bookmarks (
                id TEXT PRIMARY KEY,
                userId TEXT NOT NULL,
                bookId TEXT NOT NULL,
                createdAt TEXT NOT NULL,
                UNIQUE(userId, bookId),
                FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (bookId) REFERENCES books(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(userId);

            CREATE TABLE IF NOT EXISTS book_requests (
                id TEXT PRIMARY KEY,
                userId TEXT NOT NULL,
                studentName TEXT NOT NULL,
                studentId TEXT DEFAULT '',
                bookTitle TEXT NOT NULL,
                author TEXT NOT NULL,
                category TEXT DEFAULT '',
                resourceType TEXT DEFAULT 'Book',
                isbnEdition TEXT DEFAULT '',
                notes TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Received' CHECK(status IN ('Received', 'Under Processing', 'Done', 'Fulfilled', 'Declined')),
                createdAt TEXT NOT NULL,
                FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_book_requests_user ON book_requests(userId);

            CREATE TABLE IF NOT EXISTS messages (
                id TEXT PRIMARY KEY,
                student_user_id TEXT NOT NULL,
                student_id_code TEXT DEFAULT '',
                sender_name TEXT NOT NULL,
                sender_role TEXT NOT NULL,
                category TEXT NOT NULL CHECK(category IN ('Borrowing', 'Due Date', 'Overdue Fine', 'Book Request', 'General')),
                subject TEXT NOT NULL,
                body TEXT NOT NULL,
                fine_amount REAL NOT NULL DEFAULT 0,
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_messages_student_user ON messages(student_user_id, is_read);

            CREATE TABLE IF NOT EXISTS contact_inquiries (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                student_id TEXT DEFAULT '',
                subject TEXT NOT NULL,
                message TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'Open',
                staff_note TEXT DEFAULT '',
                resolved_by TEXT DEFAULT '',
                resolved_at TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );
            """
        )

        # Safe migration for borrowings table (add 'Pending Approval'/'Rejected' + pickup_note/pickup_status/fine_amount)
        br_sql_row = conn.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='borrowings'"
        ).fetchone()
        if br_sql_row and "'Pending Approval'" not in (br_sql_row["sql"] or ""):
            conn.execute("PRAGMA foreign_keys = OFF;")
            conn.executescript(
                """
                CREATE TABLE borrowings_new (
                    id TEXT PRIMARY KEY,
                    studentId TEXT NOT NULL,
                    bookId TEXT NOT NULL,
                    issueDate TEXT NOT NULL,
                    dueDate TEXT NOT NULL,
                    returnDate TEXT,
                    status TEXT NOT NULL CHECK(status IN ('Pending Approval', 'Active', 'Due Soon', 'Overdue', 'Returned', 'Rejected')),
                    pickup_note TEXT DEFAULT '',
                    pickup_status TEXT DEFAULT 'Collected',
                    fine_amount REAL NOT NULL DEFAULT 0,
                    FOREIGN KEY (bookId) REFERENCES books(id) ON DELETE CASCADE
                );
                INSERT INTO borrowings_new (id, studentId, bookId, issueDate, dueDate, returnDate, status, pickup_note, pickup_status, fine_amount)
                SELECT id, studentId, bookId, issueDate, dueDate, returnDate, status, '', CASE WHEN status = 'Returned' THEN 'Collected' ELSE 'Ready for Library Pickup' END, 0
                FROM borrowings;
                DROP TABLE borrowings;
                ALTER TABLE borrowings_new RENAME TO borrowings;
                """
            )
            conn.execute("PRAGMA foreign_keys = ON;")
        else:
            br_cols = {r["name"] for r in conn.execute("PRAGMA table_info(borrowings)").fetchall()}
            if "pickup_note" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN pickup_note TEXT DEFAULT ''")
            if "pickup_status" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN pickup_status TEXT DEFAULT 'Collected'")
            if "fine_amount" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN fine_amount REAL NOT NULL DEFAULT 0")
            if "renew_count" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN renew_count INTEGER NOT NULL DEFAULT 0")
            if "requested_days" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN requested_days INTEGER DEFAULT 7")
            if "extended_reason" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN extended_reason TEXT DEFAULT ''")
            if "extra_fee" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN extra_fee INTEGER DEFAULT 0")
            if "overdue_notified" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN overdue_notified INTEGER DEFAULT 0")
            if "staff_return_verified" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN staff_return_verified INTEGER DEFAULT 0")
            if "staff_return_verified_by" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN staff_return_verified_by TEXT DEFAULT ''")
            if "staff_return_verified_at" not in br_cols:
                conn.execute("ALTER TABLE borrowings ADD COLUMN staff_return_verified_at TEXT DEFAULT ''")

        req_sql_row = conn.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='book_requests'"
        ).fetchone()
        req_cols = {r["name"] for r in conn.execute("PRAGMA table_info(book_requests)").fetchall()}
        if req_sql_row and ("'Received'" not in (req_sql_row["sql"] or "") or "'Fulfilled'" not in (req_sql_row["sql"] or "")):
            cat_expr = "COALESCE(category, '')" if "category" in req_cols else "''"
            type_expr = "COALESCE(resourceType, 'Book')" if "resourceType" in req_cols else "'Book'"
            conn.execute("PRAGMA foreign_keys = OFF;")
            conn.executescript(
                f"""
                CREATE TABLE book_requests_new (
                    id TEXT PRIMARY KEY,
                    userId TEXT NOT NULL,
                    studentName TEXT NOT NULL,
                    studentId TEXT DEFAULT '',
                    bookTitle TEXT NOT NULL,
                    author TEXT NOT NULL,
                    category TEXT DEFAULT '',
                    resourceType TEXT DEFAULT 'Book',
                    isbnEdition TEXT DEFAULT '',
                    notes TEXT DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'Received' CHECK(status IN ('Received', 'Under Processing', 'Done', 'Fulfilled', 'Declined')),
                    createdAt TEXT NOT NULL,
                    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
                );
                INSERT INTO book_requests_new (id, userId, studentName, studentId, bookTitle, author, category, resourceType, isbnEdition, notes, status, createdAt)
                SELECT id, userId, studentName, studentId, bookTitle, author, {cat_expr}, {type_expr}, isbnEdition, notes,
                    CASE status
                        WHEN 'Pending' THEN 'Received'
                        WHEN 'Approved' THEN 'Under Processing'
                        WHEN 'Fulfilled' THEN 'Fulfilled'
                        WHEN 'Done' THEN 'Done'
                        WHEN 'Declined' THEN 'Declined'
                        WHEN 'Under Processing' THEN 'Under Processing'
                        ELSE 'Received'
                    END,
                    createdAt
                FROM book_requests;
                DROP TABLE book_requests;
                ALTER TABLE book_requests_new RENAME TO book_requests;
                CREATE INDEX IF NOT EXISTS idx_book_requests_user ON book_requests(userId);
                """
            )
            conn.execute("PRAGMA foreign_keys = ON;")
        else:
            if "category" not in req_cols:
                conn.execute("ALTER TABLE book_requests ADD COLUMN category TEXT DEFAULT ''")
            if "resourceType" not in req_cols:
                conn.execute("ALTER TABLE book_requests ADD COLUMN resourceType TEXT DEFAULT 'Book'")

        # Safe migrations for users & sessions tables preserving existing data
        users_sql_row = conn.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='users'"
        ).fetchone()
        if users_sql_row and "'Pending'" not in (users_sql_row["sql"] or ""):
            conn.execute("PRAGMA foreign_keys = OFF;")
            conn.executescript(
                """
                CREATE TABLE users_new (
                    id TEXT PRIMARY KEY,
                    fullName TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    studentId TEXT UNIQUE,
                    username TEXT UNIQUE,
                    password TEXT NOT NULL,
                    role TEXT NOT NULL CHECK(role IN ('student', 'admin', 'staff')),
                    program TEXT DEFAULT '',
                    department TEXT DEFAULT '',
                    semester TEXT DEFAULT '',
                    status TEXT NOT NULL DEFAULT 'Active' CHECK(status IN ('Active', 'Inactive', 'Pending')),
                    otpCode TEXT DEFAULT '',
                    otpExpiresAt TEXT DEFAULT '',
                    createdAt TEXT NOT NULL
                );
                INSERT INTO users_new (id, fullName, email, studentId, username, password, role, program, department, semester, status, createdAt)
                SELECT id, fullName, email, studentId, username, password, role, program, department, semester, status, createdAt FROM users;
                DROP TABLE users;
                ALTER TABLE users_new RENAME TO users;
                """
            )
            conn.execute("PRAGMA foreign_keys = ON;")
        else:
            user_cols = {r["name"] for r in conn.execute("PRAGMA table_info(users)").fetchall()}
            if "otpCode" not in user_cols:
                conn.execute("ALTER TABLE users ADD COLUMN otpCode TEXT DEFAULT ''")
            if "otpExpiresAt" not in user_cols:
                conn.execute("ALTER TABLE users ADD COLUMN otpExpiresAt TEXT DEFAULT ''")

        # Safe additive migrations for student verification & duty-based staff columns (SQLite)
        user_cols = {r["name"] for r in conn.execute("PRAGMA table_info(users)").fetchall()}
        if "verification_status" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'Verified'")
        if "verified_by" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN verified_by TEXT DEFAULT ''")
        if "verified_at" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN verified_at TEXT DEFAULT ''")
        if "rejection_reason" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN rejection_reason TEXT DEFAULT ''")
        if "staff_duty" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN staff_duty TEXT DEFAULT ''")
        if "suspension_status" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN suspension_status TEXT DEFAULT 'Active'")
        if "suspension_type" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN suspension_type TEXT DEFAULT ''")
        if "suspension_reason" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN suspension_reason TEXT DEFAULT ''")
        if "suspended_by" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN suspended_by TEXT DEFAULT ''")
        if "suspended_at" not in user_cols:
            conn.execute("ALTER TABLE users ADD COLUMN suspended_at TEXT DEFAULT ''")

        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS violation_reports (
                id TEXT PRIMARY KEY,
                student_id TEXT NOT NULL,
                reported_by_id TEXT DEFAULT '',
                reported_by_name TEXT DEFAULT '',
                reason TEXT NOT NULL,
                details TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Pending Review' CHECK(status IN ('Pending Review', 'Suspended', 'Dismissed')),
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS suspension_appeals (
                id TEXT PRIMARY KEY,
                student_id TEXT NOT NULL,
                appeal_type TEXT NOT NULL CHECK(appeal_type IN ('overdue_clearance', 'violation_apology')),
                student_note TEXT DEFAULT '',
                file_name TEXT DEFAULT '',
                file_mime TEXT DEFAULT '',
                file_data_base64 TEXT DEFAULT '',
                staff_approved INTEGER NOT NULL DEFAULT 0,
                staff_approved_by TEXT DEFAULT '',
                staff_approved_at TEXT DEFAULT '',
                admin_status TEXT NOT NULL DEFAULT 'Pending' CHECK(admin_status IN ('Pending', 'Approved', 'Rejected')),
                admin_note TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );
            """
        )

        inq_cols = {r["name"] for r in conn.execute("PRAGMA table_info(contact_inquiries)").fetchall()}
        if "status" not in inq_cols:
            conn.execute("ALTER TABLE contact_inquiries ADD COLUMN status TEXT NOT NULL DEFAULT 'Open'")
        if "staff_note" not in inq_cols:
            conn.execute("ALTER TABLE contact_inquiries ADD COLUMN staff_note TEXT DEFAULT ''")
        if "resolved_by" not in inq_cols:
            conn.execute("ALTER TABLE contact_inquiries ADD COLUMN resolved_by TEXT DEFAULT ''")
        if "resolved_at" not in inq_cols:
            conn.execute("ALTER TABLE contact_inquiries ADD COLUMN resolved_at TEXT DEFAULT ''")

        conn.execute(
            """
            UPDATE users
            SET verification_status = CASE
                WHEN role = 'student' AND status = 'Pending' THEN 'Pending Verification'
                ELSE 'Verified'
            END
            WHERE verification_status IS NULL OR verification_status = ''
            """
        )

        session_cols = {r["name"] for r in conn.execute("PRAGMA table_info(sessions)").fetchall()}
        if "rememberMe" not in session_cols:
            conn.execute("ALTER TABLE sessions ADD COLUMN rememberMe INTEGER NOT NULL DEFAULT 0")
        if "expiresAt" not in session_cols:
            conn.execute("ALTER TABLE sessions ADD COLUMN expiresAt TEXT DEFAULT ''")

        # Safe migrations & performance indexes for existing databases
        book_cols = {r["name"] for r in conn.execute("PRAGMA table_info(books)").fetchall()}
        if "resourceType" not in book_cols:
            conn.execute("ALTER TABLE books ADD COLUMN resourceType TEXT NOT NULL DEFAULT 'Book'")
        books_sql_row = conn.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='books'"
        ).fetchone()
        if books_sql_row and "UNIQUE" in (books_sql_row["sql"] or "").upper():
            conn.execute("PRAGMA foreign_keys = OFF;")
            conn.executescript(
                """
                CREATE TABLE books_new (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    author TEXT NOT NULL,
                    isbn TEXT NOT NULL DEFAULT '',
                    category TEXT NOT NULL CHECK(category IN (
                        'Computer Science', 'Engineering', 'Science',
                        'Literature', 'Mathematics', 'Social Sciences'
                    )),
                    resourceType TEXT NOT NULL DEFAULT 'Book',
                    status TEXT NOT NULL DEFAULT 'Available' CHECK(status IN ('Available', 'Borrowed')),
                    addedAt TEXT NOT NULL
                );
                INSERT INTO books_new (id, title, author, isbn, category, resourceType, status, addedAt)
                SELECT id, title, author, isbn, category, resourceType, status, addedAt FROM books;
                DROP TABLE books;
                ALTER TABLE books_new RENAME TO books;
                """
            )
            conn.execute("PRAGMA foreign_keys = ON;")
        conn.executescript(
            """
            CREATE INDEX IF NOT EXISTS idx_books_cat_type ON books(category, resourceType);
            CREATE INDEX IF NOT EXISTS idx_books_status ON books(status);
            CREATE INDEX IF NOT EXISTS idx_books_added ON books(addedAt DESC, id DESC);
            CREATE INDEX IF NOT EXISTS idx_books_title ON books(title);
            """
        )

        notif_cols = {r["name"] for r in conn.execute("PRAGMA table_info(notifications)").fetchall()}
        if "tag" not in notif_cols:
            conn.execute("ALTER TABLE notifications ADD COLUMN tag TEXT NOT NULL DEFAULT 'Notice'")
        if "image" not in notif_cols:
            conn.execute("ALTER TABLE notifications ADD COLUMN image TEXT NOT NULL DEFAULT ''")

        msg_cols = {r["name"] for r in conn.execute("PRAGMA table_info(messages)").fetchall()}
        if msg_cols:
            if "student_id_code" not in msg_cols:
                conn.execute("ALTER TABLE messages ADD COLUMN student_id_code TEXT DEFAULT ''")
            if "fine_amount" not in msg_cols:
                conn.execute("ALTER TABLE messages ADD COLUMN fine_amount REAL NOT NULL DEFAULT 0")
            if "is_read" not in msg_cols:
                conn.execute("ALTER TABLE messages ADD COLUMN is_read INTEGER NOT NULL DEFAULT 0")
            if "created_at" not in msg_cols:
                conn.execute("ALTER TABLE messages ADD COLUMN created_at TEXT NOT NULL DEFAULT ''")

        # Seed users & synchronize exact 9 KIU students roster idempotently
        seeded_student_defs = [
            ("USR-1000", "Sakina Manzoor", "sakina.manzoor@kiu.edu.pk", "2025-KIU-BS0001", "BS Artificial Intelligence", "Computer Science & AI", "Semester 3", "Active", "2026-09-01"),
            ("USR-1001", "Samana Ulfat", "samana.ulfat@kiu.edu.pk", "2025-KIU-BS0002", "BS Artificial Intelligence", "Computer Science & AI", "Semester 3", "Active", "2026-09-02"),
            ("USR-1002", "Saqib Rahim", "saqib.rahim@kiu.edu.pk", "2025-KIU-BS0003", "BS Artificial Intelligence", "Computer Science & AI", "Semester 3", "Active", "2026-09-03"),
            ("USR-1003", "Uzma Sharif", "uzma.sharif@kiu.edu.pk", "2025-KIU-BS0004", "BS Artificial Intelligence", "Computer Science & AI", "Semester 3", "Active", "2026-09-04"),
            ("USR-1004", "Zeeshan Ali", "zeeshan.ali@kiu.edu.pk", "2025-KIU-BS0005", "BS Artificial Intelligence", "Computer Science & AI", "Semester 3", "Active", "2026-09-05"),
            ("USR-1005", "Zainab Noor", "zainab.noor@kiu.edu.pk", "2025-KIU-BS0006", "BS Software Engineering", "Computer Science & AI", "Semester 5", "Active", "2026-09-06"),
            ("USR-1006", "Shahida Murad", "shahida.murad@kiu.edu.pk", "2025-KIU-BS0007", "BS Mathematics", "Mathematics", "Semester 4", "Inactive", "2026-09-07"),
            ("USR-1007", "Zuneera Wali", "zuneera.wali@kiu.edu.pk", "2025-KIU-BS0008", "BS English Literature", "Literature & Humanities", "Semester 2", "Active", "2026-09-08"),
            ("USR-1008", "Ibadullah Khan", "ibadullah.khan@kiu.edu.pk", "2025-KIU-BS0009", "BE Civil Engineering", "Engineering", "Semester 6", "Inactive", "2026-09-09"),
        ]

        has_admin = conn.execute("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").fetchone()
        if not has_admin:
            conn.execute(
                """
                INSERT INTO users (id, fullName, email, studentId, username, password, role, program, department, semester, status, verification_status, staff_duty, createdAt)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Verified', 'Super Admin', ?)
                """,
                ("USR-2000", "Dr. Tariq Mehmood", "admin@kiu.edu.pk", None, "admin.kiu", _hash_password("Admin@123"), "admin", "Library Administration", "Central Library", "Staff", "Active", "2026-08-15"),
            )

        _seed_staff_accounts(conn)

        roster_synced = (
            conn.execute("SELECT 1 FROM users WHERE email = 'sakina.manzoor@kiu.edu.pk' AND studentId = '2025-KIU-BS0001'").fetchone()
            and conn.execute("SELECT 1 FROM users WHERE email = 'ibadullah.khan@kiu.edu.pk' AND studentId = '2025-KIU-BS0009' AND status = 'Inactive'").fetchone()
            and not conn.execute("SELECT 1 FROM users WHERE email = 'student@kiu.edu.pk'").fetchone()
        )
        if not roster_synced:
            # Preserve any bookmarks/book_requests from previous Zeeshan Ali account if migrating
            old_zeeshan = conn.execute(
                "SELECT id FROM users WHERE role = 'student' AND (email = 'xeeshanali@kiu.edu.pk' OR fullName = 'Zeeshan Ali') AND id != 'USR-1004'"
            ).fetchone()
            if old_zeeshan:
                old_zid = old_zeeshan["id"]
                conn.execute("DELETE FROM bookmarks WHERE userId = 'USR-1004'")
                conn.execute("UPDATE bookmarks SET userId = 'USR-1004' WHERE userId = ?", (old_zid,))
                conn.execute("UPDATE book_requests SET userId = 'USR-1004', studentId = '2025-KIU-BS0005', studentName = 'Zeeshan Ali' WHERE userId = ?", (old_zid,))

            # Remove all legacy/duplicate student rows (preserving admin & staff accounts)
            conn.execute("PRAGMA foreign_keys = OFF;")
            conn.execute("DELETE FROM sessions WHERE userId IN (SELECT id FROM users WHERE role = 'student')")
            conn.execute("DELETE FROM users WHERE role = 'student'")
            conn.execute("PRAGMA foreign_keys = ON;")

            pw_hash = _hash_password("Student@123")
            conn.executemany(
                """
                INSERT INTO users (id, fullName, email, studentId, username, password, role, program, department, semester, status, verification_status, createdAt)
                VALUES (?, ?, ?, ?, NULL, ?, 'student', ?, ?, ?, ?, 'Verified', ?)
                """,
                [
                    (uid, name, email, sid, pw_hash, prog, dept, sem, st, created)
                    for uid, name, email, sid, prog, dept, sem, st, created in seeded_student_defs
                ],
            )
            conn.execute("DELETE FROM bookmarks WHERE userId NOT IN (SELECT id FROM users)")
            conn.execute("DELETE FROM book_requests WHERE userId NOT IN (SELECT id FROM users)")

        # Safely seed full 780-item A-Z catalog + 300 real books + 28 programming CS books (1,108 total) preserving user-added rows
        current_book_count = conn.execute("SELECT COUNT(*) FROM books").fetchone()[0]
        if current_book_count < 1108:
            existing_book_ids = {r["id"] for r in conn.execute("SELECT id FROM books").fetchall()}
            existing_isbns = {r["isbn"] for r in conn.execute("SELECT isbn FROM books").fetchall()}
            existing_titles_by_cat = {
                (r["category"], r["resourceType"], r["title"].strip().lower())
                for r in conn.execute("SELECT category, resourceType, title FROM books").fetchall()
                if r["title"]
            }
            existing_slots = {
                (r["category"], r["resourceType"], r["title"].strip()[0].upper())
                for r in conn.execute("SELECT category, resourceType, title FROM books").fetchall()
                if r["title"] and r["title"].strip()
            }

            to_insert = []
            for row in _build_full_catalog_780():
                book_id, title, author, isbn, category, resource_type, status, added_at = row
                slot = (category, resource_type, title.strip()[0].upper())
                if book_id in existing_book_ids or isbn in existing_isbns or slot in existing_slots:
                    continue
                existing_book_ids.add(book_id)
                existing_isbns.add(isbn)
                existing_slots.add(slot)
                existing_titles_by_cat.add((category, resource_type, title.strip().lower()))
                to_insert.append(row)

            for row in _build_extra_300_books() + _build_programming_cs_books():
                book_id, title, author, isbn, category, resource_type, status, added_at = row
                title_key = (category, resource_type, title.strip().lower())
                if book_id in existing_book_ids or isbn in existing_isbns or title_key in existing_titles_by_cat:
                    continue
                existing_book_ids.add(book_id)
                existing_isbns.add(isbn)
                existing_titles_by_cat.add(title_key)
                to_insert.append(row)

            if to_insert:
                conn.executemany(
                    """
                    INSERT INTO books (id, title, author, isbn, category, resourceType, status, addedAt)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    to_insert,
                )

        if conn.execute("SELECT COUNT(*) FROM books").fetchone()[0] < 2000:
            existing_ids = {r["id"] for r in conn.execute("SELECT id FROM books").fetchall()}
            existing_isbns = {
                r["isbn"] for r in conn.execute("SELECT isbn FROM books WHERE COALESCE(isbn, '') != ''").fetchall()
            }
            expanded_insert = []
            for row in _build_expanded_catalog_1002():
                if row[0] in existing_ids or (row[3] and row[3] in existing_isbns):
                    continue
                existing_ids.add(row[0])
                if row[3]:
                    existing_isbns.add(row[3])
                expanded_insert.append(row)
            if expanded_insert:
                conn.executemany(
                    """
                    INSERT INTO books (id, title, author, isbn, category, resourceType, status, addedAt)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    expanded_insert,
                )

        # Sync realistic subject-matched borrowings & re-link messages/books when student roster was updated
        if not roster_synced:
            conn.execute("DELETE FROM borrowings")
            synced_borrowings = [
                ("BR-1021", "2025-KIU-BS0001", "BK-1003", "2026-10-20", "2026-11-03", "2026-11-01", "Returned", "", "Collected", 0),
                ("BR-1022", "2025-KIU-BS0002", "BK-1001", "2026-11-02", "2026-11-16", None, "Overdue", "", "Collected", 0),
                ("BR-1023", "2025-KIU-BS0001", "BK-1002", "2026-11-16", "2026-11-30", None, "Due Soon", "", "Collected", 0),
                ("BR-1024", "2025-KIU-BS0003", "BK-1029", "2026-11-28", "2026-12-12", None, "Pending Approval", "Morning pickup at Central Circulation Desk", "Online Request", 0),
                ("BR-1025", "2025-KIU-BS0003", "BK-2106", "2026-10-25", "2026-11-08", "2026-11-07", "Returned", "", "Collected", 0),
                ("BR-1026", "2025-KIU-BS0005", "BK-2104", "2026-11-15", "2026-11-30", None, "Due Soon", "", "Collected", 0),
                ("BR-1027", "2025-KIU-BS0006", "BK-2105", "2026-11-04", "2026-11-18", None, "Overdue", "", "Collected", 0),
                ("BR-1028", "2025-KIU-BS0004", "BK-1004", "2026-11-22", "2026-12-06", None, "Active", "", "Collected", 0),
                ("BR-1029", "2025-KIU-BS0007", "BK-1005", "2026-10-12", "2026-10-26", "2026-10-25", "Returned", "", "Collected", 0),
                ("BR-1030", "2025-KIU-BS0006", "BK-2108", "2026-11-01", "2026-11-15", "2026-11-14", "Returned", "", "Collected", 0),
                ("BR-1031", "2025-KIU-BS0005", "BK-1030", "2026-11-23", "2026-12-07", None, "Active", "", "Online Request", 0),
                ("BR-1032", "2025-KIU-BS0008", "BK-1023", "2026-11-21", "2026-12-05", None, "Active", "", "Collected", 0),
                ("BR-1033", "2025-KIU-BS0008", "BK-1010", "2026-10-18", "2026-11-01", "2026-10-31", "Returned", "", "Collected", 0),
                ("BR-1034", "2025-KIU-BS0009", "BK-1007", "2026-10-10", "2026-10-24", "2026-10-23", "Returned", "", "Collected", 0),
            ]
            conn.executemany(
                """
                INSERT INTO borrowings (id, studentId, bookId, issueDate, dueDate, returnDate, status, pickup_note, pickup_status, fine_amount)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                synced_borrowings,
            )

            # Flip all books to Available first, then mark only active non-pending loans as Borrowed
            conn.execute("UPDATE books SET status = 'Available'")
            conn.execute(
                """
                UPDATE books SET status = 'Borrowed'
                WHERE id IN (
                    SELECT bookId FROM borrowings WHERE status IN ('Active', 'Due Soon', 'Overdue')
                )
                """
            )

            # Cleanly re-link messages to the valid 9-student roster (zero orphan IDs)
            conn.execute("DELETE FROM messages")
            seeded_msgs = [
                (
                    "MSG-1001",
                    "USR-1004",
                    "2025-KIU-BS0005",
                    "Dr. Tariq Mehmood",
                    "Admin",
                    "Borrowing",
                    "Online Book Borrowing Confirmed: Blockchain & Distributed Ledgers",
                    "Your online booking BR-1031 for Blockchain & Distributed Ledgers — Textbook & Reference is ready at the Circulation Desk. Due date: 2026-12-07.",
                    0,
                    0,
                    "2026-11-23 10:30:00",
                ),
                (
                    "MSG-1002",
                    "USR-1001",
                    "2025-KIU-BS0002",
                    "Dr. Tariq Mehmood",
                    "Admin",
                    "Overdue Fine",
                    "Overdue Notice & Fine Assessment: Introduction to Algorithms",
                    "Reminder: Introduction to Algorithms (BR-1022) was due on 2026-11-16. Please return the copy to KIU Central Library (Rs. 50/day fine applies).",
                    650,
                    0,
                    "2026-11-28 09:15:00",
                ),
                (
                    "MSG-1003",
                    "USR-1005",
                    "2025-KIU-BS0006",
                    "Dr. Tariq Mehmood",
                    "Admin",
                    "Overdue Fine",
                    "Overdue Notice & Fine Assessment: Head First Design Patterns",
                    "Your borrowed copy of Head First Design Patterns (BR-1027) is past due (2026-11-18). Please return promptly to settle accrued overdue fines.",
                    550,
                    0,
                    "2026-11-28 09:20:00",
                ),
                (
                    "MSG-1004",
                    "USR-1000",
                    "2025-KIU-BS0001",
                    "Aleem Khan",
                    "Staff",
                    "Due Date",
                    "Upcoming Return Reminder: Database Management Systems",
                    "Friendly notice: Database Management Systems (BR-1023) is due on 2026-11-30. Renew or return on time to avoid Rs. 50/day late fees.",
                    0,
                    0,
                    "2026-11-28 11:00:00",
                ),
                (
                    "MSG-1005",
                    "USR-1004",
                    "2025-KIU-BS0005",
                    "Aleem Khan",
                    "Staff",
                    "Book Request",
                    "Book Request Received: Multimedia Techniques",
                    "We have received your acquisition request REQ-2610A13F for Multimedia Techniques. Track updates in My Book Requests.",
                    0,
                    1,
                    "2026-11-27 14:20:00",
                ),
            ]
            conn.executemany(
                """
                INSERT INTO messages (id, student_user_id, student_id_code, sender_name, sender_role, category, subject, body, fine_amount, is_read, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                seeded_msgs,
            )
        else:
            # Ensure even existing DBs keep 100% consistent Available/Borrowed status if no active loans remain for Inactive students
            borrowing_count = conn.execute("SELECT COUNT(*) FROM borrowings").fetchone()[0]
            if borrowing_count < 8:
                existing_br_ids = {r["id"] for r in conn.execute("SELECT id FROM borrowings").fetchall()}
                seed_borrowings = [
                    ("BR-1021", "2025-KIU-BS0001", "BK-1003", "2026-10-20", "2026-11-03", "2026-11-01", "Returned"),
                    ("BR-1022", "2025-KIU-BS0002", "BK-1001", "2026-11-02", "2026-11-16", None, "Overdue"),
                    ("BR-1023", "2025-KIU-BS0001", "BK-1002", "2026-11-16", "2026-11-30", None, "Due Soon"),
                    ("BR-1024", "2025-KIU-BS0004", "BK-1004", "2026-11-22", "2026-12-06", None, "Active"),
                    ("BR-1025", "2025-KIU-BS0003", "BK-2106", "2026-10-25", "2026-11-08", "2026-11-07", "Returned"),
                    ("BR-1026", "2025-KIU-BS0005", "BK-2104", "2026-11-15", "2026-11-30", None, "Due Soon"),
                    ("BR-1027", "2025-KIU-BS0006", "BK-2105", "2026-11-04", "2026-11-18", None, "Overdue"),
                    ("BR-1028", "2025-KIU-BS0008", "BK-1023", "2026-11-21", "2026-12-05", None, "Active"),
                ]
                inserted_brs = [row for row in seed_borrowings if row[0] not in existing_br_ids]
                if inserted_brs:
                    conn.executemany(
                        "INSERT INTO borrowings (id, studentId, bookId, issueDate, dueDate, returnDate, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
                        inserted_brs,
                    )

        # Safely insert any missing seed notifications even if kiu_library.db already existed
        existing_notifs = {
            r["id"]: dict(r)
            for r in conn.execute("SELECT id, title, tag, image FROM notifications").fetchall()
        }
        existing_notif_titles = {
            (r["title"] or "").strip().lower()
            for r in existing_notifs.values()
        }
        for ntf_id, title, message, notif_type, tag, created_at, image in SEED_NOTIFICATIONS:
            if ntf_id not in existing_notifs and title.strip().lower() not in existing_notif_titles:
                conn.execute(
                    """
                    INSERT INTO notifications (id, title, message, type, tag, image, createdAt)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                    """,
                    (ntf_id, title, message, notif_type, tag, image, created_at),
                )
                existing_notif_titles.add(title.strip().lower())
            elif ntf_id in existing_notifs:
                updates = {}
                existing_img = (existing_notifs[ntf_id].get("image") or "").strip()
                if not existing_img or existing_img.startswith("http") or existing_img.startswith("/images/library/"):
                    updates["image"] = image
                if ntf_id in ("NTF-102", "NTF-106", "NTF-107", "NTF-108") and existing_notifs[ntf_id].get("tag") != tag:
                    updates["tag"] = tag
                if updates:
                    set_clause = ", ".join(f"{k} = ?" for k in updates)
                    conn.execute(
                        f"UPDATE notifications SET {set_clause} WHERE id = ?",
                        [*updates.values(), ntf_id],
                    )

        conn.execute("UPDATE notifications SET tag = 'Library Hours' WHERE type = 'info' AND (tag IS NULL OR tag = '')")
        conn.execute("UPDATE notifications SET tag = 'New Arrival' WHERE type = 'update' AND (tag IS NULL OR tag = '')")
        conn.execute(
            "UPDATE notifications SET message = REPLACE(message, 'Inter-Library Loan', 'Inter-Library Sharing') WHERE message LIKE ?",
            ("%Inter-Library Loan%",),
        )
        conn.execute(
            "UPDATE notifications SET title = REPLACE(title, 'Inter-Library Loan', 'Inter-Library Sharing') WHERE title LIKE ?",
            ("%Inter-Library Loan%",),
        )
        conn.execute(
            "UPDATE users SET suspension_reason = REPLACE(suspension_reason, 'Overdue loan', 'Overdue book') WHERE suspension_reason LIKE ?",
            ("%Overdue loan%",),
        )
        conn.execute(
            """
            UPDATE messages
            SET body = REPLACE(
                REPLACE(
                    REPLACE(
                        REPLACE(
                            REPLACE(body, '(Loan ID:', '(Borrowing ID:'),
                            'Loan Duration:',
                            'Borrowing Duration:'
                        ),
                        'Overdue loan',
                        'Overdue book'
                    ),
                    'Extended Loan Fee',
                    'Extended Borrowing Fee'
                ),
                'Extended Loan',
                'Extended Borrowing'
            )
            WHERE body LIKE ? OR body LIKE ?
            """,
            ("%Loan%", "%loan%"),
        )
        conn.execute(
            """
            UPDATE messages
            SET subject = REPLACE(REPLACE(subject, 'Extended Loan', 'Extended Borrowing'), 'Loan', 'Borrowing')
            WHERE subject LIKE ?
            """,
            ("%Loan%",),
        )


# --- Stats ---

def get_stats() -> dict[str, Any]:
    with get_connection() as conn:
        total_books = conn.execute("SELECT COUNT(*) FROM books").fetchone()[0]
        available_books = conn.execute("SELECT COUNT(*) FROM books WHERE status = 'Available'").fetchone()[0]
        borrowed_books = conn.execute("SELECT COUNT(*) FROM books WHERE status = 'Borrowed'").fetchone()[0]
        registered_students = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'student'").fetchone()[0]
        active_borrowings = conn.execute(
            "SELECT COUNT(*) FROM borrowings WHERE status IN ('Active', 'Due Soon', 'Overdue')"
        ).fetchone()[0]
        overdue_books = conn.execute("SELECT COUNT(*) FROM borrowings WHERE status = 'Overdue'").fetchone()[0]

        cat_rows = conn.execute("SELECT category, COUNT(*) as count FROM books GROUP BY category").fetchall()
        category_counts = {c: 0 for c in CATEGORIES}
        for row in cat_rows:
            category_counts[row["category"]] = row["count"]

        type_rows = conn.execute("SELECT resourceType, COUNT(*) as count FROM books GROUP BY resourceType").fetchall()
        type_counts = {t: 0 for t in RESOURCE_TYPES}
        for row in type_rows:
            type_counts[row["resourceType"]] = row["count"]

        return {
            "totalBooks": total_books,
            "availableBooks": available_books,
            "borrowedBooks": borrowed_books,
            "registeredStudents": registered_students,
            "activeBorrowings": active_borrowings,
            "overdueBooks": overdue_books,
            "categoryCounts": category_counts,
            "typeCounts": type_counts,
        }


# --- Auth ---

def _sign_session_token(user_id: str, remember_me: bool = False) -> tuple[str, str]:
    days = 30 if remember_me else 1
    expires_dt = datetime.now(timezone.utc) + timedelta(days=days)
    payload_obj = {
        "uid": user_id,
        "exp": int(expires_dt.timestamp()),
        "jti": secrets.token_hex(8),
    }
    raw_json = json.dumps(payload_obj, separators=(",", ":"), sort_keys=True).encode("utf-8")
    b64_payload = base64.urlsafe_b64encode(raw_json).decode("ascii").rstrip("=")
    sig = hmac.new(SESSION_SECRET, b64_payload.encode("ascii"), hashlib.sha256).hexdigest()
    return f"kiu1.{b64_payload}.{sig}", _utc_iso(expires_dt)


def _decode_signed_token(token: str) -> dict[str, Any] | None:
    if not token or not token.startswith("kiu1."):
        return None
    parts = token.split(".", 2)
    if len(parts) != 3:
        return None
    _, b64_payload, sig = parts
    expected_sig = hmac.new(SESSION_SECRET, b64_payload.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected_sig):
        return None
    try:
        padded = b64_payload + "=" * (-len(b64_payload) % 4)
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")).decode("utf-8"))
        if int(payload.get("exp") or 0) < int(datetime.now(timezone.utc).timestamp()):
            return None
        return payload
    except (ValueError, TypeError, json.JSONDecodeError):
        return None


def _create_session(conn: sqlite3.Connection, user_id: str, remember_me: bool = False) -> str:
    token, expires_at = _sign_session_token(user_id, remember_me=remember_me)
    conn.execute(
        "INSERT INTO sessions (token, userId, rememberMe, expiresAt, createdAt) VALUES (?, ?, ?, ?, ?)",
        (token, user_id, 1 if remember_me else 0, expires_at, _utc_today()),
    )
    return token


def authenticate_user(
    identifier: str,
    password: str,
    remember_me: bool = False,
) -> tuple[dict[str, Any] | None, str | None]:
    ident = identifier.strip().lower()
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT * FROM users
            WHERE lower(email) = ? OR lower(COALESCE(username, '')) = ? OR lower(COALESCE(studentId, '')) = ?
            """,
            (ident, ident, ident),
        ).fetchone()
        if not row or not verify_password(password, row["password"]):
            return None, None
        sanitized = sanitize_user(row)
        if row["role"] == "student":
            ver_status = str(row["verification_status"] or "Verified").strip()
            if ver_status == "Pending Verification":
                if str(row["otpCode"] or "").strip():
                    return sanitized, "EMAIL_OTP_PENDING"
                return sanitized, "PENDING_ADMIN_VERIFICATION"
            if ver_status == "Rejected":
                return sanitized, "VERIFICATION_REJECTED"
            if row["status"] == "Pending":
                return sanitized, "PENDING_ADMIN_VERIFICATION"
        if row["status"] != "Active":
            return sanitized, "INACTIVE"
        token = _create_session(conn, row["id"], remember_me=remember_me)
        return sanitized, token


def register_student(payload: dict[str, Any]) -> tuple[dict[str, Any], str]:
    full_name = str(payload.get("fullName", "")).strip()
    email = str(payload.get("email", "")).strip().lower()
    student_id = str(payload.get("studentId", "")).strip()
    program = str(payload.get("program", "")).strip()
    department = str(payload.get("department", "")).strip()
    semester = str(payload.get("semester", "")).strip()
    password = str(payload.get("password", ""))

    if not full_name or not email or not str(payload.get("studentId", "")).strip() or not program or not department or not semester:
        raise ValueError("Please complete all required student registration fields.")
    student_id = normalize_student_id(payload.get("studentId"))
    if not _is_valid_university_email(email):
        raise ValueError("Please use a valid university email address (@kiu.edu.pk).")
    pw_err = _validate_password_strength(password)
    if pw_err:
        raise ValueError(pw_err)

    with get_connection() as conn:
        if conn.execute("SELECT 1 FROM users WHERE lower(email) = ?", (email,)).fetchone():
            raise ValueError("This university email is already associated with an account.")
        if conn.execute("SELECT 1 FROM users WHERE lower(COALESCE(studentId, '')) = ?", (student_id.lower(),)).fetchone():
            raise ValueError("This student ID is already associated with an account.")

        new_id = _next_id(conn, "users", "USR-", 1009)
        otp_code = f"{secrets.randbelow(1_000_000):06d}"
        otp_expires = _utc_iso(datetime.now(timezone.utc) + timedelta(minutes=15))
        conn.execute(
            """
            INSERT INTO users (
                id, fullName, email, studentId, username, password, role,
                program, department, semester, status, otpCode, otpExpiresAt,
                verification_status, verified_by, verified_at, rejection_reason, staff_duty, createdAt
            )
            VALUES (?, ?, ?, ?, ?, ?, 'student', ?, ?, ?, 'Pending', ?, ?, 'Pending Verification', '', '', '', '', ?)
            """,
            (
                new_id,
                full_name,
                email,
                student_id,
                None,
                _hash_password(password),
                program,
                department,
                semester,
                otp_code,
                otp_expires,
                _utc_today(),
            ),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (new_id,)).fetchone()
        return sanitize_user(row), otp_code  # type: ignore[return-value]


def verify_student_otp(
    email_or_sid: str,
    code: str,
    remember_me: bool = False,
) -> tuple[dict[str, Any], str | None]:
    ident = email_or_sid.strip().lower()
    clean_code = code.strip()
    if not ident or len(clean_code) != 6 or not clean_code.isdigit():
        raise ValueError("Please enter the 6-digit verification code.")

    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT * FROM users
            WHERE role = 'student' AND (lower(email) = ? OR lower(COALESCE(studentId, '')) = ?)
            """,
            (ident, ident),
        ).fetchone()
        if not row:
            raise ValueError("Student account not found.")
        ver_status = str(row["verification_status"] or "Verified").strip()
        if row["status"] == "Active" and ver_status == "Verified":
            token = _create_session(conn, row["id"], remember_me=remember_me)
            return sanitize_user(row), token  # type: ignore[return-value]

        stored_code = str(row["otpCode"] or "")
        if not stored_code and ver_status == "Pending Verification":
            return sanitize_user(row), None  # type: ignore[return-value]
        expires_at = str(row["otpExpiresAt"] or "")
        if not stored_code or not hmac.compare_digest(clean_code, stored_code):
            raise ValueError("Invalid verification code. Please check the 6-digit code and try again.")
        if expires_at and expires_at < _utc_iso():
            raise ValueError("Verification code expired. Please request a new code.")

        conn.execute(
            """
            UPDATE users
            SET otpCode = '', otpExpiresAt = '', status = 'Pending', verification_status = 'Pending Verification'
            WHERE id = ?
            """,
            (row["id"],),
        )
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone()
        return sanitize_user(updated), None  # type: ignore[return-value]


def resend_student_otp(email_or_sid: str) -> str:
    ident = email_or_sid.strip().lower()
    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT * FROM users
            WHERE role = 'student' AND (lower(email) = ? OR lower(COALESCE(studentId, '')) = ?)
            """,
            (ident, ident),
        ).fetchone()
        if not row:
            raise ValueError("Student account not found.")
        ver_status = str(row["verification_status"] or "Verified").strip()
        if row["status"] == "Active" and ver_status == "Verified":
            raise ValueError("This account is already verified and active.")
        if not str(row["otpCode"] or "").strip() and ver_status == "Pending Verification":
            raise ValueError("Email already confirmed. Your registration is currently awaiting verification by KIU Library Administration.")
        otp_code = f"{secrets.randbelow(1_000_000):06d}"
        otp_expires = _utc_iso(datetime.now(timezone.utc) + timedelta(minutes=15))
        conn.execute(
            "UPDATE users SET otpCode = ?, otpExpiresAt = ? WHERE id = ?",
            (otp_code, otp_expires, row["id"]),
        )
        return otp_code


def register_staff(payload: dict[str, Any]) -> dict[str, Any]:
    full_name = str(payload.get("fullName", "")).strip()
    username = str(payload.get("username", "")).strip()
    email = str(payload.get("email", "")).strip().lower()
    role_raw = str(payload.get("role", "")).strip().lower()
    duty_raw = str(payload.get("staffDuty") or payload.get("staff_duty") or "").strip()
    staff_code = str(payload.get("staffCode", "")).strip()
    password = str(payload.get("password", ""))

    role_map = {"administrator": "admin", "admin": "admin", "library staff": "staff", "staff": "staff"}
    role = role_map.get(role_raw)
    if not full_name or not username or not email:
        raise ValueError("Full name, username, and institutional email are required.")
    if not _is_valid_university_email(email):
        raise ValueError("Please enter a valid @kiu.edu.pk institutional email address.")
    if not role:
        raise ValueError("Please select a valid role (Administrator or Library Staff).")
    if role == "admin":
        staff_duty = "Super Admin"
        section_program = "Library Administration"
    else:
        if duty_raw not in VALID_STAFF_DUTIES:
            raise ValueError(
                "Please select a valid Library Section / Duty: Circulation Desk, Technical & Cataloging, or Reference & Student Support."
            )
        staff_duty = duty_raw
        section_program = f"{staff_duty} Section"

    if staff_code.upper() != STAFF_AUTH_CODE:
        raise ValueError("Invalid Staff Authorization Code. Please verify with KIU Library Administration.")
    pw_err = _validate_password_strength(password)
    if pw_err:
        raise ValueError(pw_err)

    with get_connection() as conn:
        if conn.execute("SELECT 1 FROM users WHERE lower(email) = ?", (email,)).fetchone():
            raise ValueError("This institutional email is already registered.")
        if conn.execute("SELECT 1 FROM users WHERE lower(COALESCE(username, '')) = ?", (username.lower(),)).fetchone():
            raise ValueError("This username is already taken.")

        new_id = _next_id(conn, "users", "USR-", 2004)
        conn.execute(
            """
            INSERT INTO users (
                id, fullName, email, studentId, username, password, role,
                program, department, semester, status, otpCode, otpExpiresAt,
                verification_status, verified_by, verified_at, rejection_reason, staff_duty, createdAt
            )
            VALUES (?, ?, ?, NULL, ?, ?, ?, ?, 'Central Library', 'Staff', 'Active', '', '', 'Verified', 'Staff Authorization Code', ?, '', ?, ?)
            """,
            (new_id, full_name, email, username, _hash_password(password), role, section_program, _utc_today(), staff_duty, _utc_today()),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (new_id,)).fetchone()
        return sanitize_user(row)  # type: ignore[return-value]


def reset_user_password(identifier: str, new_password: str, portal: str = "") -> dict[str, Any]:
    ident = identifier.strip().lower()
    if not ident:
        raise ValueError("Please enter your email, username, or Student ID.")
    pw_err = _validate_password_strength(new_password)
    if pw_err:
        raise ValueError(pw_err)

    with get_connection() as conn:
        row = conn.execute(
            """
            SELECT * FROM users
            WHERE lower(email) = ? OR lower(COALESCE(username, '')) = ? OR lower(COALESCE(studentId, '')) = ?
            """,
            (ident, ident, ident),
        ).fetchone()
        if not row:
            raise ValueError("No account found matching that email, username, or Student ID.")
        if portal == "admin" and row["role"] not in ("admin", "staff"):
            raise ValueError("That account is a student account. Please reset it from the Student Login page.")
        if portal == "student" and row["role"] != "student":
            raise ValueError("Staff passwords must be reset from the Admin Portal.")

        conn.execute("UPDATE users SET password = ? WHERE id = ?", (_hash_password(new_password), row["id"]))
        conn.execute("DELETE FROM sessions WHERE userId = ?", (row["id"],))
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (row["id"],)).fetchone()
        return sanitize_user(updated)  # type: ignore[return-value]


def get_user_by_token(token: str) -> dict[str, Any] | None:
    if not token:
        return None

    decoded = _decode_signed_token(token)
    with get_connection() as conn:
        if decoded:
            uid = str(decoded.get("uid") or "")
            if not uid:
                return None
            if not IS_VERCEL:
                sess = conn.execute("SELECT expiresAt FROM sessions WHERE token = ?", (token,)).fetchone()
                if not sess:
                    return None
                expires_at = str(sess["expiresAt"] or "")
                if expires_at and expires_at < _utc_iso():
                    conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                    return None
            user_row = conn.execute(
                "SELECT * FROM users WHERE id = ? AND status = 'Active' AND COALESCE(verification_status, 'Verified') = 'Verified'",
                (uid,),
            ).fetchone()
            return sanitize_user(user_row)

        row = conn.execute(
            """
            SELECT u.*, s.expiresAt AS sessionExpiresAt FROM sessions s
            JOIN users u ON s.userId = u.id
            WHERE s.token = ? AND u.status = 'Active' AND COALESCE(u.verification_status, 'Verified') = 'Verified'
            """,
            (token,),
        ).fetchone()
        if not row:
            return None
        expires_at = str(row["sessionExpiresAt"] or "")
        if expires_at and expires_at < _utc_iso():
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
            return None
        data = sanitize_user(row)
        if data:
            data.pop("sessionExpiresAt", None)
        return data


def logout_token(token: str) -> None:
    if not token:
        return
    with get_connection() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))


# --- Users CRUD ---

def list_users(role: str | None = None, query: str | None = None, status: str | None = None) -> list[dict[str, Any]]:
    sql = "SELECT * FROM users WHERE 1=1"
    params: list[Any] = []
    if role:
        sql += " AND role = ?"
        params.append(role)
    if status:
        sql += " AND status = ?"
        params.append(status)
    if query:
        like = f"%{query.strip()}%"
        sql += " AND (fullName LIKE ? OR email LIKE ? OR COALESCE(studentId, '') LIKE ? OR COALESCE(username, '') LIKE ? OR department LIKE ?)"
        params.extend([like, like, like, like, like])
    sql += " ORDER BY createdAt DESC, id DESC"
    with get_connection() as conn:
        return [sanitize_user(r) for r in conn.execute(sql, params).fetchall()]  # type: ignore[misc]


def get_user(user_id: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return sanitize_user(row)


def create_user(payload: dict[str, Any]) -> dict[str, Any]:
    role = payload.get("role", "student")
    if role not in ("student", "admin", "staff"):
        raise ValueError("Invalid role")
    full_name = str(payload.get("fullName", "")).strip()
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", "")).strip()
    if not full_name or not email or not password:
        raise ValueError("fullName, email, and password are required")

    student_id = str(payload.get("studentId") or "").strip() or None
    username = str(payload.get("username") or "").strip() or None
    if role == "student":
        if not student_id:
            raise ValueError("studentId is required for student accounts")
        student_id = normalize_student_id(student_id)
    if role in ("admin", "staff") and not username:
        username = email.split("@")[0]

    with get_connection() as conn:
        new_id = _next_id(conn, "users", "USR-", 1009 if role == "student" else 2004)
        created_at = payload.get("createdAt") or _utc_today()
        status = payload.get("status") or "Active"
        ver_status = payload.get("verification_status") or ("Pending Verification" if status == "Pending" else "Verified")
        staff_duty = payload.get("staff_duty") or ("Super Admin" if role == "admin" else ("Circulation Desk" if role == "staff" else ""))
        conn.execute(
            """
            INSERT INTO users (id, fullName, email, studentId, username, password, role, program, department, semester, status, verification_status, staff_duty, createdAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                new_id,
                full_name,
                email,
                student_id,
                username,
                _hash_password(password),
                role,
                str(payload.get("program", "")).strip(),
                str(payload.get("department", "")).strip(),
                str(payload.get("semester", "")).strip(),
                status,
                ver_status,
                staff_duty,
                created_at,
            ),
        )
        return sanitize_user(conn.execute("SELECT * FROM users WHERE id = ?", (new_id,)).fetchone())  # type: ignore[return-value]


def update_user(user_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
    allowed = ("fullName", "email", "studentId", "username", "role", "program", "department", "semester", "status", "staff_duty", "verification_status")
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not existing:
            return None
        old_sid = str(existing["studentId"] or "").strip()
        target_role = str(payload.get("role") or existing["role"]).strip()

        updates: list[str] = []
        params: list[Any] = []
        new_sid: str | None = None
        for field in allowed:
            if field in payload:
                val = payload[field]
                if field == "email" and isinstance(val, str):
                    val = val.strip().lower()
                elif field == "studentId" and target_role == "student":
                    val = normalize_student_id(val)
                    new_sid = val
                updates.append(f"{field} = ?")
                params.append(val)
        if payload.get("password"):
            updates.append("password = ?")
            params.append(_hash_password(str(payload["password"])))
        if not updates:
            return sanitize_user(existing)
        params.append(user_id)
        conn.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = ?", params)
        if new_sid and old_sid and new_sid != old_sid:
            conn.execute("UPDATE borrowings SET studentId = ? WHERE studentId = ?", (new_sid, old_sid))
            conn.execute("UPDATE book_requests SET studentId = ? WHERE studentId = ?", (new_sid, old_sid))
        return sanitize_user(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())


def delete_user(user_id: str) -> bool:
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
        return cur.rowcount > 0


# --- Books CRUD ---

def _build_books_where(
    query: str | None = None,
    category: str | None = None,
    resource_type: str | None = None,
    status: str | None = None,
) -> tuple[str, list[Any]]:
    where = " WHERE 1=1"
    params: list[Any] = []
    q_clean = (query or "").strip()
    cat_clean = (category or "").strip()
    type_clean = (resource_type or "").strip()
    status_clean = (status or "").strip()

    if q_clean:
        like = f"%{q_clean}%"
        where += " AND (LOWER(title) LIKE LOWER(?) OR LOWER(author) LIKE LOWER(?) OR LOWER(isbn) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?) OR LOWER(resourceType) LIKE LOWER(?))"
        params.extend([like, like, like, like, like])
    if cat_clean:
        where += " AND LOWER(TRIM(category)) = LOWER(?)"
        params.append(cat_clean)
    if type_clean:
        where += " AND LOWER(TRIM(resourceType)) = LOWER(?)"
        params.append(type_clean)
    if status_clean:
        status_lower = status_clean.lower()
        if status_lower in ("available_physical", "available (physical books)"):
            where += " AND LOWER(TRIM(resourceType)) = 'book' AND LOWER(TRIM(status)) = 'available'"
        elif status_lower in ("borrowed_physical", "borrowed (physical books)"):
            where += " AND LOWER(TRIM(resourceType)) = 'book' AND LOWER(TRIM(status)) = 'borrowed'"
        elif status_lower in ("digital", "downloadable", "downloadable (digital)"):
            where += " AND LOWER(TRIM(resourceType)) IN ('e-book', 'notes', 'papers', 'research')"
        else:
            where += " AND LOWER(TRIM(status)) = LOWER(?)"
            params.append(status_clean)
    return where, params


def list_books(
    query: str | None = None,
    category: str | None = None,
    resource_type: str | None = None,
    status: str | None = None,
    sort: str | None = None,
    limit: int | None = None,
    offset: int = 0,
) -> list[dict[str, Any]]:
    where, params = _build_books_where(query, category, resource_type, status)
    sql = f"SELECT * FROM books{where}"

    if sort == "title_asc":
        sql += " ORDER BY LOWER(title) ASC, id ASC"
    elif sort == "title_desc":
        sql += " ORDER BY LOWER(title) DESC, id DESC"
    elif sort == "category":
        sql += " ORDER BY LOWER(category) ASC, LOWER(title) ASC, id ASC"
    elif sort == "status":
        sql += " ORDER BY LOWER(status) ASC, LOWER(title) ASC, id ASC"
    else:
        sql += " ORDER BY addedAt DESC, id DESC"

    if limit is not None and limit > 0:
        sql += " LIMIT ?"
        params.append(limit)
        if offset > 0:
            sql += " OFFSET ?"
            params.append(offset)
    with get_connection() as conn:
        return [dict(r) for r in conn.execute(sql, params).fetchall()]


def count_books(
    query: str | None = None,
    category: str | None = None,
    resource_type: str | None = None,
    status: str | None = None,
) -> int:
    where, params = _build_books_where(query, category, resource_type, status)
    with get_connection() as conn:
        return int(conn.execute(f"SELECT COUNT(*) FROM books{where}", params).fetchone()[0])


def get_book(book_id: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        return dict(row) if row else None


def create_book(payload: dict[str, Any], actor_user: dict[str, Any] | None = None) -> dict[str, Any]:
    title = str(payload.get("title", "")).strip()
    author = str(payload.get("author", "")).strip()
    category = str(payload.get("category", "")).strip()
    resource_type = str(payload.get("resourceType") or "Book").strip()
    raw_isbn = str(payload.get("isbn", "")).strip()
    isbn = raw_isbn if resource_type == "Book" else ""
    request_id = str(payload.get("requestId") or payload.get("request_id") or "").strip()
    if not title or not author or category not in CATEGORIES:
        raise ValueError("Valid title, author, and category are required")
    if resource_type not in RESOURCE_TYPES:
        raise ValueError("Invalid resourceType")
    status = payload.get("status") or "Available"
    if status not in ("Available", "Borrowed"):
        raise ValueError("Invalid book status")
    added_at = payload.get("addedAt") or _utc_today()

    with get_connection() as conn:
        new_id = _next_id(conn, "books", "BK-", 1001)
        conn.execute(
            "INSERT INTO books (id, title, author, isbn, category, resourceType, status, addedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (new_id, title, author, isbn, category, resource_type, status, added_at),
        )
        book_row = conn.execute("SELECT * FROM books WHERE id = ?", (new_id,)).fetchone()
        result = dict(book_row)
        if request_id:
            resolved_req_id = _resolve_record_id(conn, "book_requests", request_id, "REQ-")
            if resolved_req_id:
                req_row = conn.execute("SELECT * FROM book_requests WHERE id = ?", (resolved_req_id,)).fetchone()
                if req_row:
                    conn.execute("UPDATE book_requests SET status = 'Fulfilled' WHERE id = ?", (resolved_req_id,))
                    student_user_id = _rget(req_row, "userId")
                    if not student_user_id and _rget(req_row, "studentId"):
                        stu_row = conn.execute(
                            "SELECT id FROM users WHERE LOWER(TRIM(studentId)) = LOWER(TRIM(?)) AND role = 'student'",
                            (_rget(req_row, "studentId"),),
                        ).fetchone()
                        if stu_row:
                            student_user_id = stu_row["id"]
                    if student_user_id:
                        sender_name = (actor_user or {}).get("fullName") or "KIU Cataloging & Acquisitions"
                        sender_role = str((actor_user or {}).get("role") or "staff").title()
                        student_name = _rget(req_row, "studentName") or _rget(req_row, "studentId") or "Student"
                        msg_subject = f"Requested Resource Available: {title}"
                        msg_body = (
                            f"Good news, {student_name}! Your requested {resource_type} \"{title}\" by {author} "
                            f"(Request {resolved_req_id}) has been cataloged ({new_id} · {category}) and is now available in the KIU Smart Library catalog."
                        )
                        _insert_student_message(
                            conn,
                            student_user_id,
                            _rget(req_row, "studentId") or "",
                            sender_name,
                            sender_role,
                            "Book Request",
                            msg_subject,
                            msg_body,
                            0.0,
                        )
                    updated_req = conn.execute("SELECT * FROM book_requests WHERE id = ?", (resolved_req_id,)).fetchone()
                    if updated_req:
                        result["fulfilledRequest"] = dict(updated_req)
        return result


def update_book(book_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
    allowed = ("title", "author", "isbn", "category", "resourceType", "status", "addedAt")
    updates: list[str] = []
    params: list[Any] = []
    for field in allowed:
        if field in payload:
            val = str(payload[field] or "").strip()
            if field == "category" and val not in CATEGORIES:
                raise ValueError("Invalid category")
            if field == "resourceType" and val not in RESOURCE_TYPES:
                raise ValueError("Invalid resourceType")
            if field == "status" and val not in ("Available", "Borrowed"):
                raise ValueError("Invalid book status")
            updates.append(f"{field} = ?")
            params.append(val)
    if not updates:
        return get_book(book_id)
    params.append(book_id)
    with get_connection() as conn:
        cur = conn.execute(f"UPDATE books SET {', '.join(updates)} WHERE id = ?", params)
        if cur.rowcount == 0:
            return None
        return dict(conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone())


def delete_book(book_id: str) -> bool:
    with get_connection() as conn:
        active_loan = conn.execute(
            "SELECT id, status FROM borrowings WHERE bookId = ? AND status IN ('Active', 'Due Soon', 'Overdue', 'Pending Approval') LIMIT 1",
            (book_id,),
        ).fetchone()
        if active_loan:
            raise ValueError(
                f"Cannot delete resource {book_id}: it currently has a {active_loan['status']} circulation record ({active_loan['id']})."
            )
        cur = conn.execute("DELETE FROM books WHERE id = ?", (book_id,))
        return cur.rowcount > 0


# --- Borrowings CRUD ---

def list_borrowings(student_id: str | None = None, status: str | None = None) -> list[dict[str, Any]]:
    sql = """
        SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor, bk.isbn AS bookIsbn,
               u.fullName AS studentName, u.email AS studentEmail
        FROM borrowings b
        LEFT JOIN books bk ON b.bookId = bk.id
        LEFT JOIN users u ON b.studentId = u.studentId
        WHERE 1=1
    """
    params: list[Any] = []
    if student_id:
        sql += " AND b.studentId = ?"
        params.append(student_id)
    if status:
        sql += " AND b.status = ?"
        params.append(status)
    sql += " ORDER BY b.issueDate DESC, b.id DESC"
    with get_connection() as conn:
        return [dict(r) for r in conn.execute(sql, params).fetchall()]


def create_borrowing(payload: dict[str, Any]) -> dict[str, Any]:
    student_id = str(payload.get("studentId", "")).strip()
    book_id = str(payload.get("bookId", "")).strip()
    issue_date = str(payload.get("issueDate") or _utc_today()).strip()
    due_date = str(payload.get("dueDate", "")).strip()
    status = str(payload.get("status") or "Active").strip()
    if not student_id or not book_id or not due_date:
        raise ValueError("studentId, bookId, and dueDate are required")
    if status not in ("Active", "Due Soon", "Overdue", "Returned"):
        raise ValueError("Invalid borrowing status")

    with get_connection() as conn:
        book = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not book:
            raise ValueError("Book not found")
        new_id = _next_id(conn, "borrowings", "BR-", 1021)
        return_date = payload.get("returnDate")
        conn.execute(
            """
            INSERT INTO borrowings (id, studentId, bookId, issueDate, dueDate, returnDate, status)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (new_id, student_id, book_id, issue_date, due_date, return_date, status),
        )
        book_status = "Available" if status == "Returned" else "Borrowed"
        conn.execute("UPDATE books SET status = ? WHERE id = ?", (book_status, book_id))
        row = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, u.fullName AS studentName
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON b.studentId = u.studentId
            WHERE b.id = ?
            """,
            (new_id,),
        ).fetchone()
        return dict(row)


def update_borrowing(borrowing_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM borrowings WHERE id = ?", (borrowing_id,)).fetchone()
        if not existing:
            return None
        allowed = ("studentId", "bookId", "issueDate", "dueDate", "returnDate", "status")
        updates: list[str] = []
        params: list[Any] = []
        for field in allowed:
            if field in payload:
                updates.append(f"{field} = ?")
                params.append(payload[field])
        if payload.get("status") == "Returned" and "returnDate" not in payload and not existing["returnDate"]:
            updates.append("returnDate = ?")
            params.append(_utc_today())
        if updates:
            params.append(borrowing_id)
            conn.execute(f"UPDATE borrowings SET {', '.join(updates)} WHERE id = ?", params)
        updated = conn.execute("SELECT * FROM borrowings WHERE id = ?", (borrowing_id,)).fetchone()
        book_status = "Available" if updated["status"] == "Returned" else "Borrowed"
        conn.execute("UPDATE books SET status = ? WHERE id = ?", (book_status, updated["bookId"]))
        return dict(updated)


def delete_borrowing(borrowing_id: str) -> bool:
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM borrowings WHERE id = ?", (borrowing_id,)).fetchone()
        if not existing:
            return False
        cur = conn.execute("DELETE FROM borrowings WHERE id = ?", (borrowing_id,))
        if cur.rowcount > 0 and existing["status"] != "Returned":
            conn.execute("UPDATE books SET status = 'Available' WHERE id = ?", (existing["bookId"],))
        return cur.rowcount > 0


# --- Notifications CRUD ---

def list_notifications(limit: int | None = None) -> list[dict[str, Any]]:
    sql = "SELECT * FROM notifications ORDER BY createdAt DESC, id DESC"
    params: list[Any] = []
    if limit is not None and limit > 0:
        sql += " LIMIT ?"
        params.append(limit)
    with get_connection() as conn:
        return [dict(r) for r in conn.execute(sql, params).fetchall()]


def create_notification(payload: dict[str, Any]) -> dict[str, Any]:
    title = str(payload.get("title", "")).strip()
    message = str(payload.get("message", "")).strip()
    notif_type = str(payload.get("type") or "info").strip()
    tag = str(payload.get("tag") or ("Library Hours" if notif_type == "info" else "New Arrival" if notif_type == "update" else "Notice")).strip()
    image = str(payload.get("image") or "").strip()
    if not title or not message or notif_type not in ("info", "warning", "update"):
        raise ValueError("Valid title, message, and type are required")
    created_at = payload.get("createdAt") or _utc_today()
    with get_connection() as conn:
        new_id = _next_id(conn, "notifications", "NTF-", 101)
        conn.execute(
            "INSERT INTO notifications (id, title, message, type, tag, image, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (new_id, title, message, notif_type, tag, image, created_at),
        )
        return dict(conn.execute("SELECT * FROM notifications WHERE id = ?", (new_id,)).fetchone())


def update_notification(notif_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
    allowed = ("title", "message", "type", "tag", "image", "createdAt")
    updates: list[str] = []
    params: list[Any] = []
    for field in allowed:
        if field in payload:
            updates.append(f"{field} = ?")
            params.append(payload[field])
    if not updates:
        with get_connection() as conn:
            row = conn.execute("SELECT * FROM notifications WHERE id = ?", (notif_id,)).fetchone()
            return dict(row) if row else None
    params.append(notif_id)
    with get_connection() as conn:
        cur = conn.execute(f"UPDATE notifications SET {', '.join(updates)} WHERE id = ?", params)
        if cur.rowcount == 0:
            return None
        return dict(conn.execute("SELECT * FROM notifications WHERE id = ?", (notif_id,)).fetchone())


def delete_notification(notif_id: str) -> bool:
    with get_connection() as conn:
        cur = conn.execute("DELETE FROM notifications WHERE id = ?", (notif_id,))
        return cur.rowcount > 0


# --- Student Bookmarks & Profile Portal ---

def list_user_bookmark_ids(user_id: str) -> list[str]:
    with get_connection() as conn:
        _sync_overdue_notifications(conn)
        rows = conn.execute(
            "SELECT bookId FROM bookmarks WHERE userId = ? ORDER BY createdAt DESC, id DESC",
            (user_id,),
        ).fetchall()
        return [str(r["bookId"]) for r in rows]


def toggle_bookmark(user_id: str, book_id: str) -> dict[str, Any]:
    with get_connection() as conn:
        book = conn.execute("SELECT id FROM books WHERE id = ?", (book_id,)).fetchone()
        if not book:
            raise ValueError("Book not found")
        existing = conn.execute(
            "SELECT id FROM bookmarks WHERE userId = ? AND bookId = ?",
            (user_id, book_id),
        ).fetchone()
        if existing:
            conn.execute("DELETE FROM bookmarks WHERE id = ?", (existing["id"],))
            saved = False
        else:
            bm_id = f"BM-{secrets.token_hex(6).upper()}"
            conn.execute(
                "INSERT INTO bookmarks (id, userId, bookId, createdAt) VALUES (?, ?, ?, ?)",
                (bm_id, user_id, book_id, _utc_today()),
            )
            saved = True
        ids = [
            str(r["bookId"])
            for r in conn.execute(
                "SELECT bookId FROM bookmarks WHERE userId = ? ORDER BY createdAt DESC, id DESC",
                (user_id,),
            ).fetchall()
        ]
        return {"saved": saved, "bookIds": ids}


def remove_bookmark(user_id: str, book_id: str) -> dict[str, Any]:
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM bookmarks WHERE userId = ? AND bookId = ?",
            (user_id, book_id),
        )
        ids = [
            str(r["bookId"])
            for r in conn.execute(
                "SELECT bookId FROM bookmarks WHERE userId = ? ORDER BY createdAt DESC, id DESC",
                (user_id,),
            ).fetchall()
        ]
        return {"removed": cur.rowcount > 0, "bookIds": ids}


def _compute_days_remaining(due_date_str: str | None) -> int | None:
    if not due_date_str:
        return None
    try:
        due_date = datetime.strptime(due_date_str[:10], "%Y-%m-%d").date()
        today = datetime.now(timezone.utc).date()
        return (due_date - today).days
    except ValueError:
        return None


def _compute_borrowing_metrics(
    due_date_str: str | None,
    status: str | None = "",
    return_date_str: str | None = None,
) -> tuple[int | None, int, float, bool]:
    st = str(status or "").strip()
    if return_date_str or st in ("Returned", "Rejected", "Pending Approval"):
        return None, 0, 0.0, False
    days_rem = _compute_days_remaining(due_date_str)
    overdue_days = abs(days_rem) if (days_rem is not None and days_rem < 0) else 0
    return days_rem, overdue_days, float(overdue_days * 50), overdue_days > 0


def _fmt_dd_mmm_yyyy(raw: Any) -> str:
    txt = str(raw or "").strip()[:10]
    if not txt:
        return "—"
    try:
        dt = datetime.strptime(txt, "%Y-%m-%d").date()
        return dt.strftime("%d %b %Y")
    except ValueError:
        return txt


def _sync_overdue_notifications(conn: Any, student_id: str | None = None) -> None:
    sql = """
        SELECT b.id, b.studentId, b.bookId, b.dueDate, b.returnDate, b.status,
               COALESCE(b.extra_fee, 0) AS extra_fee,
               COALESCE(b.overdue_notified, 0) AS overdue_notified,
               bk.title AS bookTitle,
               u.id AS studentUserId, u.fullName AS studentName
        FROM borrowings b
        LEFT JOIN books bk ON b.bookId = bk.id
        LEFT JOIN users u ON LOWER(TRIM(b.studentId)) = LOWER(TRIM(u.studentId)) AND u.role = 'student'
        WHERE b.status IN ('Active', 'Due Soon', 'Overdue')
          AND COALESCE(b.returnDate, '') = ''
          AND COALESCE(b.overdue_notified, 0) = 0
    """
    params: list[Any] = []
    if student_id:
        sql += " AND LOWER(TRIM(b.studentId)) = LOWER(TRIM(?))"
        params.append(student_id)
    rows = conn.execute(sql, params).fetchall()
    for r in rows:
        _, days_over, fine_val, is_over = _compute_borrowing_metrics(
            _rget(r, "dueDate"), _rget(r, "status"), _rget(r, "returnDate")
        )
        if not is_over or days_over <= 0:
            continue
        extra_fee = int(_rget(r, "extra_fee") or 0)
        total_due = float(fine_val) + float(extra_fee)
        conn.execute(
            "UPDATE borrowings SET overdue_notified = 1, status = 'Overdue', fine_amount = ? WHERE id = ?",
            (float(fine_val), r["id"]),
        )
        student_user_id = _rget(r, "studentUserId")
        if not student_user_id:
            continue
        book_title = _rget(r, "bookTitle") or _rget(r, "bookId")
        due_fmt = _fmt_dd_mmm_yyyy(_rget(r, "dueDate"))
        extra_line = f" | Extended Borrowing Extra Fee: Rs. {extra_fee:,}" if extra_fee > 0 else ""
        body = (
            f"Dear {_rget(r, 'studentName') or _rget(r, 'studentId')}, your borrowed book \"{book_title}\" "
            f"(Borrowing ID: {r['id']}) passed its return due date of {due_fmt}.\n\n"
            f"Overdue Duration: {days_over} day(s) | Overdue Fine (Rs. 50/day): Rs. {int(fine_val):,}{extra_line} | "
            f"Total Payable: Rs. {int(total_due):,}.\n\n"
            f"Please return the book and clear fees at the Circulation Desk immediately. "
            f"Accounts overdue beyond 5 days may be suspended by Administration."
        )
        _insert_student_message(
            conn,
            student_user_id,
            _rget(r, "studentId") or "",
            "KIU Circulation Desk",
            "System",
            "Overdue Fine",
            f"Overdue Notice: {book_title} ({days_over}d overdue)",
            body,
            total_due,
        )


def get_student_profile_data(user_id: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user_row:
            return None
        user = sanitize_user(user_row)
        student_id = (user or {}).get("studentId") or ""
        if student_id:
            _sync_overdue_notifications(conn, student_id)

        borrowings: list[dict[str, Any]] = []
        if student_id:
            rows = conn.execute(
                """
                SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor, bk.isbn AS bookIsbn,
                       bk.category AS bookCategory, bk.resourceType AS bookResourceType, bk.status AS bookStatus
                FROM borrowings b
                LEFT JOIN books bk ON b.bookId = bk.id
                WHERE b.studentId = ?
                ORDER BY b.issueDate DESC, b.id DESC
                """,
                (student_id,),
            ).fetchall()
            borrowings = [dict(r) for r in rows]

        active_borrowings: list[dict[str, Any]] = []
        history_borrowings: list[dict[str, Any]] = []
        due_soon_or_overdue = 0
        pending_online_count = 0
        currently_borrowed_count = 0
        pending_book_ids: list[str] = []

        for item in borrowings:
            st = str(item.get("status") or "").strip()
            if st in ("Returned", "Rejected"):
                item["daysRemaining"] = None
                item["daysOverdue"] = 0
                item["calculatedFine"] = 0.0
                history_borrowings.append(item)
            else:
                days_rem, days_over, fine_val, is_over = _compute_borrowing_metrics(
                    item.get("dueDate"), st, item.get("returnDate")
                )
                item["daysRemaining"] = days_rem
                item["daysOverdue"] = days_over
                if st == "Pending Approval":
                    pending_online_count += 1
                    item["calculatedFine"] = 0.0
                    pending_book_ids.append(str(item.get("bookId") or ""))
                else:
                    currently_borrowed_count += 1
                    item["calculatedFine"] = fine_val
                    if is_over or st in ("Due Soon", "Overdue") or (days_rem is not None and days_rem <= 3):
                        due_soon_or_overdue += 1
                active_borrowings.append(item)

        bm_rows = conn.execute(
            """
            SELECT bm.id AS bookmarkId, bm.createdAt AS savedAt, bk.*
            FROM bookmarks bm
            INNER JOIN books bk ON bm.bookId = bk.id
            WHERE bm.userId = ?
            ORDER BY bm.createdAt DESC, bm.id DESC
            """,
            (user_id,),
        ).fetchall()
        bookmarks = [dict(r) for r in bm_rows]

        req_rows = conn.execute(
            """
            SELECT * FROM book_requests
            WHERE userId = ?
            ORDER BY createdAt DESC, id DESC
            """,
            (user_id,),
        ).fetchall()
        book_requests = [dict(r) for r in req_rows]

        msg_rows = conn.execute(
            """
            SELECT * FROM messages
            WHERE student_user_id = ?
            ORDER BY created_at DESC, id DESC
            """,
            (user_id,),
        ).fetchall()
        messages = [dict(r) for r in msg_rows]
        unread_messages_count = sum(1 for m in messages if int(m.get("is_read") or 0) == 0)

        return {
            "user": user,
            "stats": {
                "currentlyBorrowed": currently_borrowed_count,
                "pendingOnlineCount": pending_online_count,
                "dueSoonOrOverdue": due_soon_or_overdue,
                "totalReturned": len(history_borrowings),
                "savedCount": len(bookmarks),
                "bookRequestsCount": len(book_requests),
                "unreadMessagesCount": unread_messages_count,
            },
            "activeBorrowings": active_borrowings,
            "historyBorrowings": history_borrowings,
            "bookmarks": bookmarks,
            "bookRequests": book_requests,
            "messages": messages,
            "pendingBookIds": pending_book_ids,
        }


def update_student_profile(user_id: str, payload: dict[str, Any]) -> dict[str, Any] | None:
    allowed = ("program", "department", "semester")
    updates: list[str] = []
    params: list[Any] = []
    for field in allowed:
        if field in payload:
            updates.append(f"{field} = ?")
            params.append(str(payload[field] or "").strip())

    new_password = str(payload.get("password") or "").strip()
    if new_password:
        pw_err = _validate_password_strength(new_password)
        if pw_err:
            raise ValueError(pw_err)
        updates.append("password = ?")
        params.append(_hash_password(new_password))

    if not updates:
        return get_user(user_id)

    params.append(user_id)
    with get_connection() as conn:
        cur = conn.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = ?", params)
        if cur.rowcount == 0:
            return None
        return sanitize_user(conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone())


def create_book_request(user: dict[str, Any], payload: dict[str, Any]) -> dict[str, Any]:
    book_title = str(payload.get("bookTitle") or payload.get("book_title") or "").strip()
    author = str(payload.get("author") or "").strip()
    raw_category = str(payload.get("category") or "").strip()
    category = raw_category if raw_category in CATEGORIES else ""
    raw_type = str(payload.get("resourceType") or payload.get("resource_type") or "Book").strip()
    resource_type = raw_type if raw_type in RESOURCE_TYPES else "Book"
    isbn_edition = str(payload.get("isbnEdition") or payload.get("isbn_edition") or "").strip()
    notes = str(payload.get("notes") or "").strip()
    if not book_title or not author:
        raise ValueError("Book Title and Author are required")

    req_id = f"REQ-{secrets.token_hex(4).upper()}"
    created_at = _utc_today()
    user_id = str(user["id"])
    student_name = str(user.get("fullName") or user.get("username") or "KIU Member").strip()
    student_id = str(user.get("studentId") or "").strip()

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO book_requests (
                id, userId, studentName, studentId, bookTitle, author, category, resourceType, isbnEdition, notes, status, createdAt
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Received', ?)
            """,
            (req_id, user_id, student_name, student_id, book_title, author, category, resource_type, isbn_edition, notes, created_at),
        )
        row = conn.execute("SELECT * FROM book_requests WHERE id = ?", (req_id,)).fetchone()
        return dict(row)


def list_user_book_requests(user_id: str) -> list[dict[str, Any]]:
    with get_connection() as conn:
        _sync_overdue_notifications(conn)
        rows = conn.execute(
            "SELECT * FROM book_requests WHERE userId = ? ORDER BY createdAt DESC, id DESC",
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]


# --- Admin Student Management & Borrowing Operations ---

def list_students_admin(
    query: str | None = None,
    department: str | None = None,
    program: str | None = None,
    semester: str | None = None,
    status: str | None = None,
    page: int = 1,
    limit: int = 10,
) -> dict[str, Any]:
    today_str = _utc_today()
    with get_connection() as conn:
        student_rows = conn.execute(
            "SELECT * FROM users WHERE role = 'student' ORDER BY createdAt DESC, id DESC"
        ).fetchall()
        borrowing_rows = conn.execute(
            "SELECT studentId, status, dueDate, returnDate, COALESCE(extra_fee, 0) AS extra_fee FROM borrowings"
        ).fetchall()

    active_by_sid: dict[str, int] = {}
    overdue_by_sid: dict[str, int] = {}
    max_overdue_days_by_sid: dict[str, int] = {}
    overdue_fine_by_sid: dict[str, float] = {}
    extra_fee_by_sid: dict[str, int] = {}
    for br in borrowing_rows:
        sid = str(br["studentId"] or "").strip()
        if not sid:
            continue
        br_status = str(br["status"] or "").strip()
        if br_status in ("Active", "Due Soon", "Overdue"):
            active_by_sid[sid] = active_by_sid.get(sid, 0) + 1
            _, days_over, fine_val, is_over = _compute_borrowing_metrics(
                _rget(br, "dueDate"), br_status, _rget(br, "returnDate")
            )
            extra_fee_by_sid[sid] = extra_fee_by_sid.get(sid, 0) + int(_rget(br, "extra_fee") or 0)
            if is_over or br_status == "Overdue":
                overdue_by_sid[sid] = overdue_by_sid.get(sid, 0) + 1
                max_overdue_days_by_sid[sid] = max(max_overdue_days_by_sid.get(sid, 0), int(days_over or 0))
                overdue_fine_by_sid[sid] = overdue_fine_by_sid.get(sid, 0.0) + float(fine_val or 0.0)

    enriched: list[dict[str, Any]] = []
    dept_set: set[str] = set()
    prog_set: set[str] = set()
    sem_set: set[str] = set()
    total_active_status = 0
    total_borrowing_students = 0
    total_overdue_students = 0

    for row in student_rows:
        u = sanitize_user(row)
        if not u:
            continue
        sid = str(u.get("studentId") or "").strip()
        books_borrowed = active_by_sid.get(sid, 0)
        overdue_cnt = overdue_by_sid.get(sid, 0)
        raw_status = str(u.get("status") or "Active").strip()

        if raw_status == "Inactive":
            display_status = "Inactive"
        elif overdue_cnt > 0:
            display_status = "Overdue"
        else:
            display_status = raw_status

        if raw_status == "Active":
            total_active_status += 1
        if books_borrowed > 0:
            total_borrowing_students += 1
        if overdue_cnt > 0:
            total_overdue_students += 1

        if u.get("department"):
            dept_set.add(str(u["department"]).strip())
        if u.get("program"):
            prog_set.add(str(u["program"]).strip())
        if u.get("semester"):
            sem_set.add(str(u["semester"]).strip())

        u["booksBorrowed"] = books_borrowed
        u["overdueCount"] = overdue_cnt
        u["maxOverdueDays"] = max_overdue_days_by_sid.get(sid, 0)
        u["overdueFineTotal"] = overdue_fine_by_sid.get(sid, 0.0)
        u["extraFeeTotal"] = extra_fee_by_sid.get(sid, 0)
        u["displayStatus"] = display_status
        enriched.append(u)

    q_clean = (query or "").strip().lower()
    dept_clean = (department or "").strip().lower()
    prog_clean = (program or "").strip().lower()
    sem_clean = (semester or "").strip().lower()
    status_clean = (status or "").strip().lower()

    filtered: list[dict[str, Any]] = []
    for u in enriched:
        if q_clean:
            haystack = " ".join(
                [
                    str(u.get("fullName") or ""),
                    str(u.get("studentId") or ""),
                    str(u.get("email") or ""),
                    str(u.get("program") or ""),
                    str(u.get("department") or ""),
                ]
            ).lower()
            if q_clean not in haystack:
                continue
        if dept_clean and str(u.get("department") or "").strip().lower() != dept_clean:
            continue
        if prog_clean and str(u.get("program") or "").strip().lower() != prog_clean:
            continue
        if sem_clean and str(u.get("semester") or "").strip().lower() != sem_clean:
            continue
        if status_clean:
            if status_clean == "overdue":
                if u["displayStatus"] != "Overdue":
                    continue
            elif status_clean == "active":
                if str(u.get("status") or "").lower() != "active":
                    continue
            elif str(u.get("displayStatus") or "").lower() != status_clean and str(u.get("status") or "").lower() != status_clean:
                continue
        filtered.append(u)

    safe_limit = max(1, min(100, int(limit or 10)))
    total = len(filtered)
    total_pages = max(1, (total + safe_limit - 1) // safe_limit)
    safe_page = max(1, min(int(page or 1), total_pages))
    offset = (safe_page - 1) * safe_limit

    return {
        "students": filtered[offset : offset + safe_limit],
        "total": total,
        "page": safe_page,
        "limit": safe_limit,
        "totalPages": total_pages,
        "stats": {
            "totalStudents": len(enriched),
            "activeStudents": total_active_status,
            "currentlyBorrowing": total_borrowing_students,
            "overdue": total_overdue_students,
        },
        "filterOptions": {
            "departments": sorted(dept_set),
            "programs": sorted(prog_set),
            "semesters": sorted(sem_set),
        },
    }


def create_student_admin(payload: dict[str, Any]) -> dict[str, Any]:
    full_name = str(payload.get("fullName") or "").strip()
    email = str(payload.get("email") or "").strip().lower()
    student_id = str(payload.get("studentId") or "").strip()
    program = str(payload.get("program") or "").strip()
    department = str(payload.get("department") or "").strip()
    semester = str(payload.get("semester") or "").strip()
    password = str(payload.get("password") or "").strip() or "Student@123"
    status = str(payload.get("status") or "Active").strip()

    if not full_name or not email or not str(payload.get("studentId") or "").strip():
        raise ValueError("Student ID, Full Name, and University Email are required")
    student_id = normalize_student_id(student_id)
    if status not in ("Active", "Inactive"):
        status = "Active"

    with get_connection() as conn:
        if conn.execute("SELECT 1 FROM users WHERE LOWER(email) = LOWER(?)", (email,)).fetchone():
            raise ValueError("A user with this University Email already exists")
        if conn.execute("SELECT 1 FROM users WHERE LOWER(studentId) = LOWER(?)", (student_id,)).fetchone():
            raise ValueError("A student with this Student ID already exists")

        new_id = _next_id(conn, "users", "USR-", 1009)
        created_at = _utc_today()
        conn.execute(
            """
            INSERT INTO users (
                id, fullName, email, studentId, username, password,
                role, program, department, semester, status, verification_status, verified_by, verified_at, createdAt
            )
            VALUES (?, ?, ?, ?, NULL, ?, 'student', ?, ?, ?, ?, 'Verified', 'Library Administration', ?, ?)
            """,
            (
                new_id,
                full_name,
                email,
                student_id,
                _hash_password(password),
                program,
                department,
                semester,
                status,
                created_at,
                created_at,
            ),
        )
        return sanitize_user(conn.execute("SELECT * FROM users WHERE id = ?", (new_id,)).fetchone())  # type: ignore[return-value]


def list_borrowings_admin(
    tab: str = "current",
    query: str | None = None,
    status: str | None = None,
    date_filter: str | None = None,
    student_id: str | None = None,
    book_id: str | None = None,
    page: int = 1,
    limit: int = 10,
) -> dict[str, Any]:
    today_date = datetime.now(timezone.utc).date()
    today_str = today_date.strftime("%Y-%m-%d")
    month_prefix = today_str[:7]

    with get_connection() as conn:
        _sync_overdue_notifications(conn)
        rows = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor, bk.isbn AS bookIsbn,
                   bk.category AS bookCategory, bk.resourceType AS bookResourceType,
                   u.id AS studentUserId, u.fullName AS studentName, u.email AS studentEmail, u.department AS studentDepartment,
                   COALESCE(u.suspension_status, 'Active') AS studentSuspensionStatus,
                   COALESCE(u.suspension_type, '') AS studentSuspensionType
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON LOWER(TRIM(b.studentId)) = LOWER(TRIM(u.studentId))
            ORDER BY b.issueDate DESC, b.id DESC
            """
        ).fetchall()
        pending_req_count = conn.execute(
            "SELECT COUNT(*) FROM book_requests WHERE status IN ('Received', 'Under Processing')"
        ).fetchone()[0]

    all_records: list[dict[str, Any]] = []
    active_count = 0
    pending_online_count = 0
    due_today_count = 0
    overdue_count = 0
    total_overdue_fines = 0.0
    returned_month_count = 0

    for r in rows:
        item = dict(r)
        due_day = str(item.get("dueDate") or "")[:10]
        raw_status = str(item.get("status") or "Active").strip()
        days_rem, days_overdue, fine_val, is_over = _compute_borrowing_metrics(
            item.get("dueDate"), raw_status, item.get("returnDate")
        )

        if raw_status == "Pending Approval":
            eff_status = "Pending Approval"
            pending_online_count += 1
        elif raw_status in ("Returned", "Rejected"):
            eff_status = raw_status
            ret_str = str(item.get("returnDate") or item.get("dueDate") or "")
            if raw_status == "Returned" and ret_str.startswith(month_prefix):
                returned_month_count += 1
        else:
            active_count += 1
            if due_day == today_str:
                due_today_count += 1
            if is_over:
                eff_status = "Overdue"
                overdue_count += 1
                total_overdue_fines += fine_val
            elif days_rem is not None and days_rem <= 2:
                eff_status = "Due Soon"
            else:
                eff_status = raw_status if raw_status != "Overdue" else "Active"

        item["daysRemaining"] = days_rem
        item["daysOverdue"] = days_overdue
        item["calculatedFine"] = fine_val
        item["effectiveStatus"] = eff_status
        item["isDueToday"] = raw_status in ("Active", "Due Soon", "Overdue") and due_day == today_str
        all_records.append(item)

    tab_clean = (tab or "current").strip().lower()
    q_clean = (query or "").strip().lower()
    status_clean = (status or "").strip().lower()
    date_clean = (date_filter or "").strip()
    sid_clean = (student_id or "").strip().lower()
    bid_clean = (book_id or "").strip().lower()

    filtered: list[dict[str, Any]] = []
    for item in all_records:
        eff = str(item["effectiveStatus"]).lower()
        if tab_clean == "pending":
            if eff != "pending approval":
                continue
        elif tab_clean == "current":
            if eff in ("returned", "rejected", "pending approval"):
                continue
        elif tab_clean == "overdue":
            if eff != "overdue":
                continue
        elif tab_clean == "history":
            pass

        if status_clean and eff != status_clean and str(item.get("status") or "").lower() != status_clean:
            continue
        if sid_clean and str(item.get("studentId") or "").lower() != sid_clean:
            continue
        if bid_clean and str(item.get("bookId") or "").lower() != bid_clean:
            continue
        if date_clean:
            if not (
                str(item.get("issueDate") or "").startswith(date_clean)
                or str(item.get("dueDate") or "").startswith(date_clean)
                or str(item.get("returnDate") or "").startswith(date_clean)
            ):
                continue
        if q_clean:
            haystack = " ".join(
                [
                    str(item.get("id") or ""),
                    str(item.get("studentId") or ""),
                    str(item.get("studentName") or ""),
                    str(item.get("bookId") or ""),
                    str(item.get("bookTitle") or ""),
                    str(item.get("bookAuthor") or ""),
                ]
            ).lower()
            if q_clean not in haystack:
                continue
        filtered.append(item)

    if tab_clean == "history":
        filtered.sort(key=lambda x: (str(x.get("returnDate") or x.get("issueDate") or ""), str(x.get("id") or "")), reverse=True)

    safe_limit = max(1, min(100, int(limit or 10)))
    total = len(filtered)
    total_pages = max(1, (total + safe_limit - 1) // safe_limit)
    safe_page = max(1, min(int(page or 1), total_pages))
    offset = (safe_page - 1) * safe_limit

    return {
        "borrowings": filtered[offset : offset + safe_limit],
        "total": total,
        "page": safe_page,
        "limit": safe_limit,
        "totalPages": total_pages,
        "stats": {
            "activeBorrowings": active_count,
            "pendingOnlineCount": pending_online_count,
            "dueToday": due_today_count,
            "overdue": overdue_count,
            "totalOverdueFines": round(total_overdue_fines, 2),
            "returnedThisMonth": returned_month_count,
            "pendingBookRequestsCount": pending_req_count,
        },
    }


def issue_borrowing(payload: dict[str, Any]) -> dict[str, Any]:
    student_id = str(payload.get("studentId") or "").strip()
    book_id = str(payload.get("bookId") or "").strip()
    issue_date = str(payload.get("issueDate") or _utc_today()).strip()
    due_date = str(payload.get("dueDate") or "").strip()
    if not due_date:
        try:
            base_dt = datetime.strptime(issue_date[:10], "%Y-%m-%d").date()
        except ValueError:
            base_dt = datetime.now(timezone.utc).date()
            issue_date = base_dt.strftime("%Y-%m-%d")
        due_date = (base_dt + timedelta(days=14)).strftime("%Y-%m-%d")

    if not student_id or not book_id:
        raise ValueError("Student and Physical Book selection are required")

    with get_connection() as conn:
        student = conn.execute(
            "SELECT * FROM users WHERE LOWER(studentId) = LOWER(?) AND role = 'student'",
            (student_id,),
        ).fetchone()
        if not student:
            raise ValueError("Selected student account was not found")

        book = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not book:
            raise ValueError("Selected book was not found")
        if str(book["resourceType"] or "Book").strip().lower() != "book":
            raise ValueError("Only physical library Books can be issued (digital resources are downloadable)")
        if str(book["status"] or "").strip() != "Available":
            raise ValueError("This physical book is currently Borrowed and unavailable for issue")

        new_id = _next_id(conn, "borrowings", "BR-", 1021)
        conn.execute(
            """
            INSERT INTO borrowings (id, studentId, bookId, issueDate, dueDate, returnDate, status)
            VALUES (?, ?, ?, ?, ?, NULL, 'Active')
            """,
            (new_id, student["studentId"], book["id"], issue_date, due_date),
        )
        conn.execute("UPDATE books SET status = 'Borrowed' WHERE id = ?", (book["id"],))
        row = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor, bk.isbn AS bookIsbn,
                   u.fullName AS studentName, u.email AS studentEmail
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON b.studentId = u.studentId
            WHERE b.id = ?
            """,
            (new_id,),
        ).fetchone()
        return dict(row)


def return_borrowing(borrowing_id: str) -> dict[str, Any] | None:
    if not str(borrowing_id or "").strip():
        raise ValueError("Borrowing ID is required")
    today_str = _utc_today()
    with get_connection() as conn:
        bid = _resolve_record_id(conn, "borrowings", borrowing_id, "BR-")
        if not bid:
            return None
        existing = conn.execute("SELECT * FROM borrowings WHERE id = ?", (bid,)).fetchone()
        if not existing:
            return None
        conn.execute(
            "UPDATE borrowings SET status = 'Returned', returnDate = ? WHERE id = ?",
            (today_str, bid),
        )
        conn.execute("UPDATE books SET status = 'Available' WHERE id = ?", (existing["bookId"],))
        row = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor, bk.isbn AS bookIsbn,
                   u.fullName AS studentName, u.email AS studentEmail
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON LOWER(TRIM(b.studentId)) = LOWER(TRIM(u.studentId))
            WHERE b.id = ?
            """,
            (bid,),
        ).fetchone()
        return dict(row) if row else None


def extend_borrowing_due_date(borrowing_id: str, days: int = 7, new_due_date: str | None = None) -> dict[str, Any] | None:
    with get_connection() as conn:
        bid = _resolve_record_id(conn, "borrowings", borrowing_id, "BR-")
        if not bid:
            return None
        existing = conn.execute("SELECT * FROM borrowings WHERE id = ?", (bid,)).fetchone()
        if not existing:
            return None
        if existing["status"] == "Returned":
            raise ValueError("Cannot extend a borrowing that has already been returned")

        if new_due_date and str(new_due_date).strip():
            next_due = str(new_due_date).strip()[:10]
        else:
            today_d = datetime.now(timezone.utc).date()
            try:
                cur_d = datetime.strptime(str(existing["dueDate"])[:10], "%Y-%m-%d").date()
            except ValueError:
                cur_d = today_d
            base_d = max(today_d, cur_d)
            next_due = (base_d + timedelta(days=max(1, int(days or 7)))).strftime("%Y-%m-%d")

        rem = _compute_days_remaining(next_due)
        next_status = "Due Soon" if rem is not None and rem <= 2 else "Active"
        conn.execute(
            "UPDATE borrowings SET dueDate = ?, status = ? WHERE id = ?",
            (next_due, next_status, bid),
        )
        conn.execute("UPDATE books SET status = 'Borrowed' WHERE id = ?", (existing["bookId"],))
        row = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor, bk.isbn AS bookIsbn,
                   u.fullName AS studentName
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON LOWER(TRIM(b.studentId)) = LOWER(TRIM(u.studentId))
            WHERE b.id = ?
            """,
            (bid,),
        ).fetchone()
        return dict(row) if row else None


def renew_student_borrowing(borrowing_id: str, user: dict[str, Any]) -> dict[str, Any] | None:
    bid = str(borrowing_id or "").strip()
    sid = str((user or {}).get("studentId") or "").strip()
    if not bid or not sid:
        raise ValueError("Borrowing ID and student identity are required")
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM borrowings WHERE id = ?", (bid,)).fetchone()
        if not existing:
            return None
        if str(existing["studentId"] or "").strip().upper() != sid.upper():
            raise ValueError("You can only renew your own borrowed books")
        st = str(existing["status"] or "").strip()
        if st in ("Pending Approval", "Returned", "Rejected"):
            raise ValueError("Only active borrowed books can be renewed")
        _, _, _, is_over = _compute_borrowing_metrics(
            existing["dueDate"], st, existing["returnDate"]
        )
        if is_over or st == "Overdue":
            raise ValueError("Overdue books cannot be renewed. Please return the book to KIU Central Library.")
        if int(existing["renew_count"] or 0) >= 1:
            raise ValueError("Maximum 1 renewal per borrowing has already been used")
        today_d = datetime.now(timezone.utc).date()
        try:
            cur_d = datetime.strptime(str(existing["dueDate"])[:10], "%Y-%m-%d").date()
        except ValueError:
            cur_d = today_d
        next_due = (max(today_d, cur_d) + timedelta(days=7)).strftime("%Y-%m-%d")
        rem = _compute_days_remaining(next_due)
        next_status = "Due Soon" if rem is not None and rem <= 3 else "Active"
        conn.execute(
            "UPDATE borrowings SET dueDate = ?, status = ?, renew_count = COALESCE(renew_count, 0) + 1 WHERE id = ?",
            (next_due, next_status, bid),
        )
        row = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor, bk.isbn AS bookIsbn,
                   u.fullName AS studentName
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON b.studentId = u.studentId
            WHERE b.id = ?
            """,
            (bid,),
        ).fetchone()
        return dict(row)


def return_student_borrowing(borrowing_id: str, user: dict[str, Any]) -> dict[str, Any] | None:
    bid = str(borrowing_id or "").strip()
    sid = str((user or {}).get("studentId") or "").strip()
    if not bid or not sid:
        raise ValueError("Borrowing ID and student identity are required")
    today_str = _utc_today()
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM borrowings WHERE id = ?", (bid,)).fetchone()
        if not existing:
            return None
        if str(existing["studentId"] or "").strip().upper() != sid.upper():
            raise ValueError("You can only return your own borrowed books")
        st = str(existing["status"] or "").strip()
        if st in ("Pending Approval", "Returned", "Rejected"):
            raise ValueError("Only active borrowed books can be returned")
        conn.execute(
            "UPDATE borrowings SET status = 'Returned', returnDate = ? WHERE id = ?",
            (today_str, bid),
        )
        conn.execute("UPDATE books SET status = 'Available' WHERE id = ?", (existing["bookId"],))
        row = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor, bk.isbn AS bookIsbn,
                   u.fullName AS studentName
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON b.studentId = u.studentId
            WHERE b.id = ?
            """,
            (bid,),
        ).fetchone()
        return dict(row)


def _insert_student_message(
    conn: Any,
    student_user_id: str,
    student_id_code: str,
    sender_name: str,
    sender_role: str,
    category: str,
    subject: str,
    body: str,
    fine_amount: float = 0.0,
) -> dict[str, Any]:
    uid_clean = str(student_user_id or "").strip()
    if not uid_clean:
        raise ValueError("Target student user account is missing")
    msg_id = f"MSG-{secrets.token_hex(4).upper()}"
    created_at = _utc_iso(datetime.now(timezone.utc))
    clean_category = _normalize_message_category(category)
    clean_sender = str(sender_name or "KIU Central Library").strip() or "KIU Central Library"
    clean_role = str(sender_role or "Admin").strip() or "Admin"
    clean_fine = max(0.0, _safe_float(fine_amount, 0.0))
    conn.execute(
        """
        INSERT INTO messages (
            id, student_user_id, student_id_code, sender_name, sender_role,
            category, subject, body, fine_amount, is_read, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
        """,
        (
            msg_id,
            uid_clean,
            str(student_id_code or "").strip(),
            clean_sender,
            clean_role,
            clean_category,
            str(subject or "").strip() or "Library Notification",
            str(body or "").strip(),
            clean_fine,
            created_at,
        ),
    )
    row = conn.execute("SELECT * FROM messages WHERE id = ?", (msg_id,)).fetchone()
    return dict(row) if row else {"id": msg_id, "student_user_id": uid_clean, "category": clean_category, "subject": subject, "body": body, "fine_amount": clean_fine, "is_read": 0, "created_at": created_at}


def send_overdue_reminder(
    borrowing_id: str,
    admin_user: dict[str, Any] | None = None,
    fine_amount: float | None = None,
    custom_body: str | None = None,
    category: str | None = None,
) -> dict[str, Any] | None:
    with get_connection() as conn:
        bid = _resolve_record_id(conn, "borrowings", borrowing_id, "BR-")
        if not bid:
            return None
        row = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, u.id AS studentUserId, u.fullName AS studentName
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON LOWER(TRIM(b.studentId)) = LOWER(TRIM(u.studentId))
            WHERE b.id = ?
            """,
            (bid,),
        ).fetchone()
        if not row:
            return None
        student_label = _rget(row, "studentName") or _rget(row, "studentId")
        book_label = _rget(row, "bookTitle") or _rget(row, "bookId")
        due_str = _rget(row, "dueDate")
        days_rem = _compute_days_remaining(due_str)
        days_over = abs(days_rem) if (days_rem is not None and days_rem < 0) else 0
        is_overdue = _rget(row, "status") == "Overdue" or days_over > 0

        if fine_amount not in (None, ""):
            resolved_fine = max(0.0, _safe_float(fine_amount, 0.0))
        else:
            resolved_fine = float(days_over * 50) if is_overdue else 0.0
        resolved_cat = _normalize_message_category(category or ("Overdue Fine" if is_overdue else "Due Date"))

        title = (
            f"Overdue Book & Fine Notice: {book_label}"
            if resolved_cat == "Overdue Fine"
            else f"Upcoming Due Date Reminder: {book_label}"
        )
        if custom_body and str(custom_body).strip():
            msg_body = str(custom_body).strip()
        elif resolved_cat == "Overdue Fine":
            msg_body = (
                f"Dear {student_label} ({row['studentId']}), your borrowed textbook \"{book_label}\" "
                f"(Borrowing {bid}, due {due_str}) is overdue by {max(1, days_over)} day(s). "
                f"Assessed late return fine: Rs. {int(resolved_fine):,} (Rs. 50/day). Please return the volume to KIU Central Library desk promptly."
            )
            conn.execute("UPDATE borrowings SET fine_amount = ? WHERE id = ?", (resolved_fine, bid))
        else:
            msg_body = (
                f"Dear {student_label} ({row['studentId']}), friendly reminder that \"{book_label}\" "
                f"(Borrowing {bid}) is due on {due_str}. Please return or request an extension at KIU Central Library."
            )

        new_id = _next_id(conn, "notifications", "NTF-", 101)
        conn.execute(
            "INSERT INTO notifications (id, title, message, type, tag, image, createdAt) VALUES (?, ?, ?, 'warning', 'Notice', '', ?)",
            (new_id, title, msg_body, _utc_today()),
        )
        notif = conn.execute("SELECT * FROM notifications WHERE id = ?", (new_id,)).fetchone()

        sent_msg = None
        student_user_id = _rget(row, "studentUserId")
        if not student_user_id and _rget(row, "studentId"):
            stu_row = conn.execute(
                "SELECT id FROM users WHERE LOWER(TRIM(studentId)) = LOWER(TRIM(?)) AND role = 'student'",
                (row["studentId"],),
            ).fetchone()
            if stu_row:
                student_user_id = stu_row["id"]
        if student_user_id:
            sender_name = (admin_user or {}).get("fullName") or "KIU Central Library Desk"
            sender_role = str((admin_user or {}).get("role") or "admin").title()
            sent_msg = _insert_student_message(
                conn,
                student_user_id,
                row["studentId"],
                sender_name,
                sender_role,
                resolved_cat,
                title,
                msg_body,
                resolved_fine,
            )

        res = dict(notif) if notif else {"id": new_id, "title": title, "message": msg_body}
        if sent_msg:
            res["studentMessage"] = sent_msg
        return res


def list_pending_borrow_book_ids(user: dict[str, Any]) -> list[str]:
    sid = str((user or {}).get("studentId") or "").strip()
    if not sid:
        return []
    with get_connection() as conn:
        _sync_overdue_notifications(conn)
        rows = conn.execute(
            "SELECT bookId FROM borrowings WHERE studentId = ? AND status = 'Pending Approval'",
            (sid,),
        ).fetchall()
        return [str(r["bookId"]) for r in rows]


def request_online_borrowing(user: dict[str, Any], payload: dict[str, Any]) -> dict[str, Any]:
    if not user or user.get("role") != "student":
        raise ValueError("Only logged-in student accounts can submit online borrowing requests")
    if str(user.get("suspension_status") or "Active").strip() == "Suspended":
        raise ValueError("Your student portal is currently suspended. Resolve your suspension notice before borrowing.")
    student_id = str(user.get("studentId") or "").strip()
    if not student_id:
        raise ValueError("Your student account does not have a Student ID assigned")

    book_id = str(payload.get("bookId") or "").strip()
    pickup_date = str(payload.get("pickupDate") or payload.get("issueDate") or _utc_today()).strip()[:10]
    pickup_note = str(payload.get("pickupNote") or payload.get("pickup_note") or "").strip()
    raw_days = payload.get("requestedDays") if payload.get("requestedDays") is not None else payload.get("requested_days")
    try:
        requested_days = int(raw_days if raw_days not in (None, "") else 7)
    except (TypeError, ValueError):
        raise ValueError("Borrowing duration must be a whole number of days between 1 and 30.")
    if requested_days < 1 or requested_days > 30:
        raise ValueError("Borrowing duration must be between 1 and 30 days.")
    extended_reason = str(payload.get("extendedReason") or payload.get("extended_reason") or "").strip()
    if requested_days > 7 and not extended_reason:
        raise ValueError("A valid reason is required for extended borrowings exceeding 7 days.")
    extra_fee = max(10, (requested_days - 7) * 10) if requested_days > 7 else 0
    if not book_id:
        raise ValueError("Book ID is required")

    try:
        base_dt = datetime.strptime(pickup_date, "%Y-%m-%d").date()
    except ValueError:
        base_dt = datetime.now(timezone.utc).date()
        pickup_date = base_dt.strftime("%Y-%m-%d")
    due_date = (base_dt + timedelta(days=requested_days)).strftime("%Y-%m-%d")

    with get_connection() as conn:
        book = conn.execute("SELECT * FROM books WHERE id = ?", (book_id,)).fetchone()
        if not book:
            raise ValueError("Book not found")
        if str(book["resourceType"] or "Book").strip().lower() != "book":
            raise ValueError("Only physical library books can be borrowed online (digital items are downloadable)")
        if str(book["status"] or "").strip() != "Available":
            raise ValueError("This book is currently borrowed and unavailable for online booking")

        dup = conn.execute(
            "SELECT id FROM borrowings WHERE studentId = ? AND bookId = ? AND status = 'Pending Approval'",
            (student_id, book_id),
        ).fetchone()
        if dup:
            raise ValueError("You already have a pending online borrowing request for this book.")

        new_id = _next_id(conn, "borrowings", "BR-", 1021)
        conn.execute(
            """
            INSERT INTO borrowings (
                id, studentId, bookId, issueDate, dueDate, returnDate, status,
                pickup_note, pickup_status, fine_amount, requested_days, extended_reason, extra_fee, overdue_notified, staff_return_verified
            )
            VALUES (?, ?, ?, ?, ?, NULL, 'Pending Approval', ?, 'Awaiting Confirmation', 0, ?, ?, ?, 0, 0)
            """,
            (new_id, student_id, book_id, pickup_date, due_date, pickup_note, requested_days, extended_reason, extra_fee),
        )
        row = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor, bk.isbn AS bookIsbn,
                   u.fullName AS studentName
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON b.studentId = u.studentId
            WHERE b.id = ?
            """,
            (new_id,),
        ).fetchone()
        return dict(row)


def approve_borrowing_request(borrowing_id: str, admin_user: dict[str, Any] | None = None) -> dict[str, Any] | None:
    today_d = datetime.now(timezone.utc).date()
    today_str = today_d.strftime("%Y-%m-%d")

    with get_connection() as conn:
        bid = _resolve_record_id(conn, "borrowings", borrowing_id, "BR-")
        if not bid:
            return None
        row = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, bk.status AS bookCurrentStatus,
                   u.id AS studentUserId, u.fullName AS studentName
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON LOWER(TRIM(b.studentId)) = LOWER(TRIM(u.studentId))
            WHERE b.id = ?
            """,
            (bid,),
        ).fetchone()
        if not row:
            return None
        if str(_rget(row, "status") or "").strip() != "Pending Approval":
            raise ValueError("Only Pending Approval borrowing requests can be confirmed")
        if str(_rget(row, "bookCurrentStatus") or "").strip() != "Available":
            raise ValueError("This physical book was already checked out to another member")

        requested_days = int(_rget(row, "requested_days") or 7)
        if requested_days < 1 or requested_days > 30:
            requested_days = 7
        extra_fee = int(_rget(row, "extra_fee") or 0)
        if requested_days > 7:
            actor_role = str((admin_user or {}).get("role") or "").strip()
            actor_duty = str((admin_user or {}).get("staff_duty") or "").strip()
            if actor_role != "admin" and not (actor_role == "staff" and actor_duty == "Circulation Desk"):
                raise ValueError("Extended borrowings (> 7 days) require approval by Circulation Desk Staff or Admin.")

        due_str = (today_d + timedelta(days=requested_days)).strftime("%Y-%m-%d")

        conn.execute(
            """
            UPDATE borrowings
            SET status = 'Active', pickup_status = 'Ready for Library Pickup',
                issueDate = ?, dueDate = ?, overdue_notified = 0
            WHERE id = ?
            """,
            (today_str, due_str, bid),
        )
        conn.execute("UPDATE books SET status = 'Borrowed' WHERE id = ?", (row["bookId"],))

        sender_name = (admin_user or {}).get("fullName") or "KIU Central Library Staff"
        sender_role = str((admin_user or {}).get("role") or "admin").title()
        book_title = _rget(row, "bookTitle") or _rget(row, "bookId")
        student_user_id = _rget(row, "studentUserId")
        if not student_user_id and _rget(row, "studentId"):
            stu_row = conn.execute(
                "SELECT id FROM users WHERE LOWER(TRIM(studentId)) = LOWER(TRIM(?)) AND role = 'student'",
                (row["studentId"],),
            ).fetchone()
            if stu_row:
                student_user_id = stu_row["id"]
        if student_user_id:
            fee_note = f" | Extended Borrowing Fee: Rs. {extra_fee:,}" if extra_fee > 0 else ""
            subject = f"Borrowing Confirmed — Ready for Pickup: {book_title}"
            body = (
                f"Good news, {_rget(row, 'studentName') or _rget(row, 'studentId')}! Your online borrowing request ({bid}) for "
                f"\"{book_title}\" has been confirmed by {sender_name}.\n\n"
                f"Please collect the physical book from the KIU Central Library circulation desk. "
                f"Borrowing Duration: {requested_days} days{fee_note} | Issue Date: {_fmt_dd_mmm_yyyy(today_str)} | Return Due Date: {_fmt_dd_mmm_yyyy(due_str)}."
            )
            _insert_student_message(
                conn,
                student_user_id,
                _rget(row, "studentId") or "",
                sender_name,
                sender_role,
                "Borrowing",
                subject,
                body,
                float(extra_fee),
            )

        updated = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor, bk.isbn AS bookIsbn,
                   u.fullName AS studentName
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON LOWER(TRIM(b.studentId)) = LOWER(TRIM(u.studentId))
            WHERE b.id = ?
            """,
            (bid,),
        ).fetchone()
        return dict(updated) if updated else None


def reject_borrowing_request(borrowing_id: str, admin_user: dict[str, Any] | None = None, reason: str = "") -> dict[str, Any] | None:
    reason_clean = str(reason or "").strip() or "This copy is currently reserved for course reserve or shelf inspection."
    with get_connection() as conn:
        bid = _resolve_record_id(conn, "borrowings", borrowing_id, "BR-")
        if not bid:
            return None
        row = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, u.id AS studentUserId, u.fullName AS studentName
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON LOWER(TRIM(b.studentId)) = LOWER(TRIM(u.studentId))
            WHERE b.id = ?
            """,
            (bid,),
        ).fetchone()
        if not row:
            return None
        if str(_rget(row, "status") or "").strip() != "Pending Approval":
            raise ValueError("Only Pending Approval requests can be declined")

        conn.execute(
            "UPDATE borrowings SET status = 'Rejected', pickup_status = 'Declined', returnDate = ? WHERE id = ?",
            (_utc_today(), bid),
        )
        sender_name = (admin_user or {}).get("fullName") or "KIU Central Library Staff"
        sender_role = str((admin_user or {}).get("role") or "admin").title()
        book_title = _rget(row, "bookTitle") or _rget(row, "bookId")
        student_user_id = _rget(row, "studentUserId")
        if not student_user_id and _rget(row, "studentId"):
            stu_row = conn.execute(
                "SELECT id FROM users WHERE LOWER(TRIM(studentId)) = LOWER(TRIM(?)) AND role = 'student'",
                (row["studentId"],),
            ).fetchone()
            if stu_row:
                student_user_id = stu_row["id"]
        if student_user_id:
            subject = f"Online Borrowing Request Declined: {book_title}"
            body = (
                f"Hello {_rget(row, 'studentName') or _rget(row, 'studentId')}, your online borrowing request ({bid}) for "
                f"\"{book_title}\" could not be confirmed at this time.\n\nReason: {reason_clean}"
            )
            _insert_student_message(
                conn,
                student_user_id,
                _rget(row, "studentId") or "",
                sender_name,
                sender_role,
                "Borrowing",
                subject,
                body,
                0.0,
            )

        updated = conn.execute(
            """
            SELECT b.*, bk.title AS bookTitle, u.fullName AS studentName
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON LOWER(TRIM(b.studentId)) = LOWER(TRIM(u.studentId))
            WHERE b.id = ?
            """,
            (bid,),
        ).fetchone()
        return dict(updated) if updated else None


def list_all_book_requests_admin(status: str | None = None, query: str | None = None) -> list[dict[str, Any]]:
    sql = "SELECT * FROM book_requests WHERE 1=1"
    params: list[Any] = []
    if status and status.strip():
        sql += " AND LOWER(TRIM(status)) = LOWER(?)"
        params.append(status.strip())
    if query and query.strip():
        like = f"%{query.strip()}%"
        sql += " AND (bookTitle LIKE ? OR author LIKE ? OR studentName LIKE ? OR studentId LIKE ?)"
        params.extend([like, like, like, like])
    sql += " ORDER BY createdAt DESC, id DESC"
    with get_connection() as conn:
        return [dict(r) for r in conn.execute(sql, params).fetchall()]


def update_book_request_status(
    req_id: str,
    new_status: str,
    admin_user: dict[str, Any] | None = None,
    note: str = "",
) -> dict[str, Any] | None:
    valid_statuses = ("Received", "Under Processing", "Done", "Fulfilled", "Declined")
    status_clean = str(new_status or "").strip()
    if status_clean not in valid_statuses:
        raise ValueError(f"Status must be one of: {', '.join(valid_statuses)}")

    note_clean = str(note or "").strip()
    with get_connection() as conn:
        resolved_req_id = _resolve_record_id(conn, "book_requests", req_id, "REQ-")
        if not resolved_req_id:
            return None
        existing = conn.execute("SELECT * FROM book_requests WHERE id = ?", (resolved_req_id,)).fetchone()
        if not existing:
            return None
        conn.execute("UPDATE book_requests SET status = ? WHERE id = ?", (status_clean, resolved_req_id))

        sender_name = (admin_user or {}).get("fullName") or "KIU Acquisitions Desk"
        sender_role = str((admin_user or {}).get("role") or "admin").title()
        title = existing["bookTitle"]
        status_notes = {
            "Received": "Your book request has been logged by KIU Central Library Acquisitions.",
            "Under Processing": "Your book request is currently under acquisition / cataloging review.",
            "Done": "Good news! Your requested title has been acquired and added to KIU Smart Library.",
            "Fulfilled": "Good news! Your requested resource has been added to KIU Smart Library and is now available in the catalog.",
            "Declined": "Your requested title could not be procured in the current acquisition cycle.",
        }
        body = (
            f"Book Request Update ({resolved_req_id}) for \"{title}\" by {existing['author']}:\n"
            f"New Status: {status_clean}. {status_notes[status_clean]}"
        )
        if note_clean:
            body += f"\n\nStaff Note: {note_clean}"

        if _rget(existing, "userId"):
            _insert_student_message(
                conn,
                existing["userId"],
                _rget(existing, "studentId") or "",
                sender_name,
                sender_role,
                "Book Request",
                f"Book Request {status_clean}: {title}",
                body,
                0.0,
            )
        row = conn.execute("SELECT * FROM book_requests WHERE id = ?", (resolved_req_id,)).fetchone()
        return dict(row) if row else None


def send_student_message(admin_user: dict[str, Any] | None, payload: dict[str, Any]) -> dict[str, Any]:
    target_user_id = str(payload.get("studentUserId") or payload.get("student_user_id") or "").strip()
    target_sid = str(payload.get("studentId") or payload.get("student_id_code") or "").strip()
    category = _normalize_message_category(payload.get("category"))
    subject = str(payload.get("subject") or "").strip()
    body = str(payload.get("body") or "").strip()
    fine_amount = max(0.0, _safe_float(payload.get("fineAmount") or payload.get("fine_amount"), 0.0))

    if not subject or not body:
        raise ValueError("Message subject and body are required")

    with get_connection() as conn:
        stu = None
        if target_user_id:
            resolved_uid = _resolve_record_id(conn, "users", target_user_id, "USR-")
            if resolved_uid:
                stu = conn.execute("SELECT * FROM users WHERE id = ? AND role = 'student'", (resolved_uid,)).fetchone()
        if not stu and target_sid:
            stu = conn.execute(
                "SELECT * FROM users WHERE LOWER(TRIM(studentId)) = LOWER(TRIM(?)) AND role = 'student'",
                (target_sid,),
            ).fetchone()
        if not stu:
            raise ValueError("Target student account was not found")

        sender_name = (admin_user or {}).get("fullName") or "KIU Central Library"
        sender_role = str((admin_user or {}).get("role") or "admin").title()
        return _insert_student_message(
            conn,
            stu["id"],
            _rget(stu, "studentId") or "",
            sender_name,
            sender_role,
            category,
            subject,
            body,
            fine_amount,
        )


def list_student_messages(user_id: str) -> dict[str, Any]:
    with get_connection() as conn:
        _sync_overdue_notifications(conn)
        rows = conn.execute(
            "SELECT * FROM messages WHERE student_user_id = ? ORDER BY created_at DESC, id DESC",
            (user_id,),
        ).fetchall()
        msgs = [dict(r) for r in rows]
        unread = sum(1 for m in msgs if int(m.get("is_read") or 0) == 0)
        return {"messages": msgs, "unreadCount": unread}


def mark_message_read(user_id: str, msg_id: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        if msg_id == "all":
            conn.execute("UPDATE messages SET is_read = 1 WHERE student_user_id = ?", (user_id,))
            return {"unreadCount": 0}
        cur = conn.execute(
            "UPDATE messages SET is_read = 1 WHERE id = ? AND student_user_id = ?",
            (msg_id, user_id),
        )
        if cur.rowcount == 0:
            return None
        unread = conn.execute(
            "SELECT COUNT(*) FROM messages WHERE student_user_id = ? AND is_read = 0",
            (user_id,),
        ).fetchone()[0]
        return {"id": msg_id, "is_read": 1, "unreadCount": unread}


def list_sent_messages_admin(limit: int = 60) -> list[dict[str, Any]]:
    with get_connection() as conn:
        _sync_overdue_notifications(conn)
        rows = conn.execute(
            """
            SELECT m.*, u.fullName AS studentName
            FROM messages m
            LEFT JOIN users u ON m.student_user_id = u.id
            ORDER BY m.created_at DESC, m.id DESC
            LIMIT ?
            """,
            (max(1, min(200, int(limit or 60))),),
        ).fetchall()
        return [dict(r) for r in rows]


def get_admin_summary_counts() -> dict[str, int]:
    today_str = _utc_today()
    with get_connection() as conn:
        pending_borrowings = conn.execute(
            "SELECT COUNT(*) FROM borrowings WHERE status = 'Pending Approval'"
        ).fetchone()[0]
        active_borrowings = conn.execute(
            "SELECT COUNT(*) FROM borrowings WHERE status IN ('Active', 'Due Soon', 'Overdue')"
        ).fetchone()[0]
        overdue_borrowings = conn.execute(
            "SELECT COUNT(*) FROM borrowings WHERE status IN ('Active', 'Due Soon', 'Overdue') AND COALESCE(returnDate, '') = '' AND substr(dueDate, 1, 10) < ?",
            (today_str,),
        ).fetchone()[0]
        pending_book_requests = conn.execute(
            "SELECT COUNT(*) FROM book_requests WHERE status IN ('Received', 'Under Processing')"
        ).fetchone()[0]
        total_students = conn.execute(
            "SELECT COUNT(*) FROM users WHERE role = 'student'"
        ).fetchone()[0]
        pending_verifications = conn.execute(
            "SELECT COUNT(*) FROM users WHERE role = 'student' AND COALESCE(verification_status, 'Verified') = 'Pending Verification'"
        ).fetchone()[0]
        open_inquiries = conn.execute(
            "SELECT COUNT(*) FROM contact_inquiries WHERE COALESCE(status, 'Open') = 'Open'"
        ).fetchone()[0]
        total_catalog = conn.execute("SELECT COUNT(*) FROM books").fetchone()[0]
        sent_messages = conn.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
        pending_violations = conn.execute(
            "SELECT COUNT(*) FROM violation_reports WHERE COALESCE(status, 'Pending Review') = 'Pending Review'"
        ).fetchone()[0]
        pending_appeals = conn.execute(
            "SELECT COUNT(*) FROM suspension_appeals WHERE COALESCE(admin_status, 'Pending') = 'Pending'"
        ).fetchone()[0]
        suspended_students = conn.execute(
            "SELECT COUNT(*) FROM users WHERE role = 'student' AND COALESCE(suspension_status, 'Active') = 'Suspended'"
        ).fetchone()[0]
        staff_clearance_queue = conn.execute(
            "SELECT COUNT(*) FROM suspension_appeals WHERE appeal_type = 'overdue_clearance' AND COALESCE(staff_approved, 0) = 0 AND COALESCE(admin_status, 'Pending') = 'Pending'"
        ).fetchone()[0]
        five_days_ago = (datetime.now(timezone.utc).date() - timedelta(days=5)).strftime("%Y-%m-%d")
        overdue_eligible = conn.execute(
            """
            SELECT COUNT(DISTINCT b.studentId) FROM borrowings b
            LEFT JOIN users u ON LOWER(TRIM(b.studentId)) = LOWER(TRIM(u.studentId)) AND u.role = 'student'
            WHERE b.status IN ('Active', 'Due Soon', 'Overdue')
              AND COALESCE(b.returnDate, '') = ''
              AND substr(b.dueDate, 1, 10) < ?
              AND COALESCE(u.suspension_status, 'Active') != 'Suspended'
            """,
            (five_days_ago,),
        ).fetchone()[0]
    return {
        "pendingBorrowings": pending_borrowings,
        "activeBorrowings": active_borrowings,
        "overdueBorrowings": overdue_borrowings,
        "pendingBookRequests": pending_book_requests,
        "totalStudents": total_students,
        "pendingVerifications": pending_verifications,
        "openInquiries": open_inquiries,
        "totalCatalog": total_catalog,
        "sentMessages": sent_messages,
        "pendingViolations": pending_violations,
        "pendingAppeals": pending_appeals,
        "suspendedStudents": suspended_students,
        "staffClearanceQueue": staff_clearance_queue,
        "suspensionsAttentionCount": pending_appeals + pending_violations + overdue_eligible,
    }


# --- Public Contact Inquiries, Management Analytics & CSV Exports ---


def create_contact_inquiry(payload: dict[str, Any]) -> dict[str, Any]:
    name = str(payload.get("name") or "").strip()
    email = str(payload.get("email") or "").strip().lower()
    student_id_raw = str(payload.get("studentId") or "").strip()
    subject = str(payload.get("subject") or "").strip()
    message = str(payload.get("message") or "").strip()

    if not name or not email or "@" not in email or "." not in email.split("@")[-1]:
        raise ValueError("Please provide your full name and a valid email address.")
    if not subject or not message:
        raise ValueError("Please provide both a subject and message.")

    student_id = normalize_student_id(student_id_raw) if student_id_raw else ""
    inq_id = f"INQ-{secrets.token_hex(4).upper()}"
    created_at = _utc_iso()

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO contact_inquiries (id, name, email, student_id, subject, message, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (inq_id, name, email, student_id, subject, message, created_at),
        )
        row = conn.execute("SELECT * FROM contact_inquiries WHERE id = ?", (inq_id,)).fetchone()
        return dict(row)


def get_management_analytics() -> dict[str, Any]:
    today_str = _utc_today()
    with get_connection() as conn:
        total_catalog = conn.execute("SELECT COUNT(*) FROM books").fetchone()[0]
        physical_books = conn.execute("SELECT COUNT(*) FROM books WHERE resourceType = 'Book'").fetchone()[0]
        digital_resources = conn.execute("SELECT COUNT(*) FROM books WHERE resourceType != 'Book'").fetchone()[0]
        available_physical = conn.execute(
            "SELECT COUNT(*) FROM books WHERE resourceType = 'Book' AND status = 'Available'"
        ).fetchone()[0]
        borrowed_physical = conn.execute(
            "SELECT COUNT(*) FROM books WHERE resourceType = 'Book' AND status = 'Borrowed'"
        ).fetchone()[0]

        total_students = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'student'").fetchone()[0]
        active_students = conn.execute(
            "SELECT COUNT(*) FROM users WHERE role = 'student' AND status = 'Active'"
        ).fetchone()[0]
        pending_verifications = conn.execute(
            "SELECT COUNT(*) FROM users WHERE role = 'student' AND COALESCE(verification_status, 'Verified') = 'Pending Verification'"
        ).fetchone()[0]

        active_borrow_rows = conn.execute(
            "SELECT id, status, dueDate, returnDate, fine_amount FROM borrowings WHERE status IN ('Active', 'Due Soon', 'Overdue')"
        ).fetchall()
        active_borrowings = len(active_borrow_rows)
        borrowed_physical = active_borrowings
        available_physical = max(0, physical_books - borrowed_physical)
        pending_online_bookings = conn.execute(
            "SELECT COUNT(*) FROM borrowings WHERE status = 'Pending Approval'"
        ).fetchone()[0]

        overdue_borrowings = 0
        total_overdue_fines = 0.0
        for r in active_borrow_rows:
            _, over_days, fine_val, is_over = _compute_borrowing_metrics(
                r["dueDate"], r["status"], r["returnDate"]
            )
            if is_over:
                overdue_borrowings += 1
                total_overdue_fines += fine_val

        pending_book_requests = conn.execute(
            "SELECT COUNT(*) FROM book_requests WHERE status IN ('Received', 'Under Processing')"
        ).fetchone()[0]
        unread_messages = conn.execute("SELECT COUNT(*) FROM messages WHERE is_read = 0").fetchone()[0]
        sent_messages = conn.execute("SELECT COUNT(*) FROM messages").fetchone()[0]
        notifications_count = conn.execute("SELECT COUNT(*) FROM notifications").fetchone()[0]
        inquiries_count = conn.execute("SELECT COUNT(*) FROM contact_inquiries").fetchone()[0]

        cat_rows = conn.execute(
            """
            SELECT category,
                   COUNT(*) AS total,
                   SUM(CASE WHEN resourceType = 'Book' THEN 1 ELSE 0 END) AS physical,
                   SUM(CASE WHEN resourceType != 'Book' THEN 1 ELSE 0 END) AS digital,
                   SUM(CASE WHEN resourceType = 'Book' AND status = 'Available' THEN 1 ELSE 0 END) AS available,
                   SUM(CASE WHEN resourceType = 'Book' AND status = 'Borrowed' THEN 1 ELSE 0 END) AS borrowed
            FROM books
            GROUP BY category
            """
        ).fetchall()
        cat_map = {str(r["category"]): dict(r) for r in cat_rows}
        category_breakdown = []
        for cat in CATEGORIES:
            row = cat_map.get(cat, {})
            category_breakdown.append(
                {
                    "category": cat,
                    "total": int(row.get("total") or 0),
                    "physical": int(row.get("physical") or 0),
                    "digital": int(row.get("digital") or 0),
                    "available": int(row.get("available") or 0),
                    "borrowed": int(row.get("borrowed") or 0),
                }
            )

        activity: list[dict[str, Any]] = []
        recent_br = conn.execute(
            """
            SELECT b.id, b.status, b.issueDate, b.returnDate, b.pickup_status,
                   bk.title AS bookTitle, u.fullName AS studentName, b.studentId
            FROM borrowings b
            LEFT JOIN books bk ON b.bookId = bk.id
            LEFT JOIN users u ON b.studentId = u.studentId
            ORDER BY b.id DESC
            LIMIT 8
            """
        ).fetchall()
        for r in recent_br:
            st = str(r["status"] or "")
            ts = str(r["returnDate"] or r["issueDate"] or today_str)
            kind = "Return" if st == "Returned" else "Online Booking" if st == "Pending Approval" else "Borrowing"
            activity.append(
                {
                    "id": r["id"],
                    "kind": kind,
                    "title": f"{kind}: {r['bookTitle'] or r['id']}",
                    "subtitle": f"{r['studentName'] or r['studentId']} ({r['studentId']}) · Status: {st}",
                    "timestamp": ts,
                    "badge": st,
                }
            )

        recent_reqs = conn.execute(
            "SELECT id, studentName, studentId, bookTitle, status, createdAt FROM book_requests ORDER BY id DESC LIMIT 5"
        ).fetchall()
        for req in recent_reqs:
            activity.append(
                {
                    "id": req["id"],
                    "kind": "Book Request",
                    "title": f"Book Request: {req['bookTitle']}",
                    "subtitle": f"{req['studentName']} ({req['studentId'] or 'Student'})",
                    "timestamp": str(req["createdAt"] or today_str),
                    "badge": req["status"],
                }
            )

        recent_stu = conn.execute(
            "SELECT id, fullName, studentId, program, createdAt FROM users WHERE role = 'student' ORDER BY id DESC LIMIT 5"
        ).fetchall()
        for stu in recent_stu:
            activity.append(
                {
                    "id": stu["id"],
                    "kind": "Student Signup",
                    "title": f"Student Account: {stu['fullName']}",
                    "subtitle": f"{stu['studentId'] or 'KIU Student'} · {stu['program'] or 'KIU Program'}",
                    "timestamp": str(stu["createdAt"] or today_str),
                    "badge": "Student",
                }
            )

        recent_msgs = conn.execute(
            "SELECT id, student_id_code, category, subject, created_at FROM messages ORDER BY id DESC LIMIT 5"
        ).fetchall()
        for m in recent_msgs:
            activity.append(
                {
                    "id": m["id"],
                    "kind": "Message Sent",
                    "title": f"Notice ({m['category']}): {m['subject']}",
                    "subtitle": f"Sent to {m['student_id_code'] or 'Student'}",
                    "timestamp": str(m["created_at"] or today_str),
                    "badge": m["category"],
                }
            )

        activity.sort(key=lambda item: str(item.get("timestamp") or ""), reverse=True)

    return {
        "summary": {
            "totalCatalog": total_catalog,
            "physicalBooks": physical_books,
            "digitalResources": digital_resources,
            "availablePhysical": available_physical,
            "borrowedPhysical": borrowed_physical,
            "totalStudents": total_students,
            "activeStudents": active_students,
            "pendingVerifications": pending_verifications,
            "activeBorrowings": active_borrowings,
            "pendingOnlineBookings": pending_online_bookings,
            "overdueBorrowings": overdue_borrowings,
            "totalOverdueFines": round(total_overdue_fines, 2),
            "pendingBookRequests": pending_book_requests,
            "unreadMessages": unread_messages,
            "sentMessages": sent_messages,
            "notificationsCount": notifications_count,
            "inquiriesCount": inquiries_count,
        },
        "categoryBreakdown": category_breakdown,
        "recentActivity": activity[:14],
    }


def export_report_csv(report_type: str) -> tuple[str, str]:
    rtype = str(report_type or "inventory").strip().lower()
    today_str = _utc_today()
    buf = io.StringIO()
    writer = csv.writer(buf)

    with get_connection() as conn:
        if rtype == "inventory":
            writer.writerow(["ID", "Title", "Author", "ISBN", "Category", "Resource Type", "Status", "Added Date"])
            rows = conn.execute(
                "SELECT id, title, author, isbn, category, resourceType, status, addedAt FROM books ORDER BY id ASC"
            ).fetchall()
            for r in rows:
                writer.writerow([r["id"], r["title"], r["author"], r["isbn"], r["category"], r["resourceType"], r["status"], r["addedAt"]])
            filename = f"kiu-library-inventory-{today_str}.csv"

        elif rtype == "borrowings":
            writer.writerow(["Borrowing ID", "Student ID", "Student Name", "Book ID", "Book Title", "Issue Date", "Due Date", "Return Date", "Status", "Pickup Status"])
            rows = conn.execute(
                """
                SELECT b.*, u.fullName AS studentName, bk.title AS bookTitle
                FROM borrowings b
                LEFT JOIN users u ON b.studentId = u.studentId
                LEFT JOIN books bk ON b.bookId = bk.id
                ORDER BY b.issueDate DESC, b.id DESC
                """
            ).fetchall()
            for r in rows:
                writer.writerow([
                    r["id"], r["studentId"], r["studentName"] or "", r["bookId"], r["bookTitle"] or "",
                    r["issueDate"], r["dueDate"], r["returnDate"] or "", r["status"], r["pickup_status"] or "",
                ])
            filename = f"kiu-library-borrowings-{today_str}.csv"

        elif rtype == "overdue_fines":
            writer.writerow(["Borrowing ID", "Student ID", "Student Name", "Student Email", "Book ID", "Book Title", "Due Date", "Days Overdue", "Estimated Fine (PKR)"])
            rows = conn.execute(
                """
                SELECT b.*, u.fullName AS studentName, u.email AS studentEmail, bk.title AS bookTitle
                FROM borrowings b
                LEFT JOIN users u ON b.studentId = u.studentId
                LEFT JOIN books bk ON b.bookId = bk.id
                WHERE b.status IN ('Active', 'Due Soon', 'Overdue')
                ORDER BY b.dueDate ASC
                """
            ).fetchall()
            for r in rows:
                _, over_days, fine_val, is_over = _compute_borrowing_metrics(
                    r["dueDate"], r["status"], r["returnDate"]
                )
                if not is_over:
                    continue
                writer.writerow([
                    r["id"], r["studentId"], r["studentName"] or "", r["studentEmail"] or "",
                    r["bookId"], r["bookTitle"] or "", r["dueDate"], over_days, int(round(fine_val)),
                ])
            filename = f"kiu-library-overdue-fines-{today_str}.csv"

        elif rtype == "students":
            writer.writerow(["Student ID", "Full Name", "Email", "Program", "Department", "Semester", "Status", "Active Borrowings", "Created Date"])
            rows = conn.execute(
                """
                SELECT u.*,
                       (SELECT COUNT(*) FROM borrowings b WHERE b.studentId = u.studentId AND b.status IN ('Active', 'Due Soon', 'Overdue')) AS booksBorrowed
                FROM users u
                WHERE u.role = 'student'
                ORDER BY u.studentId ASC
                """
            ).fetchall()
            for r in rows:
                writer.writerow([
                    r["studentId"] or r["id"], r["fullName"], r["email"], r["program"] or "",
                    r["department"] or "", r["semester"] or "", r["status"], r["booksBorrowed"], r["createdAt"],
                ])
            filename = f"kiu-library-students-{today_str}.csv"

        else:
            raise ValueError("Invalid report type. Expected inventory, borrowings, overdue_fines, or students.")

    return filename, buf.getvalue()


# --- Student Account Verifications, Duty-Based Staff & Inquiries ---


def list_student_verifications(status_filter: str | None = None, query: str | None = None) -> dict[str, Any]:
    with get_connection() as conn:
        _sync_overdue_notifications(conn)
        rows = conn.execute(
            """
            SELECT * FROM users
            WHERE role = 'student'
            ORDER BY
                CASE COALESCE(verification_status, 'Verified')
                    WHEN 'Pending Verification' THEN 0
                    WHEN 'Rejected' THEN 1
                    ELSE 2
                END,
                createdAt DESC,
                id DESC
            """
        ).fetchall()

    all_students = [u for u in (sanitize_user(r) for r in rows) if u is not None]
    counts = {
        "pending": sum(1 for u in all_students if u.get("verification_status") == "Pending Verification"),
        "verified": sum(1 for u in all_students if u.get("verification_status") == "Verified"),
        "rejected": sum(1 for u in all_students if u.get("verification_status") == "Rejected"),
        "total": len(all_students),
    }

    st_filter = (status_filter or "").strip().lower()
    q_clean = (query or "").strip().lower()
    filtered = []
    for u in all_students:
        vs = str(u.get("verification_status") or "Verified").strip().lower()
        if st_filter and st_filter != "all":
            if st_filter in ("pending", "pending verification") and vs != "pending verification":
                continue
            if st_filter == "verified" and vs != "verified":
                continue
            if st_filter == "rejected" and vs != "rejected":
                continue
        if q_clean:
            haystack = " ".join(
                [
                    str(u.get("fullName") or ""),
                    str(u.get("studentId") or ""),
                    str(u.get("email") or ""),
                    str(u.get("program") or ""),
                    str(u.get("department") or ""),
                ]
            ).lower()
            if q_clean not in haystack:
                continue
        filtered.append(u)

    return {"verifications": filtered, "counts": counts}


def approve_student_verification(user_id: str, actor: dict[str, Any] | None = None) -> dict[str, Any] | None:
    actor_name = str((actor or {}).get("fullName") or "KIU Library Administration").strip()
    actor_duty = str((actor or {}).get("staff_duty") or (actor or {}).get("role") or "Administration").strip()
    verified_by_label = f"{actor_name} ({actor_duty})"
    now_iso = _utc_iso()

    with get_connection() as conn:
        uid = _resolve_record_id(conn, "users", user_id, "USR-")
        if not uid:
            return None
        row = conn.execute("SELECT * FROM users WHERE id = ? AND role = 'student'", (uid,)).fetchone()
        if not row:
            return None

        conn.execute(
            """
            UPDATE users
            SET verification_status = 'Verified',
                status = 'Active',
                otpCode = '',
                otpExpiresAt = '',
                verified_by = ?,
                verified_at = ?,
                rejection_reason = ''
            WHERE id = ?
            """,
            (verified_by_label, now_iso, uid),
        )
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()

        sid_code = str(_rget(row, "studentId") or "").strip()
        welcome_subject = f"Welcome to KIU Smart Library — Portal Assigned ({sid_code or row['fullName']})"
        welcome_body = (
            f"Assalam-o-Alaikum {row['fullName']}, your KIU Smart Library student registration ({sid_code}) "
            f"has been verified by {verified_by_label}. Full Student Portal access—including the Books Catalog, "
            f"Online Book Borrowing, Bookmarks, and Book Requests—has now been assigned to your account."
        )
        welcome_msg = _insert_student_message(
            conn,
            uid,
            sid_code,
            actor_name,
            actor_duty if actor_duty != "Super Admin" else "Admin",
            "General",
            welcome_subject,
            welcome_body,
            0.0,
        )
        return {"user": sanitize_user(updated), "welcomeMessage": welcome_msg}


def reject_student_verification(
    user_id: str,
    actor: dict[str, Any] | None = None,
    reason: str = "",
) -> dict[str, Any] | None:
    actor_name = str((actor or {}).get("fullName") or "KIU Library Administration").strip()
    actor_duty = str((actor or {}).get("staff_duty") or (actor or {}).get("role") or "Administration").strip()
    verified_by_label = f"{actor_name} ({actor_duty})"
    clean_reason = str(reason or "").strip() or "Registration details could not be verified by KIU Library Administration."
    now_iso = _utc_iso()

    with get_connection() as conn:
        uid = _resolve_record_id(conn, "users", user_id, "USR-")
        if not uid:
            return None
        row = conn.execute("SELECT * FROM users WHERE id = ? AND role = 'student'", (uid,)).fetchone()
        if not row:
            return None

        conn.execute(
            """
            UPDATE users
            SET verification_status = 'Rejected',
                status = 'Inactive',
                verified_by = ?,
                verified_at = ?,
                rejection_reason = ?
            WHERE id = ?
            """,
            (verified_by_label, now_iso, clean_reason, uid),
        )
        conn.execute("DELETE FROM sessions WHERE userId = ?", (uid,))
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        return sanitize_user(updated)


def list_staff_accounts() -> list[dict[str, Any]]:
    with get_connection() as conn:
        _sync_overdue_notifications(conn)
        rows = conn.execute(
            """
            SELECT * FROM users
            WHERE role IN ('admin', 'staff')
            ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END, id ASC
            """
        ).fetchall()
    return [u for u in (sanitize_user(r) for r in rows) if u is not None]


def update_staff_duty(
    user_id: str,
    staff_duty: str,
    status_val: str | None = None,
) -> dict[str, Any] | None:
    uid = str(user_id or "").strip()
    duty = str(staff_duty or "").strip()
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ? AND role IN ('admin', 'staff')", (uid,)).fetchone()
        if not row:
            return None
        if row["role"] == "admin":
            if duty not in ("Super Admin", *VALID_STAFF_DUTIES):
                raise ValueError("Invalid duty selection.")
            program_label = "Library Administration" if duty == "Super Admin" else f"{duty} Section"
        else:
            if duty not in VALID_STAFF_DUTIES:
                raise ValueError("Duty must be Circulation Desk, Technical & Cataloging, or Reference & Student Support.")
            program_label = f"{duty} Section"

        next_status = str(status_val or row["status"] or "Active").strip()
        if next_status not in ("Active", "Inactive"):
            raise ValueError("Status must be Active or Inactive.")

        conn.execute(
            "UPDATE users SET staff_duty = ?, program = ?, status = ? WHERE id = ?",
            (duty, program_label, next_status, uid),
        )
        if next_status == "Inactive":
            conn.execute("DELETE FROM sessions WHERE userId = ?", (uid,))
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        return sanitize_user(updated)


def list_contact_inquiries(status_filter: str | None = None, query: str | None = None) -> list[dict[str, Any]]:
    with get_connection() as conn:
        _sync_overdue_notifications(conn)
        rows = conn.execute(
            """
            SELECT * FROM contact_inquiries
            ORDER BY
                CASE COALESCE(status, 'Open') WHEN 'Open' THEN 0 WHEN 'Reviewed' THEN 1 ELSE 2 END,
                created_at DESC,
                id DESC
            """
        ).fetchall()

    st_clean = (status_filter or "").strip().lower()
    q_clean = (query or "").strip().lower()
    results = []
    for r in rows:
        item = dict(r)
        if not item.get("status"):
            item["status"] = "Open"
        if st_clean and st_clean != "all" and str(item["status"]).lower() != st_clean:
            continue
        if q_clean:
            hay = " ".join(
                [
                    str(item.get("name") or ""),
                    str(item.get("email") or ""),
                    str(item.get("student_id") or ""),
                    str(item.get("subject") or ""),
                    str(item.get("message") or ""),
                ]
            ).lower()
            if q_clean not in hay:
                continue
        results.append(item)
    return results


def update_contact_inquiry_status(
    inq_id: str,
    status_val: str,
    staff_user: dict[str, Any] | None = None,
    staff_note: str = "",
) -> dict[str, Any] | None:
    clean_status = str(status_val or "").strip()
    if clean_status not in ("Open", "Reviewed", "Resolved"):
        raise ValueError("Inquiry status must be Open, Reviewed, or Resolved.")
    actor_name = str((staff_user or {}).get("fullName") or "Reference Staff").strip()
    now_iso = _utc_iso()
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM contact_inquiries WHERE id = ?", (inq_id,)).fetchone()
        if not row:
            return None
        conn.execute(
            """
            UPDATE contact_inquiries
            SET status = ?,
                staff_note = COALESCE(NULLIF(?, ''), staff_note),
                resolved_by = ?,
                resolved_at = ?
            WHERE id = ?
            """,
            (clean_status, str(staff_note or "").strip(), actor_name, now_iso, inq_id),
        )
        updated = conn.execute("SELECT * FROM contact_inquiries WHERE id = ?", (inq_id,)).fetchone()
        return dict(updated)


def _resolve_student_row(conn: Any, target: str) -> Any:
    raw = str(target or "").strip()
    if not raw:
        return None
    uid = _resolve_record_id(conn, "users", raw, "USR-")
    if uid:
        row = conn.execute("SELECT * FROM users WHERE id = ? AND role = 'student'", (uid,)).fetchone()
        if row:
            return row
    return conn.execute(
        "SELECT * FROM users WHERE LOWER(TRIM(studentId)) = LOWER(TRIM(?)) AND role = 'student'",
        (raw,),
    ).fetchone()


def create_violation_report(
    reporter_user: dict[str, Any],
    student_target: str,
    reason: str,
    details: str = "",
) -> dict[str, Any]:
    clean_reason = str(reason or "").strip()
    clean_details = str(details or "").strip()
    if not clean_reason:
        raise ValueError("Violation category/reason is required.")
    with get_connection() as conn:
        stu = _resolve_student_row(conn, student_target)
        if not stu:
            raise ValueError("Target student account not found.")
        new_id = f"VR-{secrets.token_hex(4).upper()}"
        now_iso = _utc_iso()
        conn.execute(
            """
            INSERT INTO violation_reports (
                id, student_id, reported_by_id, reported_by_name, reason, details, status, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, 'Pending Review', ?)
            """,
            (
                new_id,
                stu["id"],
                str(reporter_user.get("id") or ""),
                str(reporter_user.get("fullName") or "Library Staff"),
                clean_reason,
                clean_details,
                now_iso,
            ),
        )
        row = conn.execute(
            """
            SELECT vr.*, u.fullName AS studentName, u.studentId AS studentCode, u.email AS studentEmail,
                   u.department AS studentDepartment, COALESCE(u.suspension_status, 'Active') AS suspensionStatus
            FROM violation_reports vr
            LEFT JOIN users u ON vr.student_id = u.id
            WHERE vr.id = ?
            """,
            (new_id,),
        ).fetchone()
        return dict(row)


def list_violation_reports_admin(status_filter: str | None = None) -> list[dict[str, Any]]:
    st_clean = str(status_filter or "").strip()
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT vr.*, u.fullName AS studentName, u.studentId AS studentCode, u.email AS studentEmail,
                   u.department AS studentDepartment, COALESCE(u.suspension_status, 'Active') AS suspensionStatus,
                   COALESCE(u.suspension_type, '') AS suspensionType,
                   COALESCE(rep.staff_duty, 'Library Staff') AS reporterDuty
            FROM violation_reports vr
            LEFT JOIN users u ON vr.student_id = u.id
            LEFT JOIN users rep ON vr.reported_by_id = rep.id
            ORDER BY CASE COALESCE(vr.status, 'Pending Review') WHEN 'Pending Review' THEN 0 ELSE 1 END,
                     vr.created_at DESC, vr.id DESC
            """
        ).fetchall()
    out = [dict(r) for r in rows]
    if st_clean and st_clean.lower() != "all":
        out = [r for r in out if str(r.get("status") or "").lower() == st_clean.lower()]
    return out


def dismiss_violation_report(report_id: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM violation_reports WHERE id = ?", (report_id,)).fetchone()
        if not row:
            return None
        conn.execute("UPDATE violation_reports SET status = 'Dismissed' WHERE id = ?", (report_id,))
        updated = conn.execute("SELECT * FROM violation_reports WHERE id = ?", (report_id,)).fetchone()
        return dict(updated)


def suspend_student_portal(
    student_target: str,
    suspension_type: str,
    reason: str,
    admin_user: dict[str, Any],
    report_id: str | None = None,
    overdue_fine: int = 0,
    extra_fee: int = 0,
) -> dict[str, Any] | None:
    stype = str(suspension_type or "").strip().lower()
    if stype not in ("overdue", "violation"):
        raise ValueError("Suspension type must be 'overdue' or 'violation'.")
    clean_reason = str(reason or "").strip()
    if not clean_reason:
        raise ValueError("A valid suspension reason is required.")
    fine_val = max(0, int(overdue_fine or 0))
    extra_val = max(0, int(extra_fee or 0))
    total_fee_val = fine_val + extra_val
    admin_name = str((admin_user or {}).get("fullName") or "KIU Library Administration").strip()
    now_str = _utc_today()

    with get_connection() as conn:
        stu = _resolve_student_row(conn, student_target)
        if not stu:
            return None
        conn.execute(
            """
            UPDATE users
            SET suspension_status = 'Suspended',
                suspension_type = ?,
                suspension_reason = ?,
                suspended_by = ?,
                suspended_at = ?
            WHERE id = ?
            """,
            (stype, clean_reason, admin_name, now_str, stu["id"]),
        )
        if report_id:
            conn.execute("UPDATE violation_reports SET status = 'Suspended' WHERE id = ?", (report_id,))
        elif stype == "violation":
            conn.execute(
                "UPDATE violation_reports SET status = 'Suspended' WHERE student_id = ? AND status = 'Pending Review'",
                (stu["id"],),
            )

        msg_cat = "Overdue Fine" if stype == "overdue" else "General"
        type_label = "Overdue Account Hold" if stype == "overdue" else "Policy Violation Suspension"
        fee_line = (
            f"\nOverdue Fine: Rs. {fine_val} | Extra Fee: Rs. {extra_val} | Total Due: Rs. {total_fee_val}"
            if stype == "overdue" and total_fee_val > 0
            else ""
        )
        _insert_student_message(
            conn,
            stu["id"],
            _rget(stu, "studentId") or "",
            admin_name,
            "Admin",
            msg_cat,
            f"Student Portal Suspended ({type_label})",
            f"Your KIU Smart Library Student Portal was suspended on {_fmt_dd_mmm_yyyy(now_str)}.\n\n"
            f"Reason: {clean_reason}{fee_line}\n\n"
            f"Sign in to your Student Portal to view the reactivation requirements.",
            float(total_fee_val),
        )
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (stu["id"],)).fetchone()
        return sanitize_user(updated)


def get_student_suspension_context(user_id: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        user_row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not user_row:
            return None
        user = sanitize_user(user_row)
        student_code = str((user or {}).get("studentId") or "").strip()
        overdue_loans: list[dict[str, Any]] = []
        if student_code:
            _sync_overdue_notifications(conn, student_code)
            rows = conn.execute(
                """
                SELECT b.*, bk.title AS bookTitle, bk.author AS bookAuthor
                FROM borrowings b
                LEFT JOIN books bk ON b.bookId = bk.id
                WHERE LOWER(TRIM(b.studentId)) = LOWER(TRIM(?))
                  AND (
                    b.status IN ('Active', 'Due Soon', 'Overdue')
                    OR (
                      b.status = 'Returned'
                      AND COALESCE(b.staff_return_verified, 0) = 0
                      AND (COALESCE(b.fine_amount, 0) > 0 OR COALESCE(b.extra_fee, 0) > 0)
                    )
                  )
                ORDER BY b.dueDate ASC
                """,
                (student_code,),
            ).fetchall()
            for r in rows:
                item = dict(r)
                days_rem, days_over, fine_val, is_over = _compute_borrowing_metrics(
                    item.get("dueDate"), item.get("status"), item.get("returnDate")
                )
                computed_fine = max(int(fine_val or 0), int(item.get("fine_amount") or 0))
                extra_fee = int(item.get("extra_fee") or 0)
                if is_over or str(item.get("status")) == "Overdue" or extra_fee > 0 or computed_fine > 0:
                    item["daysRemaining"] = days_rem
                    item["daysOverdue"] = days_over
                    item["overdueFine"] = computed_fine
                    item["extraFee"] = extra_fee
                    item["totalDue"] = computed_fine + extra_fee
                    overdue_loans.append(item)

        if not overdue_loans and str((user or {}).get("suspension_type") or "").strip().lower() == "overdue":
            msg_rows = conn.execute(
                """
                SELECT id, subject, body, fine_amount, created_at
                FROM messages
                WHERE (student_user_id = ? OR LOWER(TRIM(student_id_code)) = LOWER(TRIM(?)))
                  AND COALESCE(fine_amount, 0) > 0
                ORDER BY created_at DESC
                LIMIT 5
                """,
                (user_id, student_code),
            ).fetchall()
            for mr in msg_rows:
                mbody = str(mr["body"] or "")
                m_fine = re.search(r"Overdue Fine:\s*Rs\.?\s*([\d,]+)", mbody, flags=re.IGNORECASE)
                m_extra = re.search(r"Extra Fee:\s*Rs\.?\s*([\d,]+)", mbody, flags=re.IGNORECASE)
                parsed_fine = int(m_fine.group(1).replace(",", "")) if m_fine else int(float(mr["fine_amount"] or 0))
                parsed_extra = int(m_extra.group(1).replace(",", "")) if m_extra else 0
                overdue_loans.append(
                    {
                        "id": str(mr["id"]),
                        "bookTitle": str(mr["subject"] or "Overdue Account Assessment"),
                        "dueDate": str((user or {}).get("suspended_at") or _utc_today()),
                        "daysOverdue": 0,
                        "overdueFine": parsed_fine,
                        "extraFee": parsed_extra,
                        "totalDue": parsed_fine + parsed_extra,
                    }
                )
            if not overdue_loans:
                reason_text = str((user or {}).get("suspension_reason") or "")
                m_days = re.search(r"(\d+)\s*days?\s*overdue", reason_text, flags=re.IGNORECASE)
                m_rs = re.search(r"Rs\.?\s*([\d,]+)", reason_text, flags=re.IGNORECASE)
                if m_days or m_rs:
                    days_val = int(m_days.group(1)) if m_days else 0
                    rs_val = int(m_rs.group(1).replace(",", "")) if m_rs else (days_val * DAILY_OVERDUE_FINE_PKR)
                    overdue_loans.append(
                        {
                            "id": "HOLD-DUE",
                            "bookTitle": "Overdue Circulation Hold",
                            "dueDate": str((user or {}).get("suspended_at") or _utc_today()),
                            "daysOverdue": days_val,
                            "overdueFine": rs_val,
                            "extraFee": 0,
                            "totalDue": rs_val,
                        }
                    )

        appeal_row = conn.execute(
            """
            SELECT id, student_id, appeal_type, student_note, file_name, file_mime,
                   staff_approved, staff_approved_by, staff_approved_at,
                   admin_status, admin_note, created_at
            FROM suspension_appeals
            WHERE student_id = ?
            ORDER BY created_at DESC, id DESC
            LIMIT 1
            """,
            (user_id,),
        ).fetchone()
        return {
            "user": user,
            "overdueLoans": overdue_loans,
            "latestAppeal": dict(appeal_row) if appeal_row else None,
        }


def submit_student_appeal(user: dict[str, Any], payload: dict[str, Any]) -> dict[str, Any]:
    if not user or user.get("role") != "student":
        raise ValueError("Only students can submit reactivation appeals.")
    if str(user.get("suspension_status") or "Active").strip() != "Suspended":
        raise ValueError("Your student portal is not currently suspended.")

    stype = str(user.get("suspension_type") or "overdue").strip().lower()
    appeal_type = "violation_apology" if stype == "violation" else "overdue_clearance"
    student_note = str(payload.get("studentNote") or payload.get("student_note") or "").strip()
    file_name = str(payload.get("fileName") or payload.get("file_name") or "").strip()
    file_mime = str(payload.get("fileMime") or payload.get("file_mime") or "application/octet-stream").strip()
    file_data = str(payload.get("fileDataBase64") or payload.get("file_data_base64") or "").strip()

    if appeal_type == "violation_apology":
        if not file_name or not file_data:
            raise ValueError("Please attach your HOD-signed apology file before submitting.")
        if "," in file_data and file_data.startswith("data:"):
            file_data = file_data.split(",", 1)[1]
        try:
            decoded = base64.b64decode(file_data, validate=True)
        except Exception:
            raise ValueError("Uploaded file could not be decoded cleanly.")
        if len(decoded) > 5 * 1024 * 1024:
            raise ValueError("Uploaded apology file exceeds the 5 MB size limit.")
        if len(decoded) == 0:
            raise ValueError("Uploaded apology file cannot be empty.")
    else:
        file_name = ""
        file_mime = ""
        file_data = ""

    with get_connection() as conn:
        pending_existing = conn.execute(
            "SELECT id FROM suspension_appeals WHERE student_id = ? AND admin_status = 'Pending'",
            (user["id"],),
        ).fetchone()
        if pending_existing:
            raise ValueError("You already have a pending reactivation request under review.")

        new_id = f"APL-{secrets.token_hex(4).upper()}"
        now_iso = _utc_iso()
        conn.execute(
            """
            INSERT INTO suspension_appeals (
                id, student_id, appeal_type, student_note, file_name, file_mime, file_data_base64,
                staff_approved, staff_approved_by, staff_approved_at, admin_status, admin_note, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, 0, '', '', 'Pending', '', ?)
            """,
            (new_id, user["id"], appeal_type, student_note, file_name, file_mime, file_data, now_iso),
        )
        row = conn.execute(
            """
            SELECT id, student_id, appeal_type, student_note, file_name, file_mime,
                   staff_approved, staff_approved_by, staff_approved_at,
                   admin_status, admin_note, created_at
            FROM suspension_appeals
            WHERE id = ?
            """,
            (new_id,),
        ).fetchone()
        return dict(row)


def list_appeals_for_staff() -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT a.id, a.student_id, a.appeal_type, a.student_note,
                   a.staff_approved, a.staff_approved_by, a.staff_approved_at,
                   a.admin_status, a.created_at,
                   u.fullName AS studentName, u.studentId AS studentCode, u.email AS studentEmail,
                   u.department AS studentDepartment, u.suspension_reason AS suspensionReason
            FROM suspension_appeals a
            INNER JOIN users u ON a.student_id = u.id
            WHERE a.appeal_type = 'overdue_clearance'
              AND COALESCE(a.admin_status, 'Pending') = 'Pending'
            ORDER BY COALESCE(a.staff_approved, 0) ASC, a.created_at DESC
            """
        ).fetchall()
        results: list[dict[str, Any]] = []
        for r in rows:
            item = dict(r)
            sc = str(item.get("studentCode") or "").strip()
            loans: list[dict[str, Any]] = []
            if sc:
                l_rows = conn.execute(
                    """
                    SELECT b.id, b.bookId, b.dueDate, b.status, COALESCE(b.extra_fee, 0) AS extra_fee, bk.title AS bookTitle
                    FROM borrowings b
                    LEFT JOIN books bk ON b.bookId = bk.id
                    WHERE LOWER(TRIM(b.studentId)) = LOWER(TRIM(?))
                      AND b.status IN ('Active', 'Due Soon', 'Overdue')
                    """,
                    (sc,),
                ).fetchall()
                for lr in l_rows:
                    ld = dict(lr)
                    _, d_over, f_val, _ = _compute_borrowing_metrics(ld.get("dueDate"), ld.get("status"), None)
                    ld["daysOverdue"] = d_over
                    ld["overdueFine"] = int(f_val or 0)
                    ld["extraFee"] = int(ld.get("extra_fee") or 0)
                    loans.append(ld)
            item["overdueLoans"] = loans
            results.append(item)
        return results


def staff_confirm_overdue_clearance(appeal_id: str, staff_user: dict[str, Any]) -> dict[str, Any] | None:
    staff_name = str((staff_user or {}).get("fullName") or "Library Staff").strip()
    now_str = _utc_today()
    with get_connection() as conn:
        apl = conn.execute(
            "SELECT * FROM suspension_appeals WHERE id = ? AND appeal_type = 'overdue_clearance'",
            (appeal_id,),
        ).fetchone()
        if not apl:
            return None
        if str(_rget(apl, "admin_status") or "Pending") != "Pending":
            raise ValueError("This clearance appeal has already been resolved by Admin.")
        stu = conn.execute("SELECT * FROM users WHERE id = ?", (apl["student_id"],)).fetchone()
        if stu and _rget(stu, "studentId"):
            active_rows = conn.execute(
                """
                SELECT id, bookId FROM borrowings
                WHERE LOWER(TRIM(studentId)) = LOWER(TRIM(?))
                  AND status IN ('Active', 'Due Soon', 'Overdue')
                """,
                (stu["studentId"],),
            ).fetchall()
            for br in active_rows:
                conn.execute(
                    """
                    UPDATE borrowings
                    SET status = 'Returned', returnDate = ?,
                        staff_return_verified = 1,
                        staff_return_verified_by = ?,
                        staff_return_verified_at = ?
                    WHERE id = ?
                    """,
                    (now_str, staff_name, now_str, br["id"]),
                )
                conn.execute("UPDATE books SET status = 'Available' WHERE id = ?", (br["bookId"],))

        conn.execute(
            """
            UPDATE suspension_appeals
            SET staff_approved = 1,
                staff_approved_by = ?,
                staff_approved_at = ?
            WHERE id = ?
            """,
            (staff_name, now_str, appeal_id),
        )
        updated = conn.execute(
            """
            SELECT id, student_id, appeal_type, student_note,
                   staff_approved, staff_approved_by, staff_approved_at,
                   admin_status, created_at
            FROM suspension_appeals WHERE id = ?
            """,
            (appeal_id,),
        ).fetchone()
        return dict(updated)


def list_appeals_admin() -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT a.id, a.student_id, a.appeal_type, a.student_note,
                   a.file_name, a.file_mime,
                   CASE WHEN COALESCE(a.file_data_base64, '') != '' THEN 1 ELSE 0 END AS hasFile,
                   a.staff_approved, a.staff_approved_by, a.staff_approved_at,
                   a.admin_status, a.admin_note, a.created_at,
                   u.fullName AS studentName, u.studentId AS studentCode, u.email AS studentEmail,
                   u.department AS studentDepartment,
                   COALESCE(u.suspension_status, 'Active') AS suspensionStatus,
                   COALESCE(u.suspension_type, '') AS suspensionType,
                   COALESCE(u.suspension_reason, '') AS suspensionReason
            FROM suspension_appeals a
            INNER JOIN users u ON a.student_id = u.id
            ORDER BY CASE COALESCE(a.admin_status, 'Pending') WHEN 'Pending' THEN 0 ELSE 1 END,
                     a.created_at DESC, a.id DESC
            """
        ).fetchall()
        return [dict(r) for r in rows]


def get_appeal_file_admin(appeal_id: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, file_name, file_mime, file_data_base64 FROM suspension_appeals WHERE id = ?",
            (appeal_id,),
        ).fetchone()
        if not row or not _rget(row, "file_data_base64"):
            return None
        try:
            raw_bytes = base64.b64decode(row["file_data_base64"])
        except Exception:
            return None
        return {
            "file_name": _rget(row, "file_name") or f"apology-{appeal_id}",
            "file_mime": _rget(row, "file_mime") or "application/octet-stream",
            "file_bytes": raw_bytes,
        }


def admin_resolve_appeal(
    appeal_id: str,
    decision: str,
    admin_user: dict[str, Any],
    admin_note: str = "",
) -> dict[str, Any] | None:
    dec_clean = str(decision or "").strip().lower()
    if dec_clean in ("approve", "approved", "restore"):
        next_status = "Approved"
    elif dec_clean in ("reject", "rejected", "decline"):
        next_status = "Rejected"
    else:
        raise ValueError("Decision must be 'approve' or 'reject'.")

    admin_name = str((admin_user or {}).get("fullName") or "KIU Library Administration").strip()
    clean_note = str(admin_note or "").strip()

    with get_connection() as conn:
        apl = conn.execute("SELECT * FROM suspension_appeals WHERE id = ?", (appeal_id,)).fetchone()
        if not apl:
            return None
        if str(_rget(apl, "admin_status") or "Pending") != "Pending":
            raise ValueError("This appeal has already been processed.")

        if next_status == "Approved" and str(_rget(apl, "appeal_type") or "") == "overdue_clearance":
            if int(_rget(apl, "staff_approved") or 0) != 1:
                raise ValueError("Waiting for Staff Return Confirmation before portal access can be restored.")

        conn.execute(
            "UPDATE suspension_appeals SET admin_status = ?, admin_note = ? WHERE id = ?",
            (next_status, clean_note, appeal_id),
        )
        stu = conn.execute("SELECT * FROM users WHERE id = ?", (apl["student_id"],)).fetchone()
        if next_status == "Approved" and stu:
            conn.execute(
                """
                UPDATE users
                SET suspension_status = 'Active',
                    suspension_type = '',
                    suspension_reason = '',
                    suspended_by = '',
                    suspended_at = ''
                WHERE id = ?
                """,
                (stu["id"],),
            )
            _insert_student_message(
                conn,
                stu["id"],
                _rget(stu, "studentId") or "",
                admin_name,
                "Admin",
                "General",
                "Portal Reactivated — Full Library Access Restored",
                f"Dear {_rget(stu, 'fullName') or 'Student'}, your KIU Smart Library Student Portal access has been restored by {admin_name}."
                + (f"\n\nAdmin Note: {clean_note}" if clean_note else ""),
                0.0,
            )
        elif next_status == "Rejected" and stu:
            _insert_student_message(
                conn,
                stu["id"],
                _rget(stu, "studentId") or "",
                admin_name,
                "Admin",
                "General",
                "Reactivation Appeal Requires Revision",
                f"Your reactivation appeal was not approved by {admin_name}."
                + (f"\n\nFeedback: {clean_note}" if clean_note else "\n\nPlease review the requirements and submit again."),
                0.0,
            )
        updated = conn.execute(
            """
            SELECT id, student_id, appeal_type, student_note, file_name, file_mime,
                   staff_approved, staff_approved_by, staff_approved_at,
                   admin_status, admin_note, created_at
            FROM suspension_appeals WHERE id = ?
            """,
            (appeal_id,),
        ).fetchone()
        return dict(updated)


def admin_reactivate_student_direct(
    student_target: str,
    admin_user: dict[str, Any],
    note: str = "",
) -> dict[str, Any] | None:
    admin_name = str((admin_user or {}).get("fullName") or "KIU Library Administration").strip()
    clean_note = str(note or "").strip()
    with get_connection() as conn:
        stu = _resolve_student_row(conn, student_target)
        if not stu:
            return None
        if str(_rget(stu, "suspension_type") or "") == "overdue":
            apl = conn.execute(
                """
                SELECT id, staff_approved FROM suspension_appeals
                WHERE student_id = ? AND appeal_type = 'overdue_clearance' AND admin_status = 'Pending'
                ORDER BY created_at DESC LIMIT 1
                """,
                (stu["id"],),
            ).fetchone()
            if not apl or int(_rget(apl, "staff_approved") or 0) != 1:
                raise ValueError("Overdue suspensions require Staff return & fee confirmation before Admin reactivation.")
            conn.execute(
                "UPDATE suspension_appeals SET admin_status = 'Approved', admin_note = ? WHERE id = ?",
                (clean_note, apl["id"]),
            )
        else:
            conn.execute(
                "UPDATE suspension_appeals SET admin_status = 'Approved', admin_note = ? WHERE student_id = ? AND admin_status = 'Pending'",
                (clean_note, stu["id"]),
            )

        conn.execute(
            """
            UPDATE users
            SET suspension_status = 'Active',
                suspension_type = '',
                suspension_reason = '',
                suspended_by = '',
                suspended_at = ''
            WHERE id = ?
            """,
            (stu["id"],),
        )
        _insert_student_message(
            conn,
            stu["id"],
            _rget(stu, "studentId") or "",
            admin_name,
            "Admin",
            "General",
            "Portal Reactivated — Full Library Access Restored",
            f"Dear {_rget(stu, 'fullName') or 'Student'}, your Student Portal access has been restored by {admin_name}."
            + (f"\n\nNote: {clean_note}" if clean_note else ""),
            0.0,
        )
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (stu["id"],)).fetchone()
        return sanitize_user(updated)
