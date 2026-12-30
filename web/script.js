const slotLayout = {
    "Monday": ["A", "B", "C", "D", "PG", "G", "P", "H", "J", "M", "GM"],
    "Tuesday": ["A", "B", "C", "D", "PG", "F", "Q", "H", "M", "E", "GT"],
    "Wednesday": ["E", "B", "C", "D", "PG", "F", "R", "G", "J", "K", "GW"],
    "Thursday": ["E", "F", "G", "A", "PG", "D", "S", "H", "L", "J", "GH"],
    "Friday": ["F", "G", "A", "B", "C", "PG", "T", "E", "K", "L"]
};

const defaultDate = "2026-07-26T00:00:00.000+05:30";
let STARTDATE = "";
let ENDDATE = "";

const colorList = {
    "A": "lite_green",
    "B": "lavender",
    "C": "sky",
    "D": "orange",
    "E": "red",
    "F": "yellow",
    "G": "mossgreen",
    "H": "green",
    "J": "pink",
    "K": "blue",
    "L": "gray",
    "M": "lite_blue",
    "P": "sandal",
    "Q": "sandal",
    "R": "sandal",
    "S": "sandal",
    "T": "sandal",
    "PG": "gray_light",
    "GM": "lite_yellow",
    "GT": "lite_yellow",
    "GW": "lite_yellow",
    "GH": "lite_yellow",
}

var slotData = {}; // { slot: { courseNo, name, venue } }
var overrideData = {}; // { "Monday-A": { courseNo, name, venue } }
var MtechData = {}

let ACADS_COURSES = {}; // Add courses after pulling from file
let CURRENT_SEMESTER = "";
const GN_SLOTS = ["GM", "GT", "GW", "GH"];

function printTimetable() {
    captureFullTimetable((wrapper) => {
        const printWindow = window.open("", "_blank");

        // Collect all same-origin styles
        let styles = "";
        Array.from(document.styleSheets).forEach(sheet => {
            try {
                Array.from(sheet.cssRules).forEach(rule => {
                    styles += rule.cssText;
                });
            } catch (e) {}
        });

        // ✅ Robust table detection
        const table =
            wrapper.tagName === "TABLE"
                ? wrapper
                : wrapper.querySelector("table") || wrapper.firstElementChild;

        if (!table) {
            console.error("Timetable table not found");
            return;
        }

        const tableWidth = table.scrollWidth;
        const tableHeight = table.scrollHeight;

        // A4 landscape printable area (@96dpi approx)
        const PAGE_WIDTH = 1120;
        const PAGE_HEIGHT = 780;

        const scale = Math.min(
            PAGE_WIDTH / tableWidth,
            PAGE_HEIGHT / tableHeight,
            1
        );

        printWindow.document.write(`
        <html>
          <head>
            <title style="text-align:center">Timetable</title>
            <style>
              ${styles}

              * {
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }

              @page {
                size: A4 landscape;
                margin: 10mm;
              }

              html, body {
                margin: 0;
                padding: 0;
                background: white;
              }

              .print-scale {
                transform-origin: top left;
                width: ${tableWidth}px;
                height: ${tableHeight}px;
              }

              table {
                display: table !important;
                overflow: visible !important;
              }
            </style>
          </head>
          <body>
            <h1 style="margin: 0 auto; text-align: center;"> Timetable </h1>
            <div class="print-scale">
              ${table.outerHTML}
            </div>
          </body>
        </html>
        `);

        printWindow.document.close();
        printWindow.focus();

        printWindow.onload = async () => {
            try {
                // 1. Wait for fonts
                if (printWindow.document.fonts) {
                    await printWindow.document.fonts.ready;
                }

                // 2. Wait for layout + styles
                await new Promise(resolve => setTimeout(resolve, 50));

                // 3. Final paint
                printWindow.requestAnimationFrame(() => {
                    printWindow.print();
                    printWindow.close();
                });
            } catch {
                // Fallback
                printWindow.print();
                printWindow.close();
            }
        };

    });
}



