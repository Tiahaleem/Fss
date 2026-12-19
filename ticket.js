// =========================
// TICKET PAGE
// =========================
// Reads ?ref=CODE from the URL, loads the real booking's full
// details, and shows them as a clean, printable ticket.

const loadingEl = document.getElementById("ticket-loading");
const notFoundEl = document.getElementById("ticket-not-found");
const ticketCard = document.getElementById("ticket-card");
const ticketActions = document.getElementById("ticket-actions");

async function loadTicket() {
    const reference = new URLSearchParams(window.location.search).get("ref");

    if (!reference) {
        loadingEl.style.display = "none";
        notFoundEl.style.display = "block";
        return;
    }

    try {
        const ticket = await apiFetch(`/api/bookings/${encodeURIComponent(reference)}/ticket`);

        const travelDate = new Date(ticket.travelDate).toLocaleDateString("en-GB", {
            weekday: "long", day: "numeric", month: "long", year: "numeric"
        });

        document.getElementById("ticket-route").textContent = ticket.route;
        document.getElementById("ticket-datetime").textContent = `${travelDate} · ${ticket.departureTime}`;
        document.getElementById("ticket-passenger").textContent = ticket.passengerName;
        document.getElementById("ticket-seats").textContent = ticket.seatNumbers;
        document.getElementById("ticket-vehicle").textContent = ticket.vehicleName
            ? `${ticket.vehicleName}${ticket.vehiclePlate ? ` (${ticket.vehiclePlate})` : ""}`
            : "—";

        const driverField = document.getElementById("ticket-driver-field");
        if (ticket.driverName) {
            document.getElementById("ticket-driver").textContent = `${ticket.driverName} — ${ticket.driverPhone}`;
            driverField.style.display = "";
        }

        document.getElementById("ticket-duration").textContent = ticket.duration;
        document.getElementById("ticket-luggage").textContent = `Up to ${ticket.maxLuggageKg}kg per passenger`;
        document.getElementById("ticket-terminal").textContent = ticket.terminalName;
        document.getElementById("ticket-terminal-address").textContent = ticket.terminalAddress;
        document.getElementById("ticket-price").textContent = ticket.price;
        document.getElementById("ticket-reference").textContent = ticket.reference;

        const statusBadge = document.getElementById("ticket-status-badge");
        statusBadge.textContent = ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1);
        statusBadge.className = `ticket-status-badge ${ticket.status}`;

        showBoardingQr(ticket);

        loadingEl.style.display = "none";
        ticketCard.style.display = "block";
        ticketActions.style.display = "block";

        document.title = `Ticket ${ticket.reference} | FSS Transport`;
    } catch (err) {
        loadingEl.style.display = "none";
        notFoundEl.style.display = "block";
    }
}

document.getElementById("print-ticket-btn").addEventListener("click", () => {
    window.print();
});

loadTicket();

// =========================
// BOARDING QR CODE
// =========================
// The code holds this ticket's own link, so staff can scan it on the
// admin Check-in page (and any phone camera just opens the ticket).
// The real checks — paid, for today, not already used — happen on
// the server when staff scan it.
function showBoardingQr(ticket) {
    const qrBlock = document.getElementById("ticket-qr-block");
    const qrBox = document.getElementById("ticket-qr");
    const qrNote = document.getElementById("ticket-qr-note");

    if (ticket.status !== "confirmed") {
        qrBlock.style.display = "none";
        return;
    }

    if (typeof qrcode === "function") {
        const ticketLink = `https://fsstransport.com.ng/ticket.html?ref=${encodeURIComponent(ticket.reference)}`;
        const qr = qrcode(0, "M");
        qr.addData(ticketLink);
        qr.make();
        qrBox.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    } else {
        qrBox.textContent = ticket.reference;
    }

    if (ticket.boardedAt) {
        const boardedTime = new Date(ticket.boardedAt).toLocaleTimeString("en-GB", {
            hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos"
        });
        qrNote.textContent = `Boarded at ${boardedTime}. This ticket has been used.`;
        qrBlock.classList.add("used");
    }
}