/** Tells glop that the app is closed. It would go on for a while, and nobody could move or delete the folder of the app. */
import { app } from 'electron';
import { servingOn } from '#backend/calls/at-home.ts';
import { tell } from '#ways/tell.ts';

/** For how long it waits until glop has heard it. */
const PATIENCE = 1000;

const quit = () => {
  app.quit();
};

export function leaveAtEnd(home: string): void {
  app.once('will-quit', (event) => {
    event.preventDefault();
    setTimeout(quit, PATIENCE);
    void tell(servingOn(home), 'leave').finally(quit);
  });
}
