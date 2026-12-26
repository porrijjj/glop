/**
 * Nothing that a test saves has to outlast a power failure, and only one could show whether it does. So no test waits until the
 * disk has everything, which takes seconds while other programs use it.
 */
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

fs.fsyncSync = () => {};
Object.assign(fs, {
  fsync: (_: number, done: (error: null) => void) => {
    setImmediate(done, null);
  },
});
syncBuiltinESMExports();
