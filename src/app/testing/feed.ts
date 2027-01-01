/** Releases on GitHub as the updater of the app sees them, and an installer that only says that it ran. For the test of the app. */
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import { join } from 'node:path';
import { spawn } from '#ways/for-app.ts';

const { env } = process;

/** So that it looks for updates like an installed one. */
export const FROM = 'provider: github\nowner: porrijjj\nrepo: glopper\nupdaterCacheDirName: updates\n';

/**
 * Writes what it was started with into a file in the home folder, and then waits for the app as the real one does. It has no
 * window. With a file named `full` there, it ends as if the disk was that. With one named `busy`, it waits for commands until
 * somebody gives up.
 */
const INSTALLER = `using System;
using System.IO;
class Installer {
  static int Main(string[] words) {
    string home = Environment.GetEnvironmentVariable("HOME") + "/";
    if (File.Exists(home + "full")) return 3;
    File.WriteAllText(home + "installed.txt", string.Join(" ", words));
    string folder = AppDomain.CurrentDomain.BaseDirectory;
    if (File.Exists(home + "busy")) {
      Directory.CreateDirectory(folder + "waits");
      while (!Directory.Exists(folder + "stays")) System.Threading.Thread.Sleep(50);
      return 1;
    }
    string ready = folder + "ready";
    Directory.CreateDirectory(ready);
    while (Directory.Exists(ready)) System.Threading.Thread.Sleep(50);
    return 0;
  }
}`;

/** Runs in the page. It gives the update there is. */
export const LAST = `new Promise((done) => glopper.onUpdate((one) => one && done(one)))`;

/** Updates as if the disk was full, and gives what the app then says. `page` runs code in the page after a click. */
export async function tryFull(home: string, page: (code: string) => Promise<unknown>): Promise<unknown> {
  const full = join(home, 'full');
  writeFileSync(full, '');
  await page('glopper.restartToUpdate()');
  rmSync(full);
  return page(LAST);
}

/** With the compiler that every Windows has. */
async function installerIn(folder: string): Promise<Buffer> {
  const compiler = join(env['SystemRoot'] ?? '', 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
  const [source, program] = [join(folder, 'installer.cs'), join(folder, 'installer.exe')];
  writeFileSync(source, INSTALLER);
  await once(spawn(compiler, ['-nologo', '-target:winexe', `-out:${program}`, source], { stdio: 'ignore' }), 'exit');
  return readFileSync(program);
}

/** The files of one release, which are the same for a beta. */
const filesOf = (version: string, installer: Buffer) => {
  const sha512 = createHash('sha512').update(installer).digest('base64');
  return {
    'latest.yml': `version: ${version}\nfiles:\n  - url: install-glopper.exe\n    sha512: ${sha512}\n    size: ${installer.length}\npath: install-glopper.exe\nsha512: ${sha512}\nreleaseDate: '2026-01-01T00:00:00.000Z'\n`,
    'install-glopper.exe': installer,
  };
};

/** Runs in the app, which then reaches no website. */
export const OFFLINE = `electron.app.whenReady().then(() => {
  electron.session.fromPartition('electron-updater', { cache: false }).webRequest.onBeforeRequest((_, answer) => {
    answer({ cancel: true });
  });
})`;

/**
 * `versions` begin with the newest. GitHub calls the newest one that is no beta the latest. `asked` is every question, with
 * what came along. `instead` is what the app has to run. The installer is made in a folder, unless this gives one.
 */
export async function feed(from: string | Buffer, ...versions: readonly string[]) {
  const installer = typeof from === 'string' ? await installerIn(from) : from;
  const releases = '/porrijjj/glopper/releases';
  const answers: Readonly<Record<string, string | Buffer>> = {
    [`${releases}.atom`]: `<?xml version="1.0"?><feed>${versions.map((one) => `<entry><title>${one}</title><link href="https://github.com${releases}/tag/v${one}"/><content>Hi</content></entry>`).join('')}</feed>`,
    [`${releases}/latest`]: JSON.stringify({ tag_name: `v${versions.find((one) => !one.includes('-'))}` }),
    ...Object.fromEntries(
      versions.flatMap((one) =>
        Object.entries(filesOf(one, installer)).map(([name, file]) => [`${releases}/download/v${one}/${name}`, file]),
      ),
    ),
  };
  const asked: { readonly path: string; readonly headers: IncomingMessage['headers'] }[] = [];
  const server = createServer(({ url = '', headers }, response) => {
    const [path = ''] = url.split('?');
    asked.push({ path, headers });
    const answer = answers[path];
    response.writeHead(answer === undefined ? 404 : 200).end(answer);
  });
  await once(server.listen(0, '127.0.0.1'), 'listening');
  const at = server.address();
  const port = typeof at === 'object' ? at?.port : undefined;
  /** Runs in the app, where it takes the place of GitHub. */
  const instead = `electron.app.whenReady().then(() => {
    electron.session.fromPartition('electron-updater', { cache: false }).webRequest.onBeforeRequest(({ url }, answer) => {
    const { hostname, pathname } = new URL(url);
    answer(hostname === '127.0.0.1' ? {} : { redirectURL: 'http://127.0.0.1:${port}' + pathname });
    });
  })`;
  return { asked, instead, end: () => server.close() };
}
