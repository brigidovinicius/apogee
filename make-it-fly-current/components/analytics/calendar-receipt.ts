// A receipt exists only for a trusted, consented form submission on the current screen.
// No account, opportunity ID, form values or labels cross this boundary.
type Answer = "ok" | "error" | "redirect";
type Receipt = (answer:Answer) => void;
const receipts = new WeakMap<HTMLFormElement, Receipt>();

export function armCalendarReceipt(form:HTMLFormElement, record:Receipt) {
  let used=false;
  receipts.set(form,answer=>{
    if(used)return;
    used=true;
    try { record(answer); } catch { /* Never interfere with a calendar update. */ }
  });
}

export function takeCalendarReceipt(form:HTMLFormElement|null) {
  if (!form) return;
  const record=receipts.get(form);
  receipts.delete(form);
  return record;
}
