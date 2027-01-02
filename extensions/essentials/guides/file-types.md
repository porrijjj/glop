# Showing files

This guide covers adding custom file types and previews to an extension, or reusing another file type's viewer. Read `glopper guide essentials/extending` first.

An extension can show file types that Glopper does not know yet. This example shows a `.flag.json` file, such as `{ "stripes": ["navy", "white"] }`, as a flag. Add this to `extension.json`:

```json
"file_types": [{
  "id": "flag", "name": "Flag", "icon": "flag", "endings": { ".flag.json": {} }, "cover": true,
  "backend": "flag.mjs", "page": "page/flag.js", "style": "page/flag.css"
}]
```

`backend` reads a file and says what the page needs to know. Save it as `flags/flag.mjs`:

```js
export default {
  measure(file) {
    const { stripes } = JSON.parse(file.read(0, file.size).toString());
    return { width: 960, height: 640, more: { stripes } };
  },
};
```

`page` draws it with React. Save it as `flags/page/flag.js`:

```js
import { createElement as draw } from 'react';

const Flag = ({ file }) => {
  const stripes = file.more?.stripes ?? []; // nothing is there until Glopper has read the file
  const high = 640 / stripes.length;
  const all = stripes.map((color, n) => draw('rect', { y: n * high, width: 960, height: high, fill: color }));
  return draw('svg', { className: 'flag', viewBox: '0 0 960 640', role: 'img', 'aria-label': file.name }, ...all);
};

export default {
  Small: Flag, // on a card
  Inline: Flag, // in a text
  // Open in the viewer, alone or beside another one
  useFull: ({ files, frame }) => ({
    view: frame(files.map((file) => ({ state: 'there', shows: draw(Flag, { file }) }))),
  }),
};
```

`style` sets how it looks and applies only to what this extension draws. Save it as `flags/page/flag.css`:

```css
.flag {
  display: block;
  width: 100%;
  height: 100%;
  max-height: var(--tallest); /* where it is open on a page */
}
```

- **Extension code runs with full access on this computer.** Only install extensions from sources you trust.
- **A `backend` that never finishes holds up Glopper** for every project, so read only as much of a file as you need.
- The longest file ending wins, so `.flag.json` matches before `.json`. An extension cannot be installed if another one already uses the same file ending.
- A file type works only in projects that use your extension. In other projects, Glopper shows those files as if your extension were not installed.
- Outside your extension, the file type is called `flags/flag`, so another extension can have a `flag` too.
- `measure` can return `width` and `height` together, `seconds`, `names` for the files it needs, relative to its folder (attaching it attaches them too), and `more` for any extra data your page reads. Return nothing if a file is still being written.
- If another file type's viewer can already open your files (such as `.vrm` files, which are glTF inside), replace `page` and `style` with `"viewer": "model"`. It also measures them unless you add a `backend`. `viewer` can name one of Glopper's file types, your own (such as `flags/flag`), or one from [an extension yours needs](building-on.md). Set `needs` to at least `0.3.0` so older Glopper versions tell people to update instead of refusing the field.
- Put `page` and `style` in the same subfolder of their own, since the browser can read everything inside it. A style cannot reference a separate image file, such as `url(dot.png)`, so embed images as `data:` addresses instead. Your page code can import `react` and `glopper/page` for Glopper widgets such as `Icon`, `Loading`, and `TimeBar`.
- An open dashboard updates on its own when you save any of those three files, without losing your place. If you edit another file they import, raise `version`.
- If something goes wrong, only files of that file type lose their preview. The top of the dashboard explains why, and `glopper extensions` does too (except for errors that happen while drawing in the browser). Errors from `measure` on a single file go to `.glopper/serve.log` in your home folder.
