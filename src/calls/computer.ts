/** What Glopper can do on this computer, whatever the project. */
import {
  installed,
  installListed,
  leaveExtension,
  libraries,
  uninstallExtension,
  updateExtension,
  updates,
  addExtension,
} from './extensions.ts';
import { faces, init, open, people, projects, settings, watch, you } from './projects.ts';

export const ofComputer = {
  projects,
  open,
  init,
  people,
  faces,
  you,
  settings,
  installed,
  updates,
  libraries,
  installListed,
  updateExtension,
  addExtension,
  leaveExtension,
  uninstallExtension,
  watch,
};
