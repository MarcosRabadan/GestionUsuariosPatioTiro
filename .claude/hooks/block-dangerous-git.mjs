// Hook PreToolUse de Claude Code: bloquea comandos git destructivos antes de ejecutarlos.
// Versión en Node del script de la skill git-guardrails-claude-code (no necesita jq).
// Deja pasar el push normal y `--force-with-lease`, que usan /to-pr y /ship-issues.
// Para permitir algo, quítalo de la lista; para desactivarlo, borra el hook de .claude/settings.json.

const DANGEROUS = [
  /git\s+push\b.*\s--force(?!-with-lease)/,
  /git\s+push\b.*\s-f\b/,
  /git\s+push\b.*\s(origin\s+)?(HEAD:)?main\b/,
  /reset\s+--hard/,
  /git\s+clean\s+-[a-z]*f/,
  /git\s+branch\s+-D/,
  /git\s+checkout\s+\.(\s|$)/,
  /git\s+restore\s+\.(\s|$)/,
];

let raw = "";
process.stdin.on("data", (chunk) => (raw += chunk));
process.stdin.on("end", () => {
  let command = "";
  try {
    command = JSON.parse(raw)?.tool_input?.command ?? "";
  } catch {
    process.exit(0);
  }
  const hit = DANGEROUS.find((pattern) => pattern.test(command));
  if (hit) {
    process.stderr.write(
      `BLOCKED: '${command}' coincide con el patrón peligroso ${hit}. ` +
        "La persona usuaria ha bloqueado este comando; pídele que lo ejecute ella.\n",
    );
    process.exit(2);
  }
  process.exit(0);
});