function captureFullTimetable(callback) {
    const table = document.getElementById("timetable");

    // Clone timetable
    const clone = table.cloneNode(true);

    // Wrapper for layout only
    const wrapper = document.createElement("div");
    wrapper.style.position = "fixed";
    wrapper.style.top = "-99999px";
    wrapper.style.left = "0";
    wrapper.style.background = "transparent";
    wrapper.style.display = "inline-block";
    wrapper.style.padding = "0";
    wrapper.style.margin = "0";

    clone.style.display = "inline-block";

    wrapper.appendChild(clone);
    document.body.appendChild(wrapper);

    requestAnimationFrame(() => {
        callback(clone); // capture ONLY the table
        document.body.removeChild(wrapper);
    });
}

function download_tt() {
    captureFullTimetable((tableClone) => {
        html2canvas(tableClone, {
            backgroundColor: null,   // removes white background
            scale: 10
        }).then(canvas => {
            const link = document.createElement("a");
            link.download = "timetable.png";
            link.href = canvas.toDataURL("image/png");
            link.click();
        });
    });
}


const ROW_CHECKBOX = `<input type="checkbox" class="resp_checkbox row_enabled" aria-label="Include in timetable" checked>`;

// Set as properties, so quotes in the text are kept
function fillRow(div, course_num, course_name, venue) {
    div.querySelector(".row_course_number").value = course_num;
    div.querySelector(".row_course_name").value = course_name;
    div.querySelector(".row_venue").value = venue;
}

function removeRow(closeButton) {
    closeButton.parentElement.remove();
    generateTable();
}

function addSlotRow(slot = "", course_num = "", course_name = "", venue = "") {
    const container = document.getElementById("slotInputs");
    const div = document.createElement("div");
    function get_selected_slot(check_slot) {
        if (slot == check_slot) {
            return "selected";
        }
        return "";
    }
    div.className = "form-row";
    div.innerHTML = `${ROW_CHECKBOX}<span class="tt-data">
                    <select class="row_slot">
                        <option ${get_selected_slot('')}>Slot</option>
                        <option ${get_selected_slot('A')}>A</option>
                        <option ${get_selected_slot('B')}>B</option>
                        <option ${get_selected_slot('C')}>C</option>
                        <option ${get_selected_slot('D')}>D</option>
                        <option ${get_selected_slot('E')}>E</option>
                        <option ${get_selected_slot('F')}>F</option>
                        <option ${get_selected_slot('G')}>G</option>
                        <option ${get_selected_slot('H')}>H</option>
                        <option ${get_selected_slot('J')}>J</option>
                        <option ${get_selected_slot('K')}>K</option>
                        <option ${get_selected_slot('L')}>L</option>
                        <option ${get_selected_slot('M')}>M</option>
                        <option ${get_selected_slot('P')}>P</option>
                        <option ${get_selected_slot('Q')}>Q</option>
                        <option ${get_selected_slot('R')}>R</option>
                        <option ${get_selected_slot('S')}>S</option>
                        <option ${get_selected_slot('T')}>T</option>
                        <option ${get_selected_slot('GM')}>GM</option>
                        <option ${get_selected_slot('GT')}>GT</option>
                        <option ${get_selected_slot('GW')}>GW</option>
                        <option ${get_selected_slot('GH')}>GH</option>
                        <option ${get_selected_slot('PG')}>Lunch</option>
                    </select>
                    <input placeholder="Course No." class="row_course_number">
                    <input placeholder="Course Name" class="row_course_name">
                    <input placeholder="Venue" class="row_venue">
                    </span>
                    <span class="close-btn" value="" onclick="removeRow(this)">×</span>`;
    fillRow(div, course_num, course_name, venue);
    container.appendChild(div);

}

