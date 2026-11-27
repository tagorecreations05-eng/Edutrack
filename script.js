// EDUTRACK COLLEGE MANAGEMENT SYSTEM
// Data is stored in the browser (localStorage). Demo credentials only:
// this is a front-end demo, not real security.

const STORAGE_KEY = "edutrack_data_v1";
const PASS_PERCENT = 40;
const COURSES = ["BCA", "BBA", "B.Tech"];
const YEARS = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
const SUBJECTS = ["Mathematics", "Computer Science", "English", "Database Management"];
const SHORT = {
    "Mathematics": "Maths",
    "Computer Science": "CS",
    "English": "English",
    "Database Management": "DBMS"
};
const PAGE_TITLES = {
    dashboard: "Dashboard",
    students: "Student Management",
    attendance: "Attendance",
    marks: "Marks & Results",
    reports: "Reports"
};

const staff = {
    Admin: { username: "admin", password: "1234" },
    Teacher: { username: "teacher", password: "1234" }
};

const $ = id => document.getElementById(id);

let currentUser = null; // { username, role, studentId? }
let editingId = null;

/* ---------- DATA ---------- */

function seedData() {
    const d = new Date();
    const iso = offset => {
        const x = new Date(d);
        x.setDate(x.getDate() - offset);
        return localISODate(x);
    };

    const students = [
        { id: 1, name: "Rahul Sharma", roll: "101", course: "BCA", year: "1st Year", username: "student", password: "1234" },
        { id: 2, name: "Priya Verma", roll: "102", course: "BBA", year: "2nd Year", username: "priya", password: "1234" },
        { id: 3, name: "Amit Kumar", roll: "103", course: "B.Tech", year: "3rd Year", username: "amit", password: "1234" }
    ];

    const attendance = [];
    const pattern = {
        1: ["Present", "Present", "Absent"],
        2: ["Present", "Absent", "Present"],
        3: ["Present", "Present", "Present"]
    };
    students.forEach(s => {
        pattern[s.id].forEach((status, i) => {
            attendance.push({ studentId: s.id, date: iso(i + 1), status });
        });
    });

    const marks = [
        { id: 1, studentId: 1, subject: "Mathematics", obtained: 78, maximum: 100 },
        { id: 2, studentId: 1, subject: "Computer Science", obtained: 88, maximum: 100 },
        { id: 3, studentId: 2, subject: "English", obtained: 72, maximum: 100 },
        { id: 4, studentId: 2, subject: "Mathematics", obtained: 35, maximum: 100 },
        { id: 5, studentId: 3, subject: "Database Management", obtained: 91, maximum: 100 },
        { id: 6, studentId: 3, subject: "Computer Science", obtained: 64, maximum: 100 }
    ];

    return { students, attendance, marks, nextStudentId: 4, nextMarkId: 7 };
}

function loadData() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.students) &&
                Array.isArray(parsed.attendance) && Array.isArray(parsed.marks)) {
                return parsed;
            }
        }
    } catch (err) { /* fall through to seed */ }
    return seedData();
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (err) { /* storage unavailable: keep working in memory */ }
}

let db = loadData();

