/** Watches an app of a test from before its first line to its end. What it would show on the screen fails the test instead. */
import { once } from 'node:events';
import { createServer } from 'node:net';
import { createInterface } from 'node:readline';
import { z } from 'zod';

/**
 * What replaces everything that would show or open something. The app ends with the connection to its test, so also when
 * nobody is left to end it.
 */
const aside = (port: number) => `{
  const load = process.getBuiltinModule('module').createRequire(process.execPath);
  const electron = globalThis.electron = load('electron');
  const test = load('node:net').connect(${port}, '127.0.0.1');
  test.on('error', () => {}).on('close', () => process.exit(1));
  const box = (...all) => {
    const says = all.flatMap((one) => (typeof one === 'string' ? one : [one?.message, one?.detail]));
    test.write(JSON.stringify(says.filter((one) => typeof one === 'string').join(' ')) );
    return 0;
  };
  Object.assign(globalThis, { opened: [], shown: [] });
  electron.shell.showItemInFolder = (path) => { shown.push(path); };
  electron.shell.openExternal = async (address) => { opened.push(address); };
  Object.assign(electron.dialog, {
    showOpenDialog: async () => ({ filePaths: [globalThis.chosen] }),
    showMessageBox: async (...all) => ({ response: box(...all) }),
    showMessageBoxSync: box,
    showErrorBox: box,
  });
  globalThis.inPage = (code) => electron.BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(code, true);
  // As if somebody was in the window, which never shows
  globalThis.focused = async () => {
    const { debugger: page } = electron.BrowserWindow.getAllWindows()[0].webContents;
    page.attach();
    await page.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
  };
}`;

/** Fails with the words of a box, or once the app is gone. */
interface Failing {
  readonly port: number;
  readonly failed: Promise<never>;
}

async function hearBoxes(): Promise<Failing> {
  const { promise: failed, reject } = Promise.withResolvers<never>();
  failed.catch(() => {}); // whoever asks the app next hears it
  const server = createServer((app) => {
    server.close(); // there is only this one
    app.on('error', () => {}); // it was ended
    app.setEncoding('utf8').on('data', (says) => reject(new Error(`The app would have shown a box: ${String(says)}`)));
    app.on('close', () => reject(new Error('The app has ended')));
  });
  await once(server.listen(0, '127.0.0.1'), 'listening');
  const at = server.address();
  if (typeof at !== 'object' || at === null) throw new Error('Nothing listens to the app');
  return { port: at.port, failed };
}

const heard = z.object({ id: z.number().optional(), method: z.string().optional(), result: z.unknown().optional() });
const answered = z.object({
  result: z.object({ value: z.unknown().optional() }),
  exceptionDetails: z.unknown().optional(),
});

/** Asks the app what it is asked while somebody looks for mistakes in it. It says itself where that is. */
async function inspect(said: NodeJS.ReadableStream) {
  const { promise, resolve } = Promise.withResolvers<string>();
  createInterface(said).on('line', (line) => {
    const [address] = /ws:\S+/u.exec(line) ?? [];
    if (address !== undefined) resolve(address);
  });
  const socket = new WebSocket(await promise);
  await once(socket, 'open');
  const waiting = new Map<number | string, (result: unknown) => void>();
  socket.addEventListener('message', ({ data }) => {
    const { id, method = '', result } = heard.parse(JSON.parse(String(data)));
    waiting.get(id ?? method)?.(result);
    waiting.delete(id ?? method);
  });
  const next = (what: number | string) => {
    const { promise: answer, resolve: hear } = Promise.withResolvers<unknown>();
    waiting.set(what, hear);
    return answer;
  };
  let last = 0;
  const ask = (method: string, params = {}) => {
    last += 1;
    const answer = next(last);
    socket.send(JSON.stringify({ id: last, method, params }));
    return answer;
  };
  return { ask, next, leave: () => socket.close() };
}

/** Lets it run once nothing of it can reach the screen. */
export async function watch(said: NodeJS.ReadableStream) {
  const { ask, next, leave } = await inspect(said);
  const { port, failed } = await hearBoxes();
  const run = async (expression: string, awaitPromise = true): Promise<unknown> => {
    const params = { expression, awaitPromise, returnByValue: true };
    const { result, exceptionDetails } = answered.parse(await Promise.race([failed, ask('Runtime.evaluate', params)]));
    if (exceptionDetails !== undefined) throw new Error(JSON.stringify(exceptionDetails));
    return result.value;
  };
  const paused = next('Debugger.paused');
  await ask('Debugger.enable');
  await ask('Runtime.runIfWaitingForDebugger');
  await paused;
  await run(aside(port), false); // while it stands still, no promise settles
  await ask('Debugger.disable'); // which also lets it go on
  return { run: (expression: string) => run(expression), leave };
}