function addOverrideRow(day = "", slot = "", course_num = "", course_name = "", venue = "") {
    const container = document.getElementById("overrideInputs");
    const div = document.createElement("div");
    function get_selected_day(check_day) {
        if (day == check_day) {
            return "selected";
        }
        return "";
    }
    function get_selected_slot(check_slot) {
        if (slot == check_slot) {
            return "selected";
        }
        return "";
    }

    console.log(day);
    div.className = "form-row";
    div.innerHTML = `${ROW_CHECKBOX}<span class="tt-data">
                    <select class="row_day">
                        <option ${get_selected_day('')} disabled>Day</option>
                        <option ${get_selected_day('Monday')}>Monday</option>
                        <option ${get_selected_day('Tuesday')}>Tuesday</option>
                        <option ${get_selected_day('Wednesday')}>Wednesday</option>
                        <option ${get_selected_day('Thursday')}>Thursday</option>
                        <option ${get_selected_day('Friday')}>Friday</option>
                    </select>
                    <select class="row_slot">
                        <option ${get_selected_slot('')} disabled>Slot</option>
                        <option ${get_selected_slot('A')}>A</option>
                        <option ${get_selected_slot('B')}>B</option>
                        <option ${get_selected_slot('C')}>C</option>
                        <option ${get_selected_slot('D')}>D</option>
                        <option ${get_selected_slot('E')}>E</option>
                        <option ${get_selected_slot('F')}>F</option>
                        <option ${get_selected_slot('G')}>G</option>
                        <option ${get_selected_slot('H')}>H</option>
                        <option ${get_selected_slot('J')}>J</option>
                        <option ${get_selected_slot('K')}>K</option>
                        <option ${get_selected_slot('L')}>L</option>
                        <option ${get_selected_slot('M')}>M</option>
                        <option ${get_selected_slot('P')}>P</option>
                        <option ${get_selected_slot('Q')}>Q</option>
                        <option ${get_selected_slot('R')}>R</option>
                        <option ${get_selected_slot('S')}>S</option>
                        <option ${get_selected_slot('T')}>T</option>
                        <option ${get_selected_slot('GM')}>GM</option>
                        <option ${get_selected_slot('GT')}>GT</option>
                        <option ${get_selected_slot('GW')}>GW</option>
                        <option ${get_selected_slot('GH')}>GH</option>
                        <option ${get_selected_slot('PG')}>Lunch</option>
                    </select>
                    <input placeholder="Course No." class="row_course_number">
                    <input placeholder="Course Name" class="row_course_name">
                    <input placeholder="Venue" class="row_venue">
                    </span>
                    <span class="close-btn" value="" onclick="removeRow(this)">×</span>`;
    fillRow(div, course_num, course_name, venue);
    container.appendChild(div);

}

function gen_gcal() {
    parseInputs();
    let data = {}
    Object.keys(slotLayout).forEach(day => {
        slotLayout[day].forEach(slot => {
            const key = `${day}-${slot}`;
            data[key] = overrideData[key] || slotData[slot];
            if (data[key] != null) {
                if (data[key].courseNo == "" && data[key].name == "" && data[key].venue == "") {
                    data[key] = null;
                }
            }
        });
    });

    return data;
}

function download_gcal() {
    const data = gen_gcal();
    downloadICS(data, MtechData, STARTDATE, ENDDATE);
}


async function import_gcal() {
    message_field = document.getElementById('gcal_import_mesg');
    data = gen_gcal();
    message_field.innerHTML = `<b>Status:</b> Running import. Please wait ... <br><br>`
    let result = await importICSgcal(data, MtechData, STARTDATE, ENDDATE);
    if (result == true) {
        message_field.innerHTML = `<b>Status:</b> Successfully imported! <br><br>`
    }
    else if (result == false) {
        message_field.innerHTML = `<b>Status:</b> Failed to import! <br><br>`
    }
}

function setMtechInputs() {
    document.getElementById("use_mtech_slot")
        .querySelectorAll('input[type="checkbox"]')
        .forEach(cb => {
            const day = cb.value;
            if (MtechData[day]) {
                cb.checked = !!MtechData[day].value;
            }
        });
}

function readMtechInputs() {
    MtechData = { "Monday": { "slot": "G", value: false }, "Tuesday": { "slot": "A", value: false }, "Wednesday": { "slot": "B", value: false }, "Thursday": { "slot": "D", value: false }, "Friday": { "slot": "C", value: false } };
    document.getElementById("use_mtech_slot")
        .querySelectorAll('input[type="checkbox"]:checked')
        .forEach(cb => {
            const day = cb.value;
            if (MtechData[day]) {
                MtechData[day].value = true;
            }
        });
}