/* ---------- HELPERS ---------- */

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function localISODate(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function todayISO() {
    return localISODate();
}

function pct(part, whole) {
    return whole ? Math.round((part / whole) * 100) : null;
}

function fmt(value) {
    return value === null || value === undefined ? "\u2013" : value + "%";
}

function gradeFor(percent) {
    if (percent === null) return "\u2013";
    if (percent >= 90) return "A+";
    if (percent >= 75) return "A";
    if (percent >= 60) return "B";
    if (percent >= 50) return "C";
    if (percent >= PASS_PERCENT) return "D";
    return "F";
}

function isStaff() {
    return currentUser && ["Admin", "Teacher"].includes(currentUser.role);
}

function isAdmin() {
    return currentUser && currentUser.role === "Admin";
}

function canAccess(page) {
    const button = document.querySelector(`#navigation button[data-page="${page}"]`);
    if (!button || !currentUser) return false;
    const roles = button.dataset.roles;
    return !roles || roles.split(",").includes(currentUser.role);
}

// Students only ever see their own records.
function visibleStudents() {
    if (!currentUser) return [];
    if (currentUser.role === "Student") {
        return db.students.filter(s => s.id === currentUser.studentId);
    }
    return db.students;
}

function visibleIds() {
    return new Set(visibleStudents().map(s => s.id));
}

function attendanceOf(studentId) {
    const records = db.attendance.filter(a => a.studentId === studentId);
    const present = records.filter(a => a.status === "Present").length;
    return { present, total: records.length, percent: pct(present, records.length) };
}

function averageMarksOf(studentId) {
    const records = db.marks.filter(m => m.studentId === studentId);
    const obtained = records.reduce((sum, m) => sum + m.obtained, 0);
    const maximum = records.reduce((sum, m) => sum + m.maximum, 0);
    return pct(obtained, maximum);
}

function studentById(id) {
    return db.students.find(s => s.id === id);
}

/* ---------- LOGIN / NAVIGATION ---------- */

$("loginForm").addEventListener("submit", function (e) {
    e.preventDefault();

    const role = $("role").value;
    const username = $("username").value.trim();
    const password = $("password").value;
    let user = null;

    if (role === "Student") {
        const match = db.students.find(s =>
            s.username && s.username.toLowerCase() === username.toLowerCase() &&
            s.password === password
        );
        if (match) user = { username: match.name, role, studentId: match.id };
    } else if (
        staff[role] &&
        staff[role].username === username.toLowerCase() &&
        staff[role].password === password
    ) {
        user = { username, role };
    }

    if (!user) {
        alert("Invalid username or password!");
        return;
    }

    currentUser = user;

    $("loginPage").style.display = "none";
    $("app").style.display = "flex";

    $("profileName").textContent = user.username;
    $("profileRole").textContent = role;
    $("topAvatar").textContent = user.username.charAt(0).toUpperCase();
    $("attendanceDate").value = todayISO();

    setupNavigation();
    showPage("dashboard");
});

function logout() {
    currentUser = null;
    editingId = null;
    $("loginForm").reset();
    $("studentFormArea").innerHTML = "";
    $("sidebar").classList.remove("open");
    $("app").style.display = "none";
    $("loginPage").style.display = "flex";
}

function setupNavigation() {
    document.querySelectorAll("#navigation button").forEach(button => {
        const roles = button.dataset.roles;

        button.style.display =
            !roles || roles.split(",").includes(currentUser.role)
                ? "block" : "none";

        button.onclick = () => {
            showPage(button.dataset.page);
            $("sidebar").classList.remove("open");
        };
    });
}

function showPage(page) {
    if (!canAccess(page)) page = "dashboard";

    document.querySelectorAll(".section").forEach(section => {
        section.classList.remove("active");
    });

    document.querySelectorAll("#navigation button").forEach(button => {
        button.classList.remove("active");
    });

    const section = $(page);
    if (!section) return;

    section.classList.add("active");

    const button = document.querySelector(`#navigation button[data-page="${page}"]`);
    if (button) button.classList.add("active");

    $("pageHeading").textContent = PAGE_TITLES[page] || page;

    if (page === "dashboard") renderDashboard();
    if (page === "students") renderStudents();
    if (page === "attendance") renderAttendance();
    if (page === "marks") renderMarks();
    if (page === "reports") renderReports();
}

function toggleMenu() {
    $("sidebar").classList.toggle("open");
}

/* ---------- DASHBOARD ---------- */

function statCard(title, value) {
    return `
        <div class="stat-card">
            <h3>${title}</h3>
            <h2>${value}</h2>
        </div>`;
}

function renderDashboard() {
    const list = visibleStudents();
    const ids = visibleIds();

    const att = db.attendance.filter(a => ids.has(a.studentId));
    const mk = db.marks.filter(m => ids.has(m.studentId));

    const attPct = pct(att.filter(a => a.status === "Present").length, att.length);
    const avgPct = pct(
        mk.reduce((s, m) => s + m.obtained, 0),
        mk.reduce((s, m) => s + m.maximum, 0)
    );

    $("stats").innerHTML =
        statCard(currentUser.role === "Student" ? "Course" : "Total Students",
            currentUser.role === "Student" && list[0] ? escapeHTML(list[0].course) : list.length) +
        statCard("Attendance", fmt(attPct)) +
        statCard("Average Score", fmt(avgPct)) +
        statCard("Marks Records", mk.length);

    renderAttendanceBars();
    renderPerformanceChart();
    renderRecentRecords();
}

function renderAttendanceBars() {
    const ids = visibleIds();
    const rows = COURSES.map(course => {
        const courseIds = new Set(
            db.students.filter(s => s.course === course && ids.has(s.id)).map(s => s.id)
        );
        const records = db.attendance.filter(a => courseIds.has(a.studentId));
        const present = records.filter(a => a.status === "Present").length;
        return { course, percent: pct(present, records.length), count: courseIds.size };
    }).filter(r => r.count > 0);

    if (!rows.length) {
        $("attendanceBars").innerHTML = '<p class="empty">No students yet.</p>';
        return;
    }

    $("attendanceBars").innerHTML = rows.map(r => `
        <div class="bar-row">
            <div class="bar-info">
                <span>${escapeHTML(r.course)}</span>
                <strong>${fmt(r.percent)}</strong>
            </div>
            <div class="bar"><span style="width:${r.percent || 0}%"></span></div>
        </div>
    `).join("");
}

function renderPerformanceChart() {
    const ids = visibleIds();
    const mk = db.marks.filter(m => ids.has(m.studentId));

    if (!mk.length) {
        $("performanceChart").innerHTML = '<p class="empty">No marks recorded yet.</p>';
        return;
    }

    $("performanceChart").innerHTML = SUBJECTS.map(subject => {
        const items = mk.filter(m => m.subject === subject);
        const avg = items.length ? pct(
            items.reduce((s, m) => s + m.obtained, 0),
            items.reduce((s, m) => s + m.maximum, 0)
        ) : null;
        return `
            <div class="chart-col" title="${escapeHTML(subject)}">
                <span class="chart-val">${fmt(avg)}</span>
                <div class="chart-bar" style="height:${Math.round((avg || 0) * 1.1)}px"></div>
                <small>${escapeHTML(SHORT[subject])}</small>
            </div>`;
    }).join("");
}

function renderRecentRecords() {
    const list = visibleStudents().slice(-5).reverse();

    if (!list.length) {
        $("recentRecords").innerHTML = '<p class="empty">No student records.</p>';
        return;
    }

    $("recentRecords").innerHTML = `
        <table>
            <tr><th>Name</th><th>Course</th><th>Attendance</th><th>Average</th></tr>
            ${list.map(s => `
                <tr>
                    <td>${escapeHTML(s.name)}</td>
                    <td>${escapeHTML(s.course)}</td>
                    <td>${fmt(attendanceOf(s.id).percent)}</td>
                    <td>${fmt(averageMarksOf(s.id))}</td>
                </tr>
            `).join("")}
        </table>`;
}

/* ---------- STUDENTS (Admin) ---------- */

function showStudentForm(id = null) {
    if (!isAdmin()) return;

    editingId = id;
    const s = id
        ? studentById(id)
        : { name: "", roll: "", course: COURSES[0], year: YEARS[0], username: "", password: "" };
    if (!s) return;

    const options = (list, selected) =>
        list.map(v => `<option${v === selected ? " selected" : ""}>${escapeHTML(v)}</option>`).join("");

    $("studentFormArea").innerHTML = `
        <form class="form-panel" id="studentForm">
            <h3>${id ? "Edit Student" : "Add Student"}</h3>
            <div class="form-row">
                <div>
                    <label>Full Name</label>
                    <input id="sfName" value="${escapeHTML(s.name)}" required>
                </div>
                <div>
                    <label>Roll Number</label>
                    <input id="sfRoll" value="${escapeHTML(s.roll)}" required>
                </div>
                <div>
                    <label>Course</label>
                    <select id="sfCourse">${options(COURSES, s.course)}</select>
                </div>
                <div>
                    <label>Year</label>
                    <select id="sfYear">${options(YEARS, s.year)}</select>
                </div>
                <div>
                    <label>Login Username</label>
                    <input id="sfUser" value="${escapeHTML(s.username || "")}" required>
                </div>
                <div>
                    <label>Login Password</label>
                    <input id="sfPass" value="${escapeHTML(s.password || "")}" required>
                </div>
            </div>
            <div class="btn-row">
                <button type="button" class="secondary" onclick="cancelStudentForm()">Cancel</button>
                <button type="submit" class="primary">${id ? "Update" : "Save"} Student</button>
            </div>
        </form>`;

    $("studentForm").addEventListener("submit", saveStudent);
    $("sfName").focus();
}

function cancelStudentForm() {
    editingId = null;
    $("studentFormArea").innerHTML = "";
}

function saveStudent(e) {
    e.preventDefault();
    if (!isAdmin()) return;

    const data = {
        name: $("sfName").value.trim(),
        roll: $("sfRoll").value.trim(),
        course: $("sfCourse").value,
        year: $("sfYear").value,
        username: $("sfUser").value.trim(),
        password: $("sfPass").value
    };

    if (!data.name || !data.roll || !data.username || !data.password) {
        alert("Please fill in all fields.");
        return;
    }

    if (db.students.some(s => s.id !== editingId && s.roll.toLowerCase() === data.roll.toLowerCase())) {
        alert("That roll number already exists.");
        return;
    }

    const lowered = data.username.toLowerCase();
    const clash = db.students.some(s => s.id !== editingId && (s.username || "").toLowerCase() === lowered);
    if (clash || Object.values(staff).some(u => u.username === lowered)) {
        alert("That username is already taken.");
        return;
    }

    if (editingId) {
        const s = studentById(editingId);
        Object.assign(s, data);
    } else {
        db.students.push({ id: db.nextStudentId++, ...data });
    }

    saveData();
    cancelStudentForm();
    renderStudents();
}

function deleteStudent(id) {
    if (!isAdmin()) return;
    const s = studentById(id);
    if (!s) return;

    if (!confirm(`Delete ${s.name}? Their attendance and marks will also be removed.`)) return;

    db.students = db.students.filter(x => x.id !== id);
    db.attendance = db.attendance.filter(a => a.studentId !== id);
    db.marks = db.marks.filter(m => m.studentId !== id);

    saveData();
    if (editingId === id) cancelStudentForm();
    renderStudents();
}

function renderStudents() {
    if (!isAdmin()) return;

    const search = $("studentSearch").value.trim().toLowerCase();

    const filtered = db.students.filter(s =>
        s.name.toLowerCase().includes(search) ||
        s.roll.toLowerCase().includes(search)
    );

    if (!filtered.length) {
        $("studentTable").innerHTML = '<p class="empty">No students found.</p>';
        return;
    }

    $("studentTable").innerHTML = `
        <table>
            <tr>
                <th>Name</th>
                <th>Roll</th>
                <th>Course</th>
                <th>Year</th>
                <th>Username</th>
                <th>Actions</th>
            </tr>
            ${filtered.map(s => `
                <tr>
                    <td>${escapeHTML(s.name)}</td>
                    <td>${escapeHTML(s.roll)}</td>
                    <td>${escapeHTML(s.course)}</td>
                    <td>${escapeHTML(s.year)}</td>
                    <td>${escapeHTML(s.username || "")}</td>
                    <td class="actions">
                        <button class="secondary" onclick="showStudentForm(${s.id})">Edit</button>
                        <button class="danger" onclick="deleteStudent(${s.id})">Delete</button>
                    </td>
                </tr>
            `).join("")}
        </table>`;
}

/* ---------- ATTENDANCE ---------- */

function attendanceStudents() {
    const course = $("attendanceCourse").value;
    return db.students.filter(s => course === "All" || s.course === course);
}

function renderAttendance() {
    if (!isStaff()) return;

    const date = $("attendanceDate").value;
    const existing = new Map(
        db.attendance.filter(a => a.date === date).map(a => [a.studentId, a.status])
    );
    const list = attendanceStudents();

    if (!list.length) {
        $("attendanceTable").innerHTML = '<p class="empty">No students in this course.</p>';
        return;
    }

    $("attendanceTable").innerHTML = `
        <table>
            <tr>
                <th>Student</th>
                <th>Roll</th>
                <th>Course</th>
                <th>Status</th>
            </tr>
            ${list.map(s => {
                const status = existing.get(s.id) || "Present";
                return `
                <tr>
                    <td>${escapeHTML(s.name)}</td>
                    <td>${escapeHTML(s.roll)}</td>
                    <td>${escapeHTML(s.course)}</td>
                    <td>
                        <select class="attendance-choice" id="status_${s.id}">
                            <option${status === "Present" ? " selected" : ""}>Present</option>
                            <option${status === "Absent" ? " selected" : ""}>Absent</option>
                        </select>
                    </td>
                </tr>`;
            }).join("")}
        </table>`;
}

function markAll(status) {
    attendanceStudents().forEach(s => {
        const select = $(`status_${s.id}`);
        if (select) select.value = status;
    });
}

function saveAttendance() {
    if (!isStaff()) return;

    const date = $("attendanceDate").value;
    if (!date) {
        alert("Please choose a date.");
        return;
    }

    const list = attendanceStudents();
    if (!list.length) return;

    list.forEach(s => {
        const select = $(`status_${s.id}`);
        if (!select) return;

        db.attendance = db.attendance.filter(a =>
            !(a.studentId === s.id && a.date === date)
        );

        db.attendance.push({ studentId: s.id, date, status: select.value });
    });

    saveData();
    alert("Attendance saved!");
}

/* ---------- MARKS ---------- */

function populateMarkStudents() {
    const select = $("markStudent");
    const previous = select.value;

    select.innerHTML = db.students.map(s => `
        <option value="${s.id}">${escapeHTML(s.name)} (${escapeHTML(s.roll)})</option>
    `).join("");

    if (previous && db.students.some(s => String(s.id) === previous)) {
        select.value = previous;
    }
}

function addMarks() {
    if (!isStaff()) return;

    const studentId = Number($("markStudent").value);
    const subject = $("markSubject").value;
    const obtainedRaw = $("markObtained").value;
    const obtained = Number(obtainedRaw);
    const maximum = Number($("markMaximum").value);

    if (!studentId || obtainedRaw === "" || obtained < 0 || maximum <= 0 || obtained > maximum) {
        alert("Enter valid marks!");
        return;
    }

    if (!studentById(studentId)) {
        alert("Please select a student.");
        return;
    }

    // One result per student per subject: replace if it already exists.
    db.marks = db.marks.filter(m => !(m.studentId === studentId && m.subject === subject));
    db.marks.push({ id: db.nextMarkId++, studentId, subject, obtained, maximum });

    saveData();
    $("markObtained").value = "";
    renderMarks();
    alert("Marks saved!");
}

function deleteMarks(id) {
    if (!isStaff()) return;
    if (!confirm("Delete this marks record?")) return;

    db.marks = db.marks.filter(m => m.id !== id);
    saveData();
    renderMarks();
}

function renderMarks() {
    if (!isStaff()) return;

    populateMarkStudents();

    if (!db.marks.length) {
        $("marksTable").innerHTML = '<p class="empty">No marks recorded yet.</p>';
        return;
    }

    $("marksTable").innerHTML = `
        <table>
            <tr>
                <th>Student</th>
                <th>Subject</th>
                <th>Marks</th>
                <th>Percent</th>
                <th>Grade</th>
                <th>Result</th>
                <th></th>
            </tr>
            ${db.marks.map(m => {
                const student = studentById(m.studentId);
                const percent = pct(m.obtained, m.maximum);
                const passed = percent >= PASS_PERCENT;
                return `
                <tr>
                    <td>${escapeHTML(student ? student.name : "Unknown")}</td>
                    <td>${escapeHTML(m.subject)}</td>
                    <td>${m.obtained}/${m.maximum}</td>
                    <td>${percent}%</td>
                    <td>${gradeFor(percent)}</td>
                    <td><span class="status ${passed ? "present" : "absent"}">${passed ? "Pass" : "Fail"}</span></td>
                    <td><button class="danger" onclick="deleteMarks(${m.id})">Delete</button></td>
                </tr>`;
            }).join("")}
        </table>`;
}

/* ---------- REPORTS ---------- */

function buildReportRows() {
    const course = $("reportCourse").value;

    return visibleStudents()
        .filter(s => course === "All" || s.course === course)
        .map(s => {
            const att = attendanceOf(s.id);
            const avg = averageMarksOf(s.id);
            return {
                student: s,
                attended: att.present,
                total: att.total,
                attPercent: att.percent,
                avg,
                grade: gradeFor(avg),
                result: avg === null ? "\u2013" : (avg >= PASS_PERCENT ? "Pass" : "Fail")
            };
        });
}

function renderReports() {
    // Students only see their own record, so the course filter is pointless for them.
    $("reportFilter").style.display = currentUser && currentUser.role === "Student" ? "none" : "";

    const rows = buildReportRows();

    const withAtt = rows.filter(r => r.attPercent !== null);
    const withAvg = rows.filter(r => r.avg !== null);

    const avgAtt = withAtt.length
        ? Math.round(withAtt.reduce((s, r) => s + r.attPercent, 0) / withAtt.length) : null;
    const avgScore = withAvg.length
        ? Math.round(withAvg.reduce((s, r) => s + r.avg, 0) / withAvg.length) : null;
    const passRate = withAvg.length
        ? pct(withAvg.filter(r => r.avg >= PASS_PERCENT).length, withAvg.length) : null;

    $("reportStats").innerHTML =
        statCard("Students", rows.length) +
        statCard("Avg Attendance", fmt(avgAtt)) +
        statCard("Avg Score", fmt(avgScore)) +
        statCard("Pass Rate", fmt(passRate));

    if (!rows.length) {
        $("reportTable").innerHTML = '<p class="empty">No records to report.</p>';
        return;
    }

    $("reportTable").innerHTML = `
        <table>
            <tr>
                <th>Name</th>
                <th>Roll</th>
                <th>Course</th>
                <th>Attendance</th>
                <th>Average</th>
                <th>Grade</th>
                <th>Result</th>
            </tr>
            ${rows.map(r => `
                <tr>
                    <td>${escapeHTML(r.student.name)}</td>
                    <td>${escapeHTML(r.student.roll)}</td>
                    <td>${escapeHTML(r.student.course)}</td>
                    <td>${r.total ? `${r.attended}/${r.total} (${r.attPercent}%)` : "\u2013"}</td>
                    <td>${fmt(r.avg)}</td>
                    <td>${r.grade}</td>
                    <td>${r.result === "\u2013" ? "\u2013" :
                        `<span class="status ${r.result === "Pass" ? "present" : "absent"}">${r.result}</span>`}</td>
                </tr>
            `).join("")}
        </table>`;
}

function csvCell(value) {
    let text = String(value);
    // Stop spreadsheet apps from treating text as a formula.
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
}

function exportCSV() {
    const rows = [
        ["Name", "Roll", "Course", "Year", "Days Present", "Days Recorded", "Attendance %", "Average %", "Grade", "Result"],
        ...buildReportRows().map(r => [
            r.student.name, r.student.roll, r.student.course, r.student.year,
            r.attended, r.total,
            r.attPercent === null ? "" : r.attPercent,
            r.avg === null ? "" : r.avg,
            r.grade, r.result
        ])
    ];

    const csv = rows.map(row => row.map(csvCell).join(",")).join("\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "EduTrack_Report.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();

    // Let the browser finish opening the download before releasing the blob URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- INIT ---------- */

$("app").style.display = "none";
$("loginPage").style.display = "flex";
