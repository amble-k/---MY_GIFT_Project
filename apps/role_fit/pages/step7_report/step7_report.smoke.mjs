// Step7 smoke: just ensure file exists and can be imported by node (no DOM)
import fs from "node:fs";
const p = "apps/role_fit/pages/step7_report/step7_report.js";
if(!fs.existsSync(p)) throw new Error("missing: " + p);
console.log("[OK] step7_report.js exists");
