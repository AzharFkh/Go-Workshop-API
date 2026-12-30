// Logika Halaman Publik: Mode Switcher, Cek Plat & Pengajuan Servis, Tracking Status Live
document.addEventListener("DOMContentLoaded", () => {
  // Jika sudah login, langsung arahkan ke dashboard
  const session = getSession();
  if (session?.token) {
    window.location.href = "app.html";
    return;
  }

  const modeBtns = document.querySelectorAll(".pill-btn[data-mode]");
  const sections = {
    booking: document.getElementById("sectionBooking"),
    tracking: document.getElementById("sectionTracking"),
  };
  const authModal = document.getElementById("authModal");

  function switchMode(mode) {
    modeBtns.forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
    Object.entries(sections).forEach(([k, el]) => el.classList.toggle("hidden", k !== mode));
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => switchMode(btn.dataset.mode));
  });

  document.getElementById("goLoginBtn")?.addEventListener("click", () => {
    authModal?.classList.remove("hidden");
  });

  document.getElementById("closeAuthModalBtn")?.addEventListener("click", () => {
    authModal?.classList.add("hidden");
  });

  authModal?.addEventListener("click", (e) => {
    if (e.target === authModal) authModal.classList.add("hidden");
  });

  // --- Booking Flow ---
  const checkPlateForm = document.getElementById("checkPlateForm");
  const bookingPlateInput = document.getElementById("bookingPlate");
  const bookingAlert = document.getElementById("bookingAlert");
  const bookingFormWrap = document.getElementById("bookingFormWrap");
  const vehicleInfoBox = document.getElementById("vehicleInfoBox");
  const serviceRequestForm = document.getElementById("serviceRequestForm");

  const scheduleDateInput = document.getElementById("scheduleDate");
  const scheduleTimeSelect = document.getElementById("scheduleTime");

  function initScheduleControls() {
    const today = getTodayLocalISO();
    if (scheduleDateInput) {
      scheduleDateInput.min = today;
      if (!scheduleDateInput.value || scheduleDateInput.value < today) {
        scheduleDateInput.value = today;
      }
      populateOperatingHours(scheduleTimeSelect, scheduleDateInput.value);
    }
  }

  scheduleDateInput?.addEventListener("change", () => {
    populateOperatingHours(scheduleTimeSelect, scheduleDateInput.value);
  });

  initScheduleControls();

  let verifiedPlate = "";

  function showBookingAlert(type, message, showWaButton = false, plate = "") {
    bookingAlert.className = `alert alert-${type}`;
    bookingAlert.innerHTML = `<p>${message}</p>`;
    if (showWaButton) {
      bookingAlert.innerHTML += `
        <div class="wa-box">
          <a class="btn btn-success btn-sm" href="${getWaContactUrl(plate)}" target="_blank" rel="noopener">
            Hubungi Admin via WhatsApp
          </a>
        </div>`;
    }
    bookingAlert.classList.remove("hidden");
  }

  checkPlateForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    bookingAlert.classList.add("hidden");
    bookingFormWrap.classList.add("hidden");

    const plate = normalizePlate(bookingPlateInput.value);
    bookingPlateInput.value = plate;
    if (!plate) return;

    const res = await apiRequest(`/public/vehicles/check?plate=${encodeURIComponent(plate)}`);
    if (!res.ok) {
      const needWa = res.status === 404;
      showBookingAlert("error", res.error, needWa, plate);
      return;
    }

    verifiedPlate = res.data.plate_num;
    vehicleInfoBox.innerHTML = `
      <strong>Kendaraan Terdaftar:</strong> ${res.data.plate_num} — ${res.data.vehicle_type || "Kendaraan"}
      <br/><span style="color: var(--muted);">KM Terakhir tercatat: ${res.data.range ?? "-"} km</span>
    `;
    document.getElementById("currentKm").value = res.data.range || "";
    bookingFormWrap.classList.remove("hidden");
  });

  serviceRequestForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    bookingAlert.classList.add("hidden");

    const payload = {
      plate_num: verifiedPlate,
      service_type: document.getElementById("serviceType").value,
      whatsapp_number: normalizeWaNumber(document.getElementById("waNumber").value),
      scheduled_date: document.getElementById("scheduleDate").value,
      scheduled_time: document.getElementById("scheduleTime").value,
      current_km: Number(document.getElementById("currentKm").value),
      complaint: document.getElementById("complaint").value.trim(),
    };

    const res = await apiRequest("/public/service-requests", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      showBookingAlert("error", res.error);
      return;
    }

    serviceRequestForm.reset();
    bookingFormWrap.classList.add("hidden");
    showBookingAlert(
      "success",
      `Pengajuan servis untuk <strong>${verifiedPlate}</strong> berhasil dikirim! Status saat ini: <strong>Menunggu Konfirmasi Admin</strong>. Anda dapat memantau progresnya di tab <strong>Cek Status</strong>.`
    );
  });

  // --- Tracking Flow ---
  const trackingForm = document.getElementById("trackingForm");
  const trackingPlate = document.getElementById("trackingPlate");
  const trackingAlert = document.getElementById("trackingAlert");
  const trackingResult = document.getElementById("trackingResult");

  const STEPS = ["menunggu_konfirmasi", "antre", "dikerjakan", "selesai", "siap_diambil"];

  trackingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    trackingAlert.classList.add("hidden");
    trackingResult.classList.add("hidden");

    const plate = normalizePlate(trackingPlate.value);
    trackingPlate.value = plate;

    const res = await apiRequest(`/public/service-requests/track?plate=${encodeURIComponent(plate)}`);
    if (!res.ok) {
      trackingAlert.className = "alert alert-error";
      trackingAlert.textContent = res.error;
      trackingAlert.classList.remove("hidden");
      return;
    }

    const r = res.data;
    const currentIdx = STEPS.indexOf(r.status);

    let stepperHtml = "";
    if (r.status === "ditolak") {
      stepperHtml = `<div class="alert alert-error" style="margin-top:12px;">Pengajuan servis ini <strong>Ditolak</strong> oleh Admin. Silakan hubungi Admin via WhatsApp untuk info lebih lanjut.</div>`;
    } else {
      stepperHtml = `<div class="stepper">
        ${STEPS.map((st, idx) => {
          const cls = idx < currentIdx ? "done" : idx === currentIdx ? "current" : "";
          return `<div class="step ${cls}">${statusLabel(st)}</div>`;
        }).join("")}
      </div>`;
    }

    trackingResult.innerHTML = `
      <div class="vehicle-info-box">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <strong>${r.plate_num} (${r.vehicle_type || "Kendaraan"})</strong>
          <span class="status-pill status-${r.status}">${statusLabel(r.status)}</span>
        </div>
        <p style="margin-top:6px;"><strong>Layanan:</strong> ${r.service_type} | <strong>Jadwal:</strong> ${r.scheduled_date} ${r.scheduled_time}</p>
        <p><strong>Keluhan:</strong> ${r.complaint}</p>
      </div>
      ${stepperHtml}
    `;
    trackingResult.classList.remove("hidden");
  });
});
