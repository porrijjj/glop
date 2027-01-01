export default {
  test: {
    exclude: ['node_modules/**', 'src/app/**'], // the last one needs the packed app
    // Loading the same modules again for each file takes longer than most tests. So files share a worker, and a test puts back
    // whatever it changed outside itself, also when it fails: globals, fake timers, module state and files. What the page has
    // saved goes by itself.
    isolate: false,
    // Node 24 loads TypeScript with WebAssembly in each thread, and can crash when it cleans up after several of them. What
    // people get has no TypeScript. It can go with Node 26: https://github.com/nodejs/node/issues/66366
    execArgv: ['--no-wasm-code-gc'],
    // With more it is hardly faster, and takes more memory from everybody else
    maxWorkers: 6,
    // While the computer or its drive is busy, a test and cleaning up after it can take many times as long
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // It goes on as soon as what it waits for is there. Without this it gives up after a second, and with as long as a test
    // has, nobody would hear what came instead
    expect: { poll: { timeout: 15_000 } },
    globalSetup: ['src/backend/files/made-up.ts'], // or a test could write into a real project
    setupFiles: ['src/backend/files/no-disk-waits.ts', 'src/page/testing/new-window.ts'],
  },
};
