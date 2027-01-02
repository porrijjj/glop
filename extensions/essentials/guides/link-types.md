# Recognizing links

This guide covers adding link types to an extension. Read `glopper guide essentials/extending` first.

A review of a web link covers its address, yet one address can change what it points to later and two addresses can lead to the same content. An extension that recognizes a website can turn an attached link into a lasting address that always leads to the same content, and Glopper saves that address instead. Add this to `extension.json`:

```json
"link_types": [{
  "id": "video", "name": "Video", "icon": "play",
  "addresses": ["https://video.example/", "https://short.example/"], "backend": "video.mjs"
}]
```

Save this as `flags/video.mjs`:

```js
export default {
  lasting({ address }) {
    const id = new URL(address).searchParams.get('v');
    return id ? `https://video.example/watch?v=${id}` : undefined; // it can't tell
  },
};
```

- `addresses` lists the URL prefixes to match, written as a browser shows them, including the trailing slash after the host. The longest matching prefix wins.
- `lasting` returns the address to save, or `undefined` when it cannot tell. When it returns nothing, Glopper saves the link as given, and it can still be set to Done where a stage allows links.
- `lasting` only receives the address and must return right away, so it cannot wait for an answer from the website.
- Links attached earlier stay as they are.
- A link type works only in projects that use your extension. Set `needs` to at least `0.4.0` so older Glopper versions tell people to update instead of refusing the field.
- **Extension code runs with full access on this computer.** Only install extensions from sources you trust.
