/** The languages that code is colored in. The list in `extension.json` says what each is called. */
import type { LanguageRegistration } from '@shikijs/primitive';

type Grammars = Promise<{ readonly default: readonly LanguageRegistration[] }>;

interface Language {
  /** What it is called in its grammar. */
  readonly id: string;
  /** Brings its grammar, which nobody needs before there is a file in it. */
  readonly bring: () => Grammars;
  readonly endings: readonly string[];
}

const of = (id: string, endings: string, bring: Language['bring']): Language => ({
  id,
  bring,
  endings: endings.split(' '),
});

/** Add a language only if its grammar may be used by anybody for anything. The `NOTICE` of `tm-grammars` says that of each. */
export const LANGUAGES: readonly Language[] = [
  of('python', '.py .pyi', () => import('@shikijs/langs/python')),
  of('typescript', '.ts .mts .cts', () => import('@shikijs/langs/typescript')),
  of('tsx', '.tsx', () => import('@shikijs/langs/tsx')),
  of('javascript', '.js .mjs .cjs .jsx', () => import('@shikijs/langs/javascript')),
  of('html', '.html .htm', () => import('@shikijs/langs/html')),
  of('css', '.css', () => import('@shikijs/langs/css')),
  of('scss', '.scss', () => import('@shikijs/langs/scss')),
  of('less', '.less', () => import('@shikijs/langs/less')),
  of('csharp', '.cs', () => import('@shikijs/langs/csharp')),
  of('cpp', '.cpp .cc .cxx .hpp .hh .inl .h', () => import('@shikijs/langs/cpp')),
  of('c', '.c', () => import('@shikijs/langs/c')),
  of('gdscript', '.gd', () => import('@shikijs/langs/gdscript')),
  of('gdshader', '.gdshader .gdshaderinc', () => import('@shikijs/langs/gdshader')),
  of('gdresource', '.tscn .tres .godot', () => import('@shikijs/langs/gdresource')),
  of('hlsl', '.hlsl .hlsli .fx .usf .ush .cginc .compute', () => import('@shikijs/langs/hlsl')),
  of('shaderlab', '.shader', () => import('@shikijs/langs/shaderlab')),
  of('glsl', '.glsl .vert .frag .geom .comp .tesc .tese', () => import('./glsl.ts')),
  of('wgsl', '.wgsl', () => import('@shikijs/langs/wgsl')),
  of('lua', '.lua', () => import('@shikijs/langs/lua')),
  of('rust', '.rs', () => import('@shikijs/langs/rust')),
  of('go', '.go', () => import('@shikijs/langs/go')),
  of('java', '.java', () => import('@shikijs/langs/java')),
  of('kotlin', '.kt .kts', () => import('@shikijs/langs/kotlin')),
  of('swift', '.swift', () => import('@shikijs/langs/swift')),
  of('dart', '.dart', () => import('@shikijs/langs/dart')),
  of('zig', '.zig', () => import('@shikijs/langs/zig')),
  of('haxe', '.hx', () => import('@shikijs/langs/haxe')),
  of('groovy', '.groovy .gradle', () => import('@shikijs/langs/groovy')),
  of('ruby', '.rb', () => import('@shikijs/langs/ruby')),
  of('php', '.php', () => import('@shikijs/langs/php')),
  of('shellscript', '.sh .bash .zsh', () => import('@shikijs/langs/shellscript')),
  of('powershell', '.ps1 .psm1 .psd1', () => import('@shikijs/langs/powershell')),
  of('bat', '.bat .cmd', () => import('@shikijs/langs/bat')),
  of('cmake', '.cmake', () => import('@shikijs/langs/cmake')),
  of('make', '.mk', () => import('@shikijs/langs/make')),
  of('sql', '.sql', () => import('@shikijs/langs/sql')),
  of('graphql', '.graphql .gql', () => import('@shikijs/langs/graphql')),
  of('proto', '.proto', () => import('@shikijs/langs/proto')),
  of('yaml', '.yaml .yml', () => import('@shikijs/langs/yaml')),
  of('toml', '.toml', () => import('@shikijs/langs/toml')),
  of('xml', '.xml .xsd .xsl .xaml .csproj .props .targets', () => import('@shikijs/langs/xml')),
  of('ini', '.ini .cfg .conf .properties', () => import('@shikijs/langs/ini')),
  of('json5', '.jsonc .json5', () => import('@shikijs/langs/json5')),
  of('jsonl', '.jsonl .ndjson', () => import('@shikijs/langs/jsonl')),
  of('diff', '.diff .patch', () => import('@shikijs/langs/diff')),
  of('log', '.log', () => import('@shikijs/langs/log')),
];

/** That of a file, by its name. */
export const languageOf = (file: string): Language | undefined =>
  LANGUAGES.find(({ endings }) => endings.some((ending) => file.toLowerCase().endsWith(ending)));