function parseInputs() {
    // Parse Slots
    slotData = {}
    overrideData = {}
    document.querySelectorAll("#slotInputs .tt-data").forEach(row => {
        if (!row.parentElement.querySelector(".row_enabled").checked) return;
        var [slot, courseNo, name, venue] = Array.from(row.children).map(el => el.value.trim());
        if (slot == "Lunch") {
            slot = "PG";
        }
        if (slot) {
            slotData[slot] = { courseNo, name, venue };
        }
    });

    // Parse Overrides
    document.querySelectorAll("#overrideInputs .tt-data").forEach(row => {
        if (!row.parentElement.querySelector(".row_enabled").checked) return;
        const [daySel, slot, courseNo, name, venue] = Array.from(row.children);
        const day = daySel.value;
        var slotVal = slot.value.trim();
        if (slotVal == "Lunch") {
            slotVal = "PG";
        }
        if (day && slotVal) {
            overrideData[`${day}-${slotVal}`] = {
                courseNo: courseNo.value.trim(),
                name: name.value.trim(),
                venue: venue.value.trim()
            };
        }
    });

    readMtechInputs();
}

async function initializeSemesterSelector() {
    const selector = document.getElementById("semesterSelect");
    // const heading = document.getElementById("semesterHeading");

    selector.innerHTML = "";

    Object.keys(SEMESTER_DATA_FILES).forEach((semester) => {
        const option = document.createElement("option");
        option.value = semester;
        option.textContent = semester;
        selector.appendChild(option);
    });

    const defaultSemester = Object.keys(SEMESTER_DATA_FILES)[0];

    CURRENT_SEMESTER =
        localStorage.getItem("selectedSemester") || defaultSemester;

    if (!SEMESTER_DATA_FILES[CURRENT_SEMESTER]) {
        CURRENT_SEMESTER = defaultSemester;
    }

    selector.value = CURRENT_SEMESTER;
    // heading.innerText = `Semester: ${CURRENT_SEMESTER}`;

    ACADS_COURSES = await fetch_courses_json(CURRENT_SEMESTER);
    [STARTDATE, ENDDATE] = await fetch_startenddate_json(CURRENT_SEMESTER);

    selector.addEventListener("change", async function () {
        CURRENT_SEMESTER = this.value;

        localStorage.setItem("selectedSemester", CURRENT_SEMESTER);

        // heading.innerText = `Semester: ${CURRENT_SEMESTER}`;

        ACADS_COURSES = await fetch_courses_json(CURRENT_SEMESTER);
        const [startDateString, endDateString] = await fetch_startenddate_json(CURRENT_SEMESTER);

        STARTDATE = startDateString;
        ENDDATE = endDateString;
    });
}

async function fetch_startenddate_json(semester) {
    if (!semester) return {};

    const startDate = SEMESTER_DATA_FILES[semester]["startdate"] || defaultDate;
    const endDate = SEMESTER_DATA_FILES[semester]["enddate"] || defaultDate;
    
    return [startDate, endDate];

}

async function fetch_courses_json(semester) {
    if (!semester) return {};

    const filePath = SEMESTER_DATA_FILES[semester]["datafile"];

    if (!filePath) {
        console.error(`No JSON mapped for semester: ${semester}`);
        return {};
    }

    try {
        const response = await fetch(filePath);

        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error("Failed to fetch semester course data:", error);
        return {};
    }
}

function getCourseDataAcads(courseNo) {
    const normalizedCourseNo = courseNo.toUpperCase();

    const defaultCourse = {
        slot: "",
        name: "",
        venue: "",
        courseNo: normalizedCourseNo
    };

    if (!ACADS_COURSES[normalizedCourseNo]) {
        return defaultCourse;
    }

    return {
        ...defaultCourse,
        ...ACADS_COURSES[normalizedCourseNo]
    };
}

