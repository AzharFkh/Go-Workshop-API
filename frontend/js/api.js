// Konfigurasi & Helper API Go Bengkel
const ADMIN_WHATSAPP = "6281234567890"; // Ganti dengan nomor WA Admin Bengkel
const STORAGE_KEY = "go_bengkel_demo_db_v3";
// Saat dibuka di localhost dev server (misal :8090 / :5500), tembak langsung ke backend :8600.
// Saat di belakang Nginx baremetal (port 80/443), gunakan relative '/api'.
const LOCAL_DEV_PORTS = ["8650", "8090", "5500", "3000", "8080"];
const API_BASE = LOCAL_DEV_PORTS.includes(window.location.port)
  ? "http://localhost:8600/api"
  : "/api";

function normalizePlate(plate) {
  return String(plate || "").replace(/\s+/g, "").toUpperCase();
}

function normalizeWaNumber(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("62")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits ? `+62${digits}` : "";
}

function getWaContactUrl(plate = "") {
  const cleanPlate = normalizePlate(plate);
  const text = cleanPlate
    ? `Halo Admin Bengkel, saya ingin mendaftarkan plat nomor kendaraan saya (${cleanPlate}) agar bisa mengakses portal servis.`
    : "Halo Admin Bengkel, saya ingin mendaftarkan plat nomor kendaraan saya.";
  return `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

function getTodayLocalISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function populateOperatingHours(selectEl, selectedDate) {
  if (!selectEl) return;
  const slots = [
    "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
    "12:00", "12:30", "13:00", "13:30", "14:00", "14:30",
    "15:00", "15:30", "16:00",
  ];
  const isToday = selectedDate === getTodayLocalISO();
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const options = slots.map((slot) => {
    const [hh, mm] = slot.split(":").map(Number);
    const disabled = isToday && hh * 60 + mm < nowMinutes;
    return `<option value="${slot}" ${disabled ? "disabled" : ""}>${slot} WIB${disabled ? " (Lewat)" : ""}</option>`;
  });
  selectEl.innerHTML = `<option value="">-- Pilih Jam (24 Jam) --</option>` + options.join("");
}

function extractList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.vehicles)) return data.vehicles;
  return [];
}

function statusLabel(status) {
  const map = {
    menunggu_konfirmasi: "Menunggu Konfirmasi",
    antre: "Antre",
    dikerjakan: "Dikerjakan",
    selesai: "Selesai",
    siap_diambil: "Siap Diambil",
    ditolak: "Ditolak",
  };
  return map[status] || status;
}

// --- Session Helpers ---
function getSession() {
  try {
    return JSON.parse(localStorage.getItem("bengkel_session") || "null");
  } catch {
    return null;
  }
}

function setSession(session) {
  localStorage.setItem("bengkel_session", JSON.stringify(session));
}

function clearSession() {
  localStorage.removeItem("bengkel_session");
}

// --- Demo Store (digunakan saat mode preview / endpoint Phase 2 belum tersedia) ---
function initDemoDB() {
  const existing = localStorage.getItem(STORAGE_KEY);
  if (existing) return JSON.parse(existing);

  const seed = {
    users: [
      { id: 1, name: "Admin Bengkel", email: "admin@bengkel.id", role: "admin" },
      { id: 2, name: "Budi Santoso", email: "user@bengkel.id", role: "user" },
      { id: 3, name: "budi_admin", email: "budi@email.com", role: "admin" },
      { id: 4, name: "andi_user", email: "andi@email.com", role: "user" },
    ],
    vehicles: [
      { id: 1, user_id: 2, plate_num: "B1234ABC", vehicle_type: "Motor", range: 18500 },
      { id: 2, user_id: 2, plate_num: "D5678XYZ", vehicle_type: "Mobil", range: 45200 },
    ],
    service_requests: [
      {
        id: 1,
        vehicle_id: 2,
        plate_num: "D5678XYZ",
        vehicle_type: "Mobil",
        service_type: "Servis Ringan",
        whatsapp_number: "+6281234567890",
        scheduled_date: "2026-12-30",
        scheduled_time: "10:00",
        current_km: 45200,
        complaint: "Ganti oli rutin dan cek rem depan agak bunyi",
        status: "menunggu_konfirmasi",
      },
    ],
    data_services: [
      { id: 1, vehicle_id: 1, plate_num: "B1234ABC", part_name: "Oli MPX2 0.8L", amount: 1, created_at: "2026-11-12" },
      { id: 2, vehicle_id: 1, plate_num: "B1234ABC", part_name: "Kampas Rem Depan", amount: 1, created_at: "2026-11-12" },
    ],
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

function saveDemoDB(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function showDemoBannerIfNeeded(isDemo) {
  const banner = document.getElementById("demoBanner");
  if (banner && isDemo) banner.classList.remove("hidden");
}

// --- API Wrapper dengan fallback otomatis ke Demo Store ---
async function apiRequest(path, options = {}) {
  const session = getSession();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };
  if (session?.token) {
    headers["Authorization"] = `Bearer ${session.token}`;
  }

  try {
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const contentType = res.headers.get("content-type") || "";
    const data = contentType.includes("application/json") ? await res.json() : null;

    // Jika dev server statis (404/405/501 tanpa JSON error dari Go) -> masuk mode preview
    if ([404, 405, 501].includes(res.status) && !data?.error) {
      throw new Error("PREVIEW_FALLBACK");
    }
    if (!res.ok) {
      if (res.status === 401 && !path.startsWith("/auth/")) {
        clearSession();
        window.location.href = "index.html";
      }
      return { ok: false, status: res.status, error: data?.error || data?.message || "Terjadi kesalahan." };
    }
    return { ok: true, status: res.status, data };
  } catch {
    showDemoBannerIfNeeded(true);
    return handleDemoFallback(path, options);
  }
}

function handleDemoFallback(path, options = {}) {
  const db = initDemoDB();
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const session = getSession();

  // 1. Public: Check Plate
  if (path.startsWith("/public/vehicles/check")) {
    const q = new URLSearchParams(path.split("?")[1] || "");
    const plate = normalizePlate(q.get("plate"));
    const vehicle = db.vehicles.find((v) => v.plate_num === plate);
    if (!vehicle) {
      return { ok: false, status: 404, error: "Plat nomor belum terdaftar di sistem bengkel." };
    }
    const activeBooking = db.service_requests.find(
      (r) => r.plate_num === plate && ["menunggu_konfirmasi", "antre", "dikerjakan"].includes(r.status)
    );
    if (activeBooking) {
      return {
        ok: false,
        status: 409,
        error: `Plat ${plate} masih memiliki pengajuan servis aktif (${statusLabel(activeBooking.status)}).`,
      };
    }
    return { ok: true, data: { plate_num: vehicle.plate_num, vehicle_type: vehicle.vehicle_type, range: vehicle.range } };
  }

  // 2. Public: Create Service Request
  if (path === "/public/service-requests" && method === "POST") {
    const plate = normalizePlate(body.plate_num);
    const vehicle = db.vehicles.find((v) => v.plate_num === plate);
    if (!vehicle) {
      return { ok: false, status: 404, error: "Plat nomor belum terdaftar di sistem bengkel." };
    }
    const activeBooking = db.service_requests.find(
      (r) => r.plate_num === plate && ["menunggu_konfirmasi", "antre", "dikerjakan"].includes(r.status)
    );
    if (activeBooking) {
      return { ok: false, status: 409, error: "Masih ada pengajuan servis aktif untuk plat nomor ini." };
    }

    const newReq = {
      id: (db.service_requests.at(-1)?.id || 0) + 1,
      vehicle_id: vehicle.id,
      plate_num: plate,
      vehicle_type: vehicle.vehicle_type,
      service_type: body.service_type,
      whatsapp_number: normalizeWaNumber(body.whatsapp_number),
      scheduled_date: body.scheduled_date,
      scheduled_time: body.scheduled_time,
      current_km: Number(body.current_km),
      complaint: body.complaint,
      status: "menunggu_konfirmasi",
    };
    db.service_requests.unshift(newReq);
    saveDemoDB(db);
    return { ok: true, data: newReq };
  }

  // 3. Public: Track Service Status
  if (path.startsWith("/public/service-requests/track")) {
    const q = new URLSearchParams(path.split("?")[1] || "");
    const plate = normalizePlate(q.get("plate"));
    const req = db.service_requests.find((r) => r.plate_num === plate);
    if (!req) {
      return { ok: false, status: 404, error: `Belum ada pengajuan servis untuk plat ${plate}.` };
    }
    return { ok: true, data: req };
  }

  // 4. Auth: Login
  if (path === "/auth/login" && method === "POST") {
    const user = db.users.find((u) => u.email.toLowerCase() === String(body.email || "").toLowerCase());
    if (!user) {
      return { ok: false, status: 401, error: "Email tidak ditemukan. Gunakan admin@bengkel.id atau user@bengkel.id pada mode preview." };
    }
    return { ok: true, data: { token: `demo-token-${user.role}`, user } };
  }

  // 5. Auth: Register (Wajib Plat Nomor Terdaftar)
  if (path === "/auth/register" && method === "POST") {
    const plate = normalizePlate(body.plate_num);
    const vehicle = db.vehicles.find((v) => v.plate_num === plate);
    if (!vehicle) {
      return { ok: false, status: 404, error: "Plat nomor belum terdaftar. Hubungi Admin via WhatsApp terlebih dahulu." };
    }
    if (db.users.some((u) => u.email.toLowerCase() === String(body.email || "").toLowerCase())) {
      return { ok: false, status: 400, error: "Email sudah digunakan." };
    }
    const newUser = {
      id: (db.users.at(-1)?.id || 0) + 1,
      name: body.name,
      email: body.email,
      role: "user",
    };
    db.users.push(newUser);
    vehicle.user_id = newUser.id;
    saveDemoDB(db);
    return { ok: true, data: newUser };
  }

  // 6. Admin: Service Requests
  if (path.startsWith("/admin/service-requests") && method === "GET") {
    return { ok: true, data: db.service_requests };
  }

  if (path.match(/^\/admin\/service-requests\/\d+\/status$/) && method === "PATCH") {
    const id = Number(path.split("/")[3]);
    const item = db.service_requests.find((r) => r.id === id);
    if (!item) return { ok: false, status: 404, error: "Pengajuan tidak ditemukan." };
    item.status = body.status;
    saveDemoDB(db);
    return { ok: true, data: item };
  }

  // 7. Admin: Register Vehicle (dari WA) & List Vehicles + History
  if (path === "/admin/vehicles" && method === "GET") {
    const enriched = db.vehicles.map((v) => {
      const owner = db.users.find((u) => u.id === v.user_id);
      return {
        ...v,
        owner_name: owner?.name || "",
        owner_email: owner?.email || "",
      };
    });
    return { ok: true, data: enriched };
  }

  if (path.match(/^\/admin\/vehicles\/\d+\/service-requests$/) && method === "GET") {
    const vid = Number(path.split("/")[3]);
    return { ok: true, data: db.service_requests.filter((r) => r.vehicle_id === vid) };
  }

  if (path === "/admin/vehicles" && method === "POST") {
    const plate = normalizePlate(body.plate_num);
    if (db.vehicles.some((v) => v.plate_num === plate)) {
      return { ok: false, status: 400, error: "Plat nomor sudah terdaftar." };
    }
    const newV = {
      id: (db.vehicles.at(-1)?.id || 0) + 1,
      user_id: session?.user?.id || 0,
      plate_num: plate,
      vehicle_type: body.vehicle_type,
      range: Number(body.range || 0),
    };
    db.vehicles.push(newV);
    saveDemoDB(db);
    return { ok: true, data: newV };
  }

  // 8. Vehicles & DataServices & Users
  if (path === "/vehicles" && method === "GET") {
    const list =
      session?.user?.role === "admin"
        ? db.vehicles
        : db.vehicles.filter((v) => v.user_id === session?.user?.id);
    return { ok: true, data: list };
  }

  if (path.match(/^\/vehicles\/\d+\/service-requests$/) && method === "GET") {
    const vid = Number(path.split("/")[2]);
    return { ok: true, data: db.service_requests.filter((r) => r.vehicle_id === vid) };
  }

  if (path.match(/^\/vehicles\/\d+\/dataservices$/) && method === "GET") {
    const vid = Number(path.split("/")[2]);
    return { ok: true, data: db.data_services.filter((d) => d.vehicle_id === vid) };
  }

  if (path.match(/^\/vehicles\/\d+\/dataservices$/) && method === "POST") {
    const vid = Number(path.split("/")[2]);
    const v = db.vehicles.find((x) => x.id === vid);
    const entry = {
      id: (db.data_services.at(-1)?.id || 0) + 1,
      vehicle_id: vid,
      plate_num: v?.plate_num || "-",
      part_name: body.part_name,
      amount: Number(body.amount),
      created_at: new Date().toISOString().slice(0, 10),
    };
    db.data_services.unshift(entry);
    saveDemoDB(db);
    return { ok: true, data: entry };
  }

  if (path === "/users" && method === "GET") {
    return { ok: true, data: db.users };
  }

  return { ok: false, status: 500, error: "Endpoint preview tidak dikenali." };
}
