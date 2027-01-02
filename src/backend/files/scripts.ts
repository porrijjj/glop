/**
 * Which files do whatever somebody wrote into them. Starting one is never just opening it, so that always asks. Nobody can know
 * all of them, and many programs also run what is in their own files. So this only leaves out what is known to do nothing else.
 */
import { basename, extname } from 'node:path';

const SCRIPTS = new Set(
  (
    'ahk appref-ms bash bat cjs cmd com cpl cs csx exe fsx hta jar jnlp js jse lnk lua mjs msc msi mts pif pl ps1 psm1 py pyw rb ' +
    'reg scr sh ts url vbe vbs wsf wsh'
  ).split(' '),
);
/** These run whatever file they get, also with a number after the name, such as `python3.13`. */
const RUNS =
  /^(?:autohotkey.*|bash|bun|cmd|conhost|cscript|deno|dotnet|explorer|java|javaw|love|lua|luajit|msbuild|mshta|msiexec|node|perl|php|powershell|powershell_ise|pwsh|py|python|pythonw|pyw|regsvr32|ruby|rubyw|rundll32|sh|wscript|wsl|wt)[\d.]*$/u;

/** Whether opening `file` with this program can run what is written in it. */
export const isScript = (program: string, file: string): boolean =>
  SCRIPTS.has(extname(file).slice(1).toLowerCase()) ||
  RUNS.test(
    basename(program)
      .toLowerCase()
      .replace(/\.exe$/u, ''),
  );
