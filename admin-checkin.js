// =========================
// ADMIN CHECK-IN (boarding)
// =========================
// Staff scan a passenger's ticket QR code (or type the reference),
// see straight away whether it's good for today, then mark the
// passenger as boarded. Every real check happens on the server
// (/api/checkin): paid, for today, and not already used.

const reader = document.getElementById("checkin-reader");
const cameraBtn = document.getElementById("checkin-camera-btn");
const manualForm = document.getElementById("checkin-manual-form");
const referenceInput = document.getElementById("checkin-reference");

const resultCard = document.getElementById("checkin-result");
const verdictBox = document.getElementById("checkin-verdict");
const verdictTitle = document.getElementById("checkin-verdict-title");
const verdictDetail = document.getElementById("checkin-verdict-detail");
const boardBtn = document.getElementById("checkin-board-btn");
const nextBtn = document.getElementById("checkin-next-btn");

let scanner = null;
let cameraOn = false;
let busy = false;          // true while a ticket is being looked up/boarded
let currentReference = null;

// =========================
// CAMERA
// =========================
async function startCamera() {
    if (typeof Html5Qrcode !== "function") {
        showToast("The scanner couldn't load. Type the reference instead.");
        return;
    }

    try {
        scanner = scanner || new Html5Qrcode("checkin-reader");
        await scanner.start(
            { facingMode: "environment" },  // the back camera on a phone
            { fps: 10, qrbox: { width: 230, height: 230 } },
            onScan
        );
        cameraOn = true;
        reader.classList.add("on");
        cameraBtn.textContent = "Stop camera";
    } catch (err) {
        showToast("Couldn't open the camera. Allow camera access in your browser, or type the reference.");
    }
}

async function stopCamera() {
    if (scanner && cameraOn) {
        try { await scanner.stop(); } catch { /* already stopped */ }
    }
    cameraOn = false;
    reader.classList.remove("on");
    cameraBtn.textContent = "Start camera";
}

cameraBtn.addEventListener("click", () => (cameraOn ? stopCamera() : startCamera()));

function onScan(decodedText) {
    if (busy) return;           // ignore repeat reads of the same code
    checkTicket(decodedText);
}

// =========================
// MANUAL ENTRY
// =========================
manualForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const typed = referenceInput.value.trim();
    if (!typed) {
        showToast("Type a booking reference first.");
        return;
    }
    checkTicket(typed);
});

// A scanned code is the ticket's link (…ticket.html?ref=FSS-XXXXXX);
// a typed one is just the reference. Either way, pull out the reference.
function referenceFrom(text) {
    const fromLink = String(text).match(/[?&]ref=([^&#\s]+)/i);
    return (fromLink ? decodeURIComponent(fromLink[1]) : String(text)).trim().toUpperCase();
}

// =========================
// LOOK UP + SHOW RESULT
// =========================
async function checkTicket(text) {
    busy = true;
    const reference = referenceFrom(text);

    try {
        const ticket = await apiFetch(`/api/checkin/${encodeURIComponent(reference)}`);
        showResult(ticket);
    } catch (err) {
        showResult({ verdict: "not_found", reference, error: err.message });
    }
}

const VERDICTS = {
    ok: { title: "Valid ticket", tone: "good" },
    boarded: { title: "Boarded", tone: "good" },
    already_boarded: { title: "Already used", tone: "bad" },
    wrong_date: { title: "Wrong day", tone: "bad" },
    cancelled: { title: "Not valid", tone: "bad" },
    not_found: { title: "Ticket not found", tone: "bad" }
};

function formatDate(isoDate) {
    if (!isoDate) return "";
    return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", {
        weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
    });
}

function formatTime(timestamp) {
    return new Date(timestamp).toLocaleTimeString("en-GB", {
        hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos"
    });
}

function showResult(ticket) {
    currentReference = ticket.reference || null;
    const verdict = VERDICTS[ticket.verdict] || VERDICTS.not_found;

    verdictBox.className = `checkin-verdict ${verdict.tone}`;
    verdictTitle.textContent = verdict.title;

    const details = {
        ok: "Paid and for today. Check their ID, then mark them as boarded.",
        boarded: ticket.boardedAt ? `Checked in at ${formatTime(ticket.boardedAt)}.` : "",
        already_boarded: ticket.boardedAt ? `This ticket was already used at ${formatTime(ticket.boardedAt)}.` : "This ticket was already used.",
        wrong_date: `This ticket is for ${formatDate(ticket.travelDate)}, not today.`,
        cancelled: `This booking was ${ticket.status || "cancelled"}.`,
        not_found: ticket.error || "No passenger ticket matches that code."
    };
    verdictDetail.textContent = details[ticket.verdict] || details.not_found;

    const set = (id, value) => { document.getElementById(id).textContent = value || "—"; };
    set("checkin-passenger", ticket.passengerName);
    set("checkin-phone", ticket.passengerPhone);
    set("checkin-route", ticket.route);
    set("checkin-datetime", ticket.travelDate ? `${formatDate(ticket.travelDate)} · ${ticket.departureTime}` : "");
    set("checkin-seats", ticket.seatNumbers);
    set("checkin-terminal", ticket.terminalName);
    set("checkin-ref", ticket.reference);

    boardBtn.hidden = ticket.verdict !== "ok";
    boardBtn.disabled = false;

    resultCard.hidden = false;
    resultCard.scrollIntoView({ behavior: "smooth", block: "start" });

    if (navigator.vibrate) navigator.vibrate(verdict.tone === "good" ? 80 : [120, 80, 120]);
}

// =========================
// BOARD
// =========================
boardBtn.addEventListener("click", async () => {
    if (!currentReference) return;
    boardBtn.disabled = true;

    try {
        const result = await apiFetch(`/api/checkin/${encodeURIComponent(currentReference)}/board`, { method: "POST" });
        showResult({ ...result, verdict: "boarded" });
        showToast(`${result.passengerName} is boarded.`, "success");
    } catch (err) {
        // Someone else boarded it a moment ago, or it stopped being valid
        showToast(err.message);
        checkTicket(currentReference);
    }
});

// =========================
// NEXT TICKET
// =========================
nextBtn.addEventListener("click", () => {
    resultCard.hidden = true;
    currentReference = null;
    referenceInput.value = "";
    busy = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
});