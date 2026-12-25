// Keystone Audit Guard — dispatcher. Pure computation plus storage for the
// last-audit summary. analyze_ca_script is static text analysis only.
import { fail } from './util.js';
import { auditClaim } from './claim.js';
import { auditOutliers } from './outliers.js';
import { dedupeRecords } from './dedupe.js';
import { auditRegexSafety, analyzeCaScript } from './scriptguard.js';

async function execute(tool, args) {
  try {
    switch (tool) {
      case 'audit_claim': return await auditClaim(args);
      case 'audit_outliers': return await auditOutliers(args);
      case 'dedupe_records': return await dedupeRecords(args);
      case 'audit_regex_safety': return await auditRegexSafety(args);
      case 'analyze_ca_script': return await analyzeCaScript(args);
      default: return fail('Unknown tool: ' + tool + '. Valid tools: audit_claim, audit_outliers, dedupe_records, audit_regex_safety, analyze_ca_script.');
    }
  } catch (e) {
    return fail(String(e && e.message ? e.message : e));
  }
}

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (!message || message.type !== 'mcp_tool_call') return;
  execute(message.tool, message.args || {}).then(sendResponse, function (e) {
    sendResponse(fail(String(e && e.message ? e.message : e)));
  });
  return true;
});
