// Logika Login & Register (dengan Gatekeeping Plat Nomor)
document.addEventListener("DOMContentLoaded", () => {
  const authToggleBtns = document.querySelectorAll(".pill-btn[data-auth]");
  const loginForm = document.getElementById("loginForm");
  const registerForm = document.getElementById("registerForm");
  const authAlert = document.getElementById("authAlert");

  function showAuthAlert(type, message, showWa = false, plate = "") {
    authAlert.className = `alert alert-${type}`;
    authAlert.innerHTML = `<p>${message}</p>`;
    if (showWa) {
      authAlert.innerHTML += `
        <div class="wa-box">
          <a class="btn btn-success btn-sm" href="${getWaContactUrl(plate)}" target="_blank" rel="noopener">
            Hubungi Admin via WhatsApp
          </a>
        </div>`;
    }
    authAlert.classList.remove("hidden");
  }

  authToggleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      authAlert.classList.add("hidden");
      const mode = btn.dataset.auth;
      authToggleBtns.forEach((b) => b.classList.toggle("active", b.dataset.auth === mode));
      loginForm.classList.toggle("hidden", mode !== "login");
      registerForm.classList.toggle("hidden", mode !== "register");
    });
  });

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authAlert.classList.add("hidden");

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    const res = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      showAuthAlert("error", res.error);
      return;
    }

    setSession(res.data);
    window.location.href = "app.html";
  });

  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authAlert.classList.add("hidden");

    const name = document.getElementById("regName").value.trim();
    const email = document.getElementById("regEmail").value.trim();
    const plate = normalizePlate(document.getElementById("regPlate").value);
    const password = document.getElementById("regPassword").value;
    document.getElementById("regPlate").value = plate;

    const res = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, plate_num: plate, password }),
    });

    if (!res.ok) {
      showAuthAlert("error", res.error, res.status === 404, plate);
      return;
    }

    registerForm.reset();
    showAuthAlert("success", "Registrasi berhasil! Silakan login menggunakan email dan password Anda.");
  });
});
