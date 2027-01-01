/** What Glopper can do on this computer, whatever the project. */
import {
  addLibrary,
  installed,
  installListed,
  leaveExtension,
  libraries,
  library,
  removeLibrary,
  uninstallExtension,
  updateExtension,
  updates,
  addExtension,
} from './extensions.ts';
import { notifications } from './notifications.ts';
import { emoji, faces, forget, init, open, people, projects, settings, watch, you } from './projects.ts';

export const ofComputer = {
  projects,
  open,
  forget,
  init,
  people,
  faces,
  you,
  settings,
  emoji,
  installed,
  updates,
  libraries,
  library,
  addLibrary,
  removeLibrary,
  installListed,
  updateExtension,
  addExtension,
  leaveExtension,
  uninstallExtension,
  notifications,
  watch,
};
