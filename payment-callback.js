// =========================
// PAYMENT CALLBACK
// =========================
// Paystack, Flutterwave or Credo sends the customer here after
// checkout — each uses different URL parameter names, so this
// figures out which one just happened. Either way, this page's whole
// job is to ask OUR server "did this actually succeed?" — never
// trusting the redirect itself, since that's just a browser
// navigating and proves nothing on its own.

const verifyingView = document.getElementById("verifying-view");
const successView = document.getElementById("success-view");
const failureView = document.getElementById("failure-view");
const confirmedReference = document.getElementById("confirmed-reference");
const trackBtn = document.getElementById("track-btn");
const failureMessage = document.getElementById("failure-message");

async function verifyPayment() {
    const params = new URLSearchParams(window.location.search);

    // Paystack sends ?reference= or ?trxref=. Flutterwave sends
    // ?tx_ref= (and ?transaction_id=, which we don't need since our
    // own tx_ref is what verify_by_reference looks up).
    // Credo: we put ?gateway=credo&ref=CRD-... in the return link
    // ourselves, so it's checked first (Credo may also add its own
    // ?reference=, which must not be mistaken for a Paystack one).
    const credoRef = params.get("gateway") === "credo" ? params.get("ref") : null;
    const paystackReference = credoRef ? null : (params.get("reference") || params.get("trxref"));
    const flutterwaveRef = credoRef ? null : params.get("tx_ref");

    if (!credoRef && !paystackReference && !flutterwaveRef) {
        verifyingView.style.display = "none";
        failureMessage.textContent = "No payment reference was found in the link. If you completed a payment, contact support with your bank receipt.";
        failureView.style.display = "block";
        return;
    }

    const verifyUrl = credoRef
        ? `/api/payments/credo/verify/${encodeURIComponent(credoRef)}`
        : flutterwaveRef
            ? `/api/payments/flutterwave/verify/${encodeURIComponent(flutterwaveRef)}`
            : `/api/payments/verify/${encodeURIComponent(paystackReference)}`;

    try {
        const result = await apiFetch(verifyUrl, { asCustomer: true });

        confirmedReference.textContent = result.reference;
        trackBtn.href = `track.html?ref=${encodeURIComponent(result.reference)}`;

        // Passenger bookings get a boarding ticket with a QR code
        // (parcel references start with PCL- and have no ticket).
        if (!String(result.reference).startsWith("PCL-")) {
            const ticketBtn = document.getElementById("ticket-btn");
            ticketBtn.href = `ticket.html?ref=${encodeURIComponent(result.reference)}`;
            ticketBtn.style.display = "block";
            trackBtn.classList.remove("pay-btn");
            trackBtn.classList.add("book-another-btn");
            trackBtn.style.cssText = "display:block; text-decoration:none; text-align:center;";
        }

        // Only passenger bookings have a route to reverse — a parcel
        // booking's result won't have these fields at all.
        if (result.fromCity && result.toCity) {
            const returnTripPrompt = document.getElementById("return-trip-prompt");
            const returnTripBtn = document.getElementById("return-trip-btn");

            returnTripBtn.href = `book_a_trip.html?from=${encodeURIComponent(result.toCity)}&to=${encodeURIComponent(result.fromCity)}`;
            returnTripPrompt.style.display = "block";
        }

        verifyingView.style.display = "none";
        successView.style.display = "block";
    } catch (err) {
        verifyingView.style.display = "none";
        failureMessage.textContent = err.message || "This payment wasn't successful, so no booking was created — nothing was charged.";
        failureView.style.display = "block";
    }
}

verifyPayment();