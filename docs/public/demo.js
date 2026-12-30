const control = document.querySelector("#control");
const probes = control.dataset.probes.split(",").map(Number);
const pillars = [...document.querySelectorAll("[data-attempt]")];
const explanation = document.querySelector("#explanation");
function showShrink() {
  const budget = control.valueAsNumber;
  const kept = pillars.filter((p) => Number(p.dataset.attempt) <= budget);
  const last = kept.at(-1);
  for (const block of pillars) {
    block.classList.toggle("ghost", !kept.includes(block));
    block.classList.toggle("latest", block === last);
  }
  const amount = `${budget} ${budget === 1 ? "attempt" : "attempts"}`;
  control.setAttribute("aria-valuetext", amount);
  document.querySelector("#amount").value = amount;
  explanation.querySelector("strong").textContent = last.dataset.value;
  const n = probes[budget];
  explanation.querySelector("span").textContent =
    n < 256 ? ` passes at ${n}. Failure at ` : " fails at ";
}
control.addEventListener("input", showShrink);
showShrink();
