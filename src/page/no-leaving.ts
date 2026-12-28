function refuse(event: DragEvent): void {
  if (event.defaultPrevented || event.dataTransfer?.types.includes('Files') !== true) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'none';
}

/** A file that is dropped beside what takes it would open in the place of the page. */
export function stayWithDrops(): void {
  addEventListener('dragover', refuse);
  addEventListener('drop', refuse);
}
