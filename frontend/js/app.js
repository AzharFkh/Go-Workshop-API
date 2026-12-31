// Logika Dashboard Terautentikasi: Pemisahan Panel User & Panel Admin
document.addEventListener("DOMContentLoaded", () => {
  const session = getSession();
  if (!session?.token) {
    window.location.href = "index.html";
    return;
  }

  const role = (session.user?.role || "user").toLowerCase();
  const roleBadge = document.getElementById("roleBadge");
  const roleTabs = document.getElementById("roleTabs");
  const tabContent = document.getElementById("tabContent");

  roleBadge.textContent = role.toUpperCase();

  document.getElementById("logoutBtn").addEventListener("click", () => {
    clearSession();
    window.location.href = "index.html";
  });

  // Definisi tab berdasarkan role (modular agar siap ditambah role 'mekanik' di tahap lanjutan)
  const TABS_BY_ROLE = {
    admin: [
      { id: "antrean", label: "Antrean Servis" },
      { id: "daftar_kendaraan", label: "Daftar Kendaraan" },
      { id: "daftar_plat", label: "Daftarkan Plat (WA)" },
      { id: "catat_part", label: "Catat Part Servis" },
      { id: "users", label: "Daftar User" },
    ],
    user: [
      { id: "kendaraan", label: "Kendaraan & Riwayat" },
      { id: "ajukan_user", label: "Ajukan Servis" },
      { id: "tracking_user", label: "Tracking Status" },
    ],
  };

  const tabs = TABS_BY_ROLE[role] || TABS_BY_ROLE.user;
  let activeTab = tabs[0].id;

  function renderTabs() {
    roleTabs.innerHTML = tabs
      .map(
        (t) =>
          `<button class="tab-btn ${t.id === activeTab ? "active" : ""}" data-tab="${t.id}" type="button">${t.label}</button>`
      )
      .join("");

    roleTabs.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        renderTabs();
        renderActiveView();
      });
    });
  }

  async function renderActiveView() {
    if (activeTab === "antrean") return renderAdminAntrean();
    if (activeTab === "daftar_kendaraan") return renderAdminKendaraan();
    if (activeTab === "daftar_plat") return renderAdminDaftarPlat();
    if (activeTab === "catat_part") return renderAdminCatatPart();
    if (activeTab === "users") return renderAdminUsers();
    if (activeTab === "kendaraan") return renderUserKendaraan();
    if (activeTab === "ajukan_user") return renderUserAjukan();
    if (activeTab === "tracking_user") return renderUserTracking();
  }

  // ==================== ADMIN VIEWS ====================
  async function renderAdminAntrean() {
    const res = await apiRequest("/admin/service-requests");
    const rows = res.ok ? res.data : [];

    tabContent.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Antrean Pengajuan Servis</h2>
          <button id="refreshAntreanBtn" class="btn btn-outline btn-sm" type="button">Refresh</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Plat Nomor</th>
                <th>Layanan</th>
                <th>Jadwal & KM</th>
                <th>Keluhan</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${
                rows.length === 0
                  ? `<tr><td colspan="7" class="empty-state">Belum ada pengajuan servis.</td></tr>`
                  : rows
                      .map(
                        (r) => `
                  <tr>
                    <td>#${r.id}</td>
                    <td><strong>${r.plate_num}</strong><br/><span class="hint">${r.whatsapp_number}</span></td>
                    <td>${r.service_type}</td>
                    <td>${r.scheduled_date} ${r.scheduled_time}<br/><span class="hint">${r.current_km} km</span></td>
                    <td>${r.complaint}</td>
                    <td><span class="status-pill status-${r.status}">${statusLabel(r.status)}</span></td>
                    <td class="actions-cell">${renderAdminActionButtons(r)}</td>
                  </tr>`
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </div>`;

    document.getElementById("refreshAntreanBtn").addEventListener("click", renderAdminAntrean);
    tabContent.querySelectorAll("[data-status-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.statusId;
        const nextStatus = btn.dataset.nextStatus;
        await apiRequest(`/admin/service-requests/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        });
        renderAdminAntrean();
      });
    });
  }

  function renderAdminActionButtons(r) {
    if (r.status === "menunggu_konfirmasi") {
      return `
        <button class="btn btn-success btn-sm" data-status-id="${r.id}" data-next-status="antre" type="button">Approve</button>
        <button class="btn btn-danger btn-sm" data-status-id="${r.id}" data-next-status="ditolak" type="button">Reject</button>
      `;
    }
    if (r.status === "antre") {
      return `<button class="btn btn-primary btn-sm" data-status-id="${r.id}" data-next-status="dikerjakan" type="button">Mulai Kerjakan</button>`;
    }
    if (r.status === "dikerjakan") {
      return `<button class="btn btn-success btn-sm" data-status-id="${r.id}" data-next-status="selesai" type="button">Tandai Selesai</button>`;
    }
    if (r.status === "selesai") {
      return `<button class="btn btn-success btn-sm" data-status-id="${r.id}" data-next-status="siap_diambil" type="button">Siap Diambil</button>`;
    }
    return `<span class="hint">Selesai</span>`;
  }

  async function renderAdminKendaraan() {
    const res = await apiRequest("/admin/vehicles");
    const vehicles = res.ok ? extractList(res.data) : [];

    tabContent.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Daftar Kendaraan & Pemilik</h2>
          <button id="refreshAdminVehiclesBtn" class="btn btn-outline btn-sm" type="button">Refresh</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Plat Nomor</th>
                <th>Tipe</th>
                <th>Kilometer</th>
                <th>Pemilik (User)</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${
                vehicles.length === 0
                  ? `<tr><td colspan="5" class="empty-state">Belum ada kendaraan terdaftar.</td></tr>`
                  : vehicles
                      .map(
                        (v) => `
                  <tr>
                    <td><strong>${v.plate_num}</strong></td>
                    <td>${v.vehicle_type}</td>
                    <td>${v.range} km</td>
                    <td>${
                      v.owner_name
                        ? `<strong>${v.owner_name}</strong><br/><span class="hint">${v.owner_email || ""}</span>`
                        : `<span class="hint">Belum Terhubung</span>`
                    }</td>
                    <td class="actions-cell">
                      <button class="btn btn-outline btn-sm" data-vehicle-history-id="${v.id}" data-vehicle-plate="${v.plate_num}" type="button">Lihat Riwayat</button>
                    </td>
                  </tr>`
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
        <div id="adminVehicleHistoryBox" style="margin-top: 20px;"></div>
      </div>`;

    document.getElementById("refreshAdminVehiclesBtn").addEventListener("click", renderAdminKendaraan);
    tabContent.querySelectorAll("[data-vehicle-history-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const vid = btn.dataset.vehicleHistoryId;
        const plate = btn.dataset.vehiclePlate;
        const hRes = await apiRequest(`/admin/vehicles/${vid}/service-requests`);
        const items = hRes.ok ? extractList(hRes.data) : [];

        document.getElementById("adminVehicleHistoryBox").innerHTML = `
          <h3 class="card-title" style="margin-bottom: 10px;">Riwayat Pengajuan Servis — ${plate}</h3>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Jadwal</th>
                  <th>Jenis Servis</th>
                  <th>KM</th>
                  <th>Keluhan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${
                  items.length === 0
                    ? `<tr><td colspan="6" class="empty-state">Kendaraan ini belum pernah mengajukan servis.</td></tr>`
                    : items
                        .map(
                          (r) => `
                    <tr>
                      <td>#${r.id}</td>
                      <td>${r.scheduled_date} ${r.scheduled_time}</td>
                      <td>${r.service_type}</td>
                      <td>${r.current_km} km</td>
                      <td>${r.complaint || "-"}</td>
                      <td><span class="status-pill status-${r.status}">${statusLabel(r.status)}</span></td>
                    </tr>`
                        )
                        .join("")
                }
              </tbody>
            </table>
          </div>`;
      });
    });
  }

  function renderAdminDaftarPlat() {
    tabContent.innerHTML = `
      <div class="card card-narrow">
        <div class="card-header">
          <h2 class="card-title">Daftarkan Plat Nomor (Data dari WA)</h2>
        </div>
        <div id="adminPlateAlert" class="alert hidden"></div>
        <form id="adminRegisterPlateForm">
          <div class="form-group">
            <label for="adminPlateNum">Plat Nomor</label>
            <input id="adminPlateNum" type="text" placeholder="Contoh: B 9999 XYZ" required />
          </div>
          <div class="form-group">
            <label for="adminVehicleType">Tipe Kendaraan</label>
            <select id="adminVehicleType" required>
              <option value="">-- Pilih Tipe Kendaraan --</option>
              <option value="Motor">Motor</option>
              <option value="Mobil">Mobil</option>
            </select>
          </div>
          <div class="form-group">
            <label for="adminInitialKm">Kilometer Awal</label>
            <input id="adminInitialKm" type="number" min="0" placeholder="Contoh: 12000" required />
          </div>
          <button class="btn btn-primary btn-full" type="submit">Simpan Plat Nomor</button>
        </form>
      </div>`;

    document.getElementById("adminRegisterPlateForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const alertEl = document.getElementById("adminPlateAlert");
      const plate = normalizePlate(document.getElementById("adminPlateNum").value);
      const res = await apiRequest("/admin/vehicles", {
        method: "POST",
        body: JSON.stringify({
          plate_num: plate,
          vehicle_type: document.getElementById("adminVehicleType").value.trim(),
          range: Number(document.getElementById("adminInitialKm").value),
        }),
      });
      alertEl.className = `alert ${res.ok ? "alert-success" : "alert-error"}`;
      alertEl.textContent = res.ok
        ? `Plat ${plate} berhasil didaftarkan! User sekarang dapat Register atau Ajukan Servis.`
        : res.error;
      alertEl.classList.remove("hidden");
      if (res.ok) e.target.reset();
    });
  }

  async function renderAdminCatatPart() {
    const vRes = await apiRequest("/admin/vehicles");
    const vehicles = vRes.ok ? extractList(vRes.data) : [];

    tabContent.innerHTML = `
      <div class="card card-narrow">
        <div class="card-header">
          <h2 class="card-title">Catat Part & Riwayat Servis</h2>
        </div>
        <div id="partAlert" class="alert hidden"></div>
        <form id="partForm">
          <div class="form-group">
            <label for="partVehicleId">Pilih Kendaraan</label>
            <select id="partVehicleId" required>
              ${vehicles.map((v) => `<option value="${v.id}">${v.plate_num} — ${v.vehicle_type}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label for="partName">Nama Part / Tindakan</label>
            <input id="partName" type="text" placeholder="Contoh: Oli Mesin Yamalube" required />
          </div>
          <div class="form-group">
            <label for="partAmount">Jumlah (Qty)</label>
            <input id="partAmount" type="number" min="1" value="1" required />
          </div>
          <button class="btn btn-primary btn-full" type="submit">Simpan Catatan Servis</button>
        </form>
      </div>`;

    document.getElementById("partForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const vid = document.getElementById("partVehicleId").value;
      const alertEl = document.getElementById("partAlert");
      const res = await apiRequest(`/vehicles/${vid}/dataservices`, {
        method: "POST",
        body: JSON.stringify({
          part_name: document.getElementById("partName").value.trim(),
          amount: Number(document.getElementById("partAmount").value),
        }),
      });
      alertEl.className = `alert ${res.ok ? "alert-success" : "alert-error"}`;
      alertEl.textContent = res.ok ? "Catatan part servis berhasil disimpan." : res.error;
      alertEl.classList.remove("hidden");
      if (res.ok) e.target.reset();
    });
  }

  async function renderAdminUsers() {
    const res = await apiRequest("/users?page=1&limit=100");
    const users = res.ok ? extractList(res.data) : [];

    tabContent.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Daftar User Terdaftar</h2>
          <button id="refreshUsersBtn" class="btn btn-outline btn-sm" type="button">Refresh</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Nama</th><th>Email</th><th>Role</th></tr></thead>
            <tbody>
              ${users.map((u) => `<tr><td>#${u.id}</td><td>${u.name}</td><td>${u.email}</td><td>${u.role || "user"}</td></tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>`;

    document.getElementById("refreshUsersBtn").addEventListener("click", renderAdminUsers);
  }

  // ==================== USER VIEWS ====================
  async function renderUserKendaraan() {
    const res = await apiRequest("/vehicles");
    if (!res.ok) {
      tabContent.innerHTML = `<div class="card"><div class="alert alert-error">${res.error}</div></div>`;
      return;
    }
    const vehicles = extractList(res.data);

    tabContent.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">Kendaraan & Riwayat Servis Saya</h2>
          <button id="refreshVehiclesBtn" class="btn btn-outline btn-sm" type="button">Refresh</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Plat Nomor</th><th>Tipe Kendaraan</th><th>Kilometer</th><th>Aksi</th></tr></thead>
            <tbody>
              ${
                vehicles.length === 0
                  ? `<tr><td colspan="4" class="empty-state">Belum ada kendaraan terhubung.</td></tr>`
                  : vehicles
                      .map(
                        (v) => `
                  <tr>
                    <td><strong>${v.plate_num}</strong></td>
                    <td>${v.vehicle_type}</td>
                    <td>${v.range} km</td>
                    <td><button class="btn btn-outline btn-sm" data-history-vid="${v.vehicle_id || v.id}" data-history-plate="${v.plate_num}" type="button">Lihat Riwayat</button></td>
                  </tr>`
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>
        <div id="userHistoryBox" style="margin-top: 20px;"></div>
      </div>`;

    document.getElementById("refreshVehiclesBtn").addEventListener("click", renderUserKendaraan);

    async function loadUserVehicleHistory(vid, plate) {
      const [reqRes, partRes] = await Promise.all([
        apiRequest(`/vehicles/${vid}/service-requests`),
        apiRequest(`/vehicles/${vid}/dataservices`),
      ]);
      const bookings = reqRes.ok ? extractList(reqRes.data) : [];
      const parts = partRes.ok ? extractList(partRes.data) : [];

      const box = document.getElementById("userHistoryBox");
      if (!box) return;
      box.innerHTML = `
        <h3 class="card-title" style="margin-bottom: 10px;">Riwayat Pengajuan Servis — ${plate}</h3>
        <div class="table-wrap" style="margin-bottom: 20px;">
          <table>
            <thead><tr><th>Jadwal</th><th>Jenis Servis</th><th>KM</th><th>Keluhan</th><th>Status</th></tr></thead>
            <tbody>
              ${
                bookings.length === 0
                  ? `<tr><td colspan="5" class="empty-state">Belum ada riwayat pengajuan servis.</td></tr>`
                  : bookings
                      .map(
                        (r) => `
                  <tr>
                    <td>${r.scheduled_date} ${r.scheduled_time}</td>
                    <td>${r.service_type}</td>
                    <td>${r.current_km} km</td>
                    <td>${r.complaint || "-"}</td>
                    <td><span class="status-pill status-${r.status}">${statusLabel(r.status)}</span></td>
                  </tr>`
                      )
                      .join("")
              }
            </tbody>
          </table>
        </div>

        <h3 class="card-title" style="margin-bottom: 10px;">Riwayat Part Servis — ${plate}</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tanggal</th><th>Part / Tindakan</th><th>Qty</th></tr></thead>
            <tbody>
              ${
                parts.length === 0
                  ? `<tr><td colspan="3" class="empty-state">Belum ada riwayat part servis.</td></tr>`
                  : parts.map((i) => `<tr><td>${i.created_at || "-"}</td><td>${i.part_name}</td><td>${i.amount}</td></tr>`).join("")
              }
            </tbody>
          </table>
        </div>`;
    }

    tabContent.querySelectorAll("[data-history-vid]").forEach((btn) => {
      btn.addEventListener("click", () => {
        loadUserVehicleHistory(btn.dataset.historyVid, btn.dataset.historyPlate);
      });
    });

    if (vehicles.length > 0) {
      const first = vehicles[0];
      loadUserVehicleHistory(first.vehicle_id || first.id, first.plate_num);
    }
  }

  async function renderUserAjukan() {
    const vRes = await apiRequest("/vehicles");
    const vehicles = vRes.ok ? extractList(vRes.data) : [];

    tabContent.innerHTML = `
      <div class="card card-narrow">
        <div class="card-header"><h2 class="card-title">Ajukan Servis Kendaraan</h2></div>
        <div id="userBookAlert" class="alert hidden"></div>
        <form id="userBookForm">
          <div class="form-group">
            <label for="uPlate">Pilih Kendaraan</label>
            <select id="uPlate" required>
              ${vehicles.map((v) => `<option value="${v.plate_num}">${v.plate_num} — ${v.vehicle_type}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label for="uServiceType">Jenis Servis</label>
            <select id="uServiceType" required>
              <option value="Servis Ringan">Servis Ringan</option>
              <option value="Servis Besar">Servis Besar</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>
          <div class="form-group">
            <label for="uWa">Nomor WhatsApp</label>
            <div class="input-prefix-group">
              <span class="input-prefix">+62</span>
              <input id="uWa" type="tel" placeholder="81234567890" required />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group"><label for="uDate">Tanggal</label><input id="uDate" type="date" required /></div>
            <div class="form-group"><label for="uTime">Jam (09:00 - 16:00)</label><select id="uTime" required></select></div>
          </div>
          <div class="form-group"><label for="uKm">Kilometer Terbaru</label><input id="uKm" type="number" min="0" required /></div>
          <div class="form-group"><label for="uComplaint">Keluhan <span class="hint" style="display:inline; font-weight:400;">(Opsional)</span></label><textarea id="uComplaint" rows="3"></textarea></div>
          <button class="btn btn-primary btn-full" type="submit">Kirim Pengajuan</button>
        </form>
      </div>`;

    const uDate = document.getElementById("uDate");
    const uTime = document.getElementById("uTime");
    uDate.min = getTodayLocalISO();
    uDate.value = getTodayLocalISO();
    populateOperatingHours(uTime, uDate.value);
    uDate.addEventListener("change", () => populateOperatingHours(uTime, uDate.value));

    document.getElementById("userBookForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const alertEl = document.getElementById("userBookAlert");
      const res = await apiRequest("/public/service-requests", {
        method: "POST",
        body: JSON.stringify({
          plate_num: document.getElementById("uPlate").value,
          service_type: document.getElementById("uServiceType").value,
          whatsapp_number: normalizeWaNumber(document.getElementById("uWa").value),
          scheduled_date: document.getElementById("uDate").value,
          scheduled_time: document.getElementById("uTime").value,
          current_km: Number(document.getElementById("uKm").value),
          complaint: document.getElementById("uComplaint").value.trim(),
        }),
      });
      alertEl.className = `alert ${res.ok ? "alert-success" : "alert-error"}`;
      alertEl.textContent = res.ok ? "Pengajuan servis berhasil dikirim (Menunggu Konfirmasi Admin)." : res.error;
      alertEl.classList.remove("hidden");
      if (res.ok) e.target.reset();
    });
  }

  async function renderUserTracking() {
    const vRes = await apiRequest("/vehicles");
    const vehicles = vRes.ok ? extractList(vRes.data) : [];
    const firstPlate = vehicles[0]?.plate_num || "";
    const STEPS = ["menunggu_konfirmasi", "antre", "dikerjakan", "selesai", "siap_diambil"];

    tabContent.innerHTML = `
      <div class="card">
        <div class="card-header"><h2 class="card-title">Tracking Status Servis</h2></div>
        <div class="form-group" style="max-width: 340px;">
          <label for="uTrackPlate">Pilih Plat Nomor</label>
          <select id="uTrackPlate">
            ${vehicles.map((v) => `<option value="${v.plate_num}">${v.plate_num} — ${v.vehicle_type}</option>`).join("")}
          </select>
        </div>
        <div id="uTrackResult"></div>
      </div>`;

    async function loadTrack(plate) {
      const box = document.getElementById("uTrackResult");
      if (!plate) {
        box.innerHTML = `<p class="empty-state">Tidak ada kendaraan.</p>`;
        return;
      }
      const res = await apiRequest(`/public/service-requests/track?plate=${encodeURIComponent(plate)}`);
      if (!res.ok) {
        box.innerHTML = `<div class="alert alert-info">${res.error}</div>`;
        return;
      }
      const r = res.data;
      const idx = STEPS.indexOf(r.status);
      box.innerHTML = `
        <div class="vehicle-info-box">
          <strong>${r.plate_num}</strong> — ${r.service_type} (${r.scheduled_date} ${r.scheduled_time})
          <br/>Keluhan: ${r.complaint}
        </div>
        ${
          r.status === "ditolak"
            ? `<div class="alert alert-error">Pengajuan ditolak oleh Admin.</div>`
            : `<div class="stepper">${STEPS.map((s, i) => `<div class="step ${i < idx ? "done" : i === idx ? "current" : ""}">${statusLabel(s)}</div>`).join("")}</div>`
        }`;
    }

    document.getElementById("uTrackPlate").addEventListener("change", (e) => loadTrack(e.target.value));
    loadTrack(firstPlate);
  }

  renderTabs();
  renderActiveView();
});
