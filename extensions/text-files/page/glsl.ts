/**
 * The shading language of OpenGL. Nobody may pass on the grammar that others use for it, so it is C here, with the words that
 * only this one has. The build also puts it where C++ names that grammar.
 */
import c from '@shikijs/langs/c';
import type { LanguageRegistration } from '@shikijs/primitive';

const KEYWORDS =
  'attribute|buffer|centroid|coherent|discard|flat|highp|in|inout|invariant|layout|lowp|mediump|noperspective|out|patch|precise|precision|readonly|sample|shared|smooth|subroutine|uniform|varying|writeonly';
const TYPES = String.raw`[biud]?vec[234]|d?mat[234](?:x[234])?|[iu]?(?:sampler|image)(?:[123]D|Cube|Buffer)\w*|atomic_uint`;

const glsl: LanguageRegistration = {
  name: 'glsl',
  scopeName: 'source.glsl',
  patterns: [{ include: 'source.c' }],
  repository: {},
  // Also in what C has rules of its own for, such as the body of a function
  injections: {
    'L:source.glsl - comment - string': {
      patterns: [
        { name: 'keyword.other.glsl', match: String.raw`\b(?:${KEYWORDS})\b` },
        { name: 'support.type.glsl', match: String.raw`\b(?:${TYPES})\b` },
        { name: 'constant.language.glsl', match: String.raw`\bgl_\w+\b` },
      ],
    },
  },
};

export default [...c, glsl];
