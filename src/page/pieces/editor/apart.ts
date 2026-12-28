/**
 * Where pasted HTML is changed. In the page itself a picture, a video or a sound in it would load, and tell a website that
 * somebody pasted it. Nothing loads or runs in here, so whatever is put around something pasted has to be made here too.
 */
const apart = document.implementation.createHTMLDocument('');

export const make = <Name extends keyof HTMLElementTagNameMap>(name: Name): HTMLElementTagNameMap[Name] =>
  apart.createElement(name);

export function parsed(html: string): HTMLElement {
  const body = make('body');
  body.append(...new DOMParser().parseFromString(html, 'text/html').body.childNodes);
  return body;
}
