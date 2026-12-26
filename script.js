// Replace this with Jadara's WhatsApp number in international format, digits only.
// Example for Saudi Arabia: 9665XXXXXXXX (do not include +, spaces or dashes).
const WHATSAPP_NUMBER = "9665XXXXXXXX";

document.getElementById("year").textContent = new Date().getFullYear();

const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");
menuButton.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(open));
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  menuButton.setAttribute("aria-expanded", "false");
}));

document.getElementById("inquiry-form").addEventListener("submit", event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const message = [
    "Jadara Golden Travel & Tourism — Website Enquiry",
    `Name: ${form.get("name")}`,
    `Phone / WhatsApp: ${form.get("phone")}`,
    `Email: ${form.get("email") || "Not provided"}`,
    `Service: ${form.get("service")}`,
    `Trip details: ${form.get("message") || "Not provided"}`
  ].join("\n");

  if (WHATSAPP_NUMBER === "9665XXXXXXXX") {
    document.getElementById("form-status").textContent =
      "Website setup note: add your real WhatsApp number in script.js before publishing the enquiry form.";
    return;
  }
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
});