function populateData() {
    document.querySelectorAll("#slotInputs .tt-data").forEach((row) => {
        const courseNoInput =
            row.getElementsByClassName("row_course_number")[0];

        const courseNo = courseNoInput.value.trim().toUpperCase();

        if (!courseNo) return;

        const courseData = getCourseDataAcads(courseNo);

        const elements = {
            slot: row.getElementsByClassName("row_slot")[0],
            courseNo: courseNoInput,
            name: row.getElementsByClassName("row_course_name")[0],
            venue: row.getElementsByClassName("row_venue")[0]
        };

        if (elements.slot.value === "Slot") {
            elements.slot.value = "";
        }

        if (!elements.slot.value && courseData.slot) {
            elements.slot.value = courseData.slot;
        }

        if (!elements.name.value && courseData.name) {
            elements.name.value = courseData.name;
        }

        if (!elements.venue.value && courseData.venue) {
            elements.venue.value = courseData.venue;
        }

        elements.courseNo.value = courseNo;
    });
}

async function upload_saved_data_file() {
    const upload_field = document.getElementById('upload_cal_save');

    // Return a Promise that resolves when the file is selected
    const file = await new Promise((resolve) => {
        // Temporary one-time event listener
        const handler = () => {
            upload_field.removeEventListener('change', handler);
            resolve(upload_field.files[0]);
        };
        upload_field.addEventListener('change', handler);
        upload_field.click();
    });

    if (!file) return; // user may cancel

    const GetFile = new FileReader();
    GetFile.readAsText(file);
    GetFile.onloadend = load_saved_data;
}

function load_saved_data(event) {

    clear_tables();
    let jsondata = event.target.result;
    process_saved_data(jsondata);

}

function process_saved_data(jsondata) {

    // jsondata = '{"slotData":{"A":{"courseNo":"asas","name":"aaa","venue":"aaa"}},"overrideData":{}}'

    data = JSON.parse(jsondata);
    slotData = data.slotData;
    overrideData = data.overrideData;
    MtechData = data.MtechData || {}; // saves older than the lunch switch lack it

    Object.keys(slotData).forEach(slot => {
        addSlotRow(slot, slotData[slot].courseNo, slotData[slot].name, slotData[slot].venue);
    })

    Object.keys(overrideData).forEach(override => {
        [day, slot] = override.split("-");
        console.log(day, slot);
        addOverrideRow(day, slot, overrideData[override].courseNo, overrideData[override].name, overrideData[override].venue);
    })

    setMtechInputs();
    generateTable();

}

function download_data() {
    jsondata = save_data();
    const blob = new Blob([jsondata], { type: "text/json;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "timetable_save.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function save_data() {
    parseInputs();
    data = { slotData: slotData, overrideData: overrideData, MtechData: MtechData };
    return JSON.stringify(data);
}


function save_to_storage() {
    localStorage.setItem("timetableData", save_data());
}

function RunMtechCheck(key) {
    [day, slot] = key.split("-")
    if (slot == "PG") {
        if (MtechData[day]["value"] == true) {
            return `${day}-${MtechData[day]["slot"]}-B`;
        } else if (MtechData[day]["value"] == false) {
            return `${day}-${MtechData[day]["slot"]}-M`;
        }
    }

    if (MtechData[day]["slot"] == slot && MtechData[day]["value"] == true) {
        return `${key}-M`;
    } else if (MtechData[day]["slot"] == slot && MtechData[day]["value"] == false) {
        return `${key}-B`;
    } else {
        return key;
    }
}

function generateTable() {

    parseInputs();
    // Generate Table
    // GM/GT/GW/GH are shown (all together) only if any of them has a course
    let anyGnShown = false;
    Object.keys(slotLayout).forEach(day => {
        slotLayout[day].forEach(slot => {
            if (!GN_SLOTS.includes(slot)) return;
            const d = overrideData[`${day}-${slot}`] || slotData[slot];
            if (d && (d.courseNo || d.name || d.venue)) anyGnShown = true;
        });
    });

    Object.keys(slotLayout).forEach(day => {
        slotLayout[day].forEach(slot => {
            const key = `${day}-${slot}`;
            let data = overrideData[key] || slotData[slot] || null;

            if (data != null) {
                if (data.courseNo == "" && data.name == "" && data.venue == "") {
                    data = null;
                }
            }

            element = document.getElementById(`${RunMtechCheck(key)}`);

            element.classList.replace(element.classList.item(0), colorList[slot]);
            if (data == null) {
                if (slot != "PG"){
                    element.innerHTML = `(${slot})`;
                } else {
                    element.innerHTML = `Lunch`;
                }
                element.classList.add("td-muted");
            } else {
                element.innerHTML = `(${slot}) <br> <strong> ${data.courseNo} </strong><br>${data.name}<br> <span style="font-size: x-small">${data.venue}</span>`;
                element.classList.remove("td-muted");
            }
            


        });
    });

    ["gn-slot-header", "Friday-GF", "Monday-GM", "Tuesday-GT", "Wednesday-GW", "Thursday-GH"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = anyGnShown ? "" : "none";
    });

    save_to_storage();

}

function clear_element(id) {
    const ele = document.getElementById(id);
    ele.innerHTML = "";
}

function clearSlotRows() {
    clear_element("slotInputs");
}

function clearOverrideRows() {
    clear_element("overrideInputs");
}

function clear_tables() {
    clearSlotRows();
    clearOverrideRows();
}

// Moves the save cookie written by earlier versions into localStorage, then deletes it
function migrate_cookie() {
    const cookie = document.cookie.split(";").map(c => c.trim()).find(c => c.startsWith("save_data="));
    if (!cookie) return;

    if (!localStorage.getItem("timetableData")) {
        const saved = cookie.slice("save_data=".length);
        try {
            JSON.parse(saved);
        } catch (error) {
            console.error("Old save cookie is unreadable, leaving it in place:", error);
            return;
        }
        localStorage.setItem("timetableData", saved);
    }

    document.cookie = "save_data=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
}

function load_from_storage() {
    migrate_cookie();

    const saved = localStorage.getItem("timetableData");
    if (saved) {
        process_saved_data(saved);
    }
}

// Typing, dropdowns and checkboxes redraw the timetable straight away
function setupLiveUpdates() {
    ["slotInputs", "overrideInputs", "use_mtech_slot"].forEach(id => {
        const container = document.getElementById(id);
        container.addEventListener("input", generateTable);
        container.addEventListener("change", generateTable);
    });
}

function setupDarkMode() {
    const toggle = document.getElementById("darkModeToggle");
    const savedTheme = localStorage.getItem("theme");

    const mq = window.matchMedia("(prefers-color-scheme: dark)");

    function applyTheme(dark) {
        document.body.classList.toggle("dark-mode", dark);
        document.body.classList.toggle("light-mode", !dark);
        toggle.checked = dark;
    }

    // Saved preference wins; otherwise follow the system (live)
    applyTheme(savedTheme ? savedTheme === "dark" : mq.matches);
    mq.addEventListener("change", (e) => {
        if (!localStorage.getItem("theme")) applyTheme(e.matches);
    });

    // Single source of truth: the body class. The checkbox only mirrors it.
    const syncToggle = () => {
        toggle.checked = document.body.classList.contains("dark-mode");
    };

    toggle.addEventListener("change", () => {
        applyTheme(toggle.checked);
        localStorage.setItem("theme", toggle.checked ? "dark" : "light");
    });

    // Browsers may restore stale checkbox state on reload/back navigation
    window.addEventListener("pageshow", syncToggle);
    window.addEventListener("load", syncToggle);
}


document.addEventListener("DOMContentLoaded", async function () {
    setupDarkMode(); // first, so a failure below can't leave theme/toggle unsynced
    setupLiveUpdates();
    load_from_storage();
    await initializeSemesterSelector();
});

document.addEventListener("keydown", (e) => {
    const isMac = navigator.platform.toUpperCase().includes("MAC");
    const isPrint =
        (isMac && e.metaKey && e.key === "p") ||
        (!isMac && e.ctrlKey && e.key === "p");

    if (isPrint) {
        e.preventDefault();
        printTimetable();
    }
});

document.addEventListener("keydown", (e) => {
  const isMac = navigator.platform.toUpperCase().includes("MAC");

  const isSave =
    (isMac && e.metaKey && e.key === "s") ||
    (!isMac && e.ctrlKey && e.key === "s");

  if (isSave) {
    e.preventDefault();     // stop browser Save dialog
    e.stopPropagation();

    download_data();
  }
});


window.addEventListener("beforeprint", () => {
    // Redirect to your custom print
    printTimetable();
});