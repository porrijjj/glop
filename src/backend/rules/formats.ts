// Made from the schemas by scripts/formats.ts. Change those, then run `npm run formats`.
export interface Formats {
  activity: Readonly<{
    at: string;
    of?: string;
    to: string | null | Readonly<Record<string, unknown>>;
    files?: string | Readonly<Record<string, unknown>>;
    who?: Formats['who'];
    why?: string;
  }>;
  area: Readonly<{
    format: 3;
    id: string;
    name: string;
    types: readonly Readonly<{
      id: string;
      name: string;
      about: string;
      stages: readonly string[];
      optional?: readonly string[];
    }>[];
    stages: readonly Readonly<{
      id: string;
      name: string;
      links?: boolean;
      goal: string;
      done: string;
      holds: 'one' | 'several';
      requires?: readonly string[];
    }>[];
    tags: readonly Readonly<{ id: string; name: string; about: string; types: readonly string[]; group?: string }>[];
    tag_groups?: readonly Readonly<{
      id: string;
      name: string;
      about: string;
      icon?:
        | 'type'
        | 'stage'
        | 'requirement'
        | 'scope'
        | 'tag'
        | 'file-type'
        | 'flag'
        | 'pin'
        | 'ruler'
        | 'code'
        | 'star'
        | 'bolt';
      several?: boolean;
    }>[];
    validations: readonly Readonly<{
      id: string;
      name: string;
      proves: string;
      types: readonly string[];
      stages: readonly string[];
      tags?: readonly string[];
      on: readonly ('whole' | 'part')[];
      required: boolean;
      evidence: boolean;
      files?: Formats['files'];
    }>[];
    tools: readonly Readonly<{
      id: string;
      name: string;
      use: string;
      types: readonly string[];
      stages: readonly string[];
      tags?: readonly string[];
      script: string;
      args?: string;
      files?: Formats['files'];
    }>[];
    file_properties?: Formats['properties'];
    approval: Readonly<{ by: readonly ('person' | 'agent')[]; open_results: 'allowed' | 'block' }>;
    data?: Readonly<{
      asset?: Readonly<Record<string, unknown>>;
      step?: Readonly<Record<string, unknown>>;
      result?: Readonly<Record<string, unknown>>;
      review?: Readonly<Record<string, unknown>>;
    }>;
  }>;
  asset: Readonly<{
    format: 6;
    area: string;
    type: string;
    tags?: readonly string[];
    project_tags?: readonly string[];
    id: string;
    name: string;
    about?: string;
    canceled?: Readonly<{ who: Formats['who']; at: string; why: string }>;
    fork?: Readonly<{
      origin: Readonly<{ id: string; name: string }>;
      stage: string;
      inherited: Readonly<Record<string, string>>;
    }>;
    parts?: readonly Readonly<{ id: string; name: string; parent?: string }>[];
    steps: readonly Readonly<{
      part?: string;
      stage: string;
      after?: readonly string[];
      maker?: Formats['who'];
      note?: string;
      live?: Formats['files'];
      files?: readonly (
        | Readonly<{
            link: string;
            name?: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>
        | Readonly<{
            name?: string;
            path: string;
            sha256: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>
      )[];
      attachments?: readonly (
        | Readonly<{
            link: string;
            name?: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>
        | Readonly<{
            name?: string;
            path: string;
            sha256: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>
      )[];
      report?: Readonly<{
        revision: string;
        results: readonly Readonly<{
          validation: string;
          file?: string;
          where?: string;
          outcome: 'pass' | 'fail' | 'open';
          finding: string;
          who?: Formats['who'];
          evidence?: readonly Readonly<{
            name?: string;
            path: string;
            sha256: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
            against?: string;
          }>[];
          data?: Readonly<Record<string, unknown>>;
        }>[];
        review?: Readonly<{
          at: string;
          who: Formats['who'];
          kind: 'person' | 'agent';
          verdict: 'approved' | 'needs changes';
          finding: string;
          validations: readonly string[];
          evidence?: readonly Readonly<{
            name?: string;
            path: string;
            sha256: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>[];
          data?: Readonly<Record<string, unknown>>;
        }>;
      }>;
      data?: Readonly<Record<string, unknown>>;
    }>[];
    data?: Readonly<Record<string, unknown>>;
  }>;
  collection: Readonly<{
    name: string;
    about?: string;
    properties: readonly Readonly<{
      id: string;
      name: string;
      kind: 'text' | 'number' | 'date' | 'date-time' | 'choice' | 'share' | 'link';
      icon?:
        | 'type'
        | 'stage'
        | 'requirement'
        | 'scope'
        | 'tag'
        | 'file-type'
        | 'flag'
        | 'pin'
        | 'ruler'
        | 'code'
        | 'star'
        | 'bolt';
      all?: string;
      none?: string;
      choices?: readonly unknown[];
      names?: true;
      groups?: readonly Readonly<{ id: string; name: string; choices: readonly string[] }>[];
    }>[];
    shows?: readonly string[];
    records: readonly Readonly<{
      id: string;
      name: string;
      type?: string;
      about?: string;
      status?: Readonly<{
        id: string;
        name: string;
        tone: 'plain' | 'blue' | 'green' | 'red';
        hollow?: true;
        weak?: true;
        category?: 'to-do' | 'in-progress' | 'done' | 'canceled';
      }>;
      at?: string;
      created?: string;
      tone?: 'plain' | 'blue' | 'green' | 'red';
      cover?: Readonly<Record<string, unknown>>;
      files?: readonly Readonly<Record<string, unknown>>[];
      results?: readonly Readonly<Record<string, unknown>>[];
      comment?: string;
      answers?: string;
      resolved?: boolean;
      on?: Readonly<Record<string, unknown>>;
      properties: Readonly<Record<string, unknown>>;
      activity?: readonly Readonly<Record<string, unknown>>[];
      mentions?: readonly string[];
      face?: Readonly<{
        letters: string;
        color: 'violet' | 'teal' | 'pink' | 'olive' | 'orchid' | 'cyan' | 'indigo' | 'lime';
      }>;
      problems?: readonly string[];
      detail?: Readonly<Record<string, unknown>>;
    }>[];
  }>;
  comment: Readonly<{
    format: 2;
    at: string;
    who?: Formats['who'];
    text?: string;
    status?: string;
    files?: Formats['files'];
    about?: Readonly<{
      step: string;
      path: string;
      sha256: string;
      spot?: Readonly<{
        time?: number;
        until?: number;
        box?: readonly [number, number, number, number];
        position?: readonly [number, number, number];
        object?: string;
        clip?: string;
        camera?: Readonly<{ position: readonly [number, number, number]; target: readonly [number, number, number] }>;
      }>;
    }>;
    answers?: string;
    resolved?: boolean;
  }>;
  files: readonly (
    | string
    | Readonly<{
        link: string;
        name?: string;
        note?: string;
        sources?:
          | 'none'
          | readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
        tools?: readonly Readonly<{
          name?: string;
          link?: string;
          path?: string;
          author?: string;
          version?: string;
          changed?: boolean;
          via?: string;
          note?: string;
          license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
        }>[];
        properties?: Readonly<Record<string, string | number>>;
      }>
    | Readonly<{
        path: string;
        name?: string;
        note?: string;
        sources?:
          | 'none'
          | readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
        tools?: readonly Readonly<{
          name?: string;
          link?: string;
          path?: string;
          author?: string;
          version?: string;
          changed?: boolean;
          via?: string;
          note?: string;
          license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
        }>[];
        properties?: Readonly<Record<string, string | number>>;
      }>
  )[];
  layout: Readonly<{
    format: 1;
    id?: string;
    name?: string;
    use?: readonly string[];
    pages?: readonly (
      | string
      | Readonly<{
          id: string;
          name: string;
          icon?: string;
          tabs: readonly Readonly<{
            id: string;
            name: string;
            icon?: string;
            views?: readonly string[];
            data?: string;
            nest?: readonly string[];
            filter?: Readonly<Record<string, string | number | readonly unknown[]>>;
            picked?: Readonly<Record<string, readonly string[]>>;
            sort?: string;
            group?: string;
            columns?: 'all' | 'used' | readonly string[];
            options?: Readonly<Record<string, unknown>>;
          }>[];
        }>
    )[];
  }>;
  properties: readonly Readonly<{
    id: string;
    name: string;
    kind: 'text' | 'number' | 'share' | 'date' | 'choice';
    icon?:
      | 'type'
      | 'stage'
      | 'requirement'
      | 'scope'
      | 'tag'
      | 'file-type'
      | 'flag'
      | 'pin'
      | 'ruler'
      | 'code'
      | 'star'
      | 'bolt';
    choices?: readonly Readonly<{ id: string; name: string }>[];
  }>[];
  reviews: Readonly<{
    format: 2;
    reviews: readonly Readonly<{
      step: string;
      files?: readonly (
        | Readonly<{
            link: string;
            name?: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>
        | Readonly<{
            name?: string;
            path: string;
            sha256: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>
      )[];
      attachments?: readonly (
        | Readonly<{
            link: string;
            name?: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>
        | Readonly<{
            name?: string;
            path: string;
            sha256: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>
      )[];
      references?: readonly (
        | Readonly<{
            link: string;
            name?: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>
        | Readonly<{
            name?: string;
            path: string;
            sha256: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>
      )[];
      report: Readonly<{
        revision: string;
        results: readonly Readonly<{
          validation: string;
          file?: string;
          where?: string;
          outcome: 'pass' | 'fail' | 'open';
          finding: string;
          who?: Formats['who'];
          evidence?: readonly Readonly<{
            name?: string;
            path: string;
            sha256: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
            against?: string;
          }>[];
          data?: Readonly<Record<string, unknown>>;
        }>[];
        review?: Readonly<{
          at: string;
          who: Formats['who'];
          kind: 'person' | 'agent';
          verdict: 'approved' | 'needs changes';
          finding: string;
          validations: readonly string[];
          evidence?: readonly Readonly<{
            name?: string;
            path: string;
            sha256: string;
            note?: string;
            sources?:
              | 'none'
              | readonly Readonly<{
                  name?: string;
                  link?: string;
                  path?: string;
                  author?: string;
                  version?: string;
                  changed?: boolean;
                  via?: string;
                  note?: string;
                  license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
                }>[];
            tools?: readonly Readonly<{
              name?: string;
              link?: string;
              path?: string;
              author?: string;
              version?: string;
              changed?: boolean;
              via?: string;
              note?: string;
              license?: Readonly<{ name: string; link?: string; copy?: string; credit?: string }>;
            }>[];
            properties?: Readonly<Record<string, string | number>>;
          }>[];
          data?: Readonly<Record<string, unknown>>;
        }>;
      }>;
    }>[];
  }>;
  tags: Readonly<{
    format: 1;
    tags: readonly Readonly<{ id: string; name: string; about: string; group?: string }>[];
    tag_groups?: readonly Readonly<{
      id: string;
      name: string;
      about: string;
      icon?:
        | 'type'
        | 'stage'
        | 'requirement'
        | 'scope'
        | 'tag'
        | 'file-type'
        | 'flag'
        | 'pin'
        | 'ruler'
        | 'code'
        | 'star'
        | 'bolt';
      several?: boolean;
    }>[];
  }>;
  task: Readonly<{
    format: 5;
    type: 'epic' | 'task';
    name: string;
    about?: string;
    status: string;
    requested_by: string;
    assignee?: string;
    branch?: string;
    pull_request?: string;
    properties?: Readonly<Record<string, unknown>>;
    epic?: string;
    assets?: readonly string[];
    mentions?: readonly string[];
    files?: Formats['files'];
  }>;
  tasks: Readonly<{
    format: 2;
    statuses: readonly Readonly<{
      id: string;
      name: string;
      category: 'to-do' | 'in-progress' | 'done' | 'canceled';
      hollow?: true;
    }>[];
    properties?: Formats['properties'];
  }>;
  team: Readonly<{
    format: 2;
    team: readonly Readonly<{
      id: string;
      name: string;
      type: 'person' | 'agent';
      manager?: string;
      color?: 'violet' | 'teal' | 'pink' | 'olive' | 'orchid' | 'cyan' | 'indigo' | 'lime';
      about: string;
    }>[];
  }>;
  types: Readonly<{
    format: 1;
    types: readonly Readonly<{
      id: string;
      name: string;
      article: 'a' | 'an';
      many: string;
      icon: string;
      picture: 'face' | 'cover';
      link?: string;
      view?: 'list';
      document?: true;
      comments?: true;
      opens?: 'stages';
      about?: 'mentions';
      types?: readonly Readonly<{ id: string; name: string; shape: 'circle' | 'square' }>[];
    }>[];
    parents: readonly Readonly<{
      id: string;
      parent: string;
      children: readonly Readonly<{ type: string; saved: 'child' | 'parent'; as: string }>[];
    }>[];
    workflow: readonly Readonly<{
      id: string;
      name: string;
      tone: 'plain' | 'blue' | 'green' | 'red';
      weak?: true;
      asset?: string;
    }>[];
    calculated: readonly Readonly<{
      id: string;
      name: string;
      kind: 'choice' | 'share' | 'number';
      names?: true;
      all?: string;
      none?: string;
      how: 'type' | 'parents' | 'status-category' | 'unresolved' | 'open' | 'done' | 'busy' | 'who' | 'info';
      for?: Readonly<Record<string, string>>;
      signs?: Readonly<Record<string, string>>;
      note?: string;
      groups?: readonly Readonly<{ id: string; name: string; choices: readonly string[] }>[];
      choices?: readonly Readonly<{
        id: string;
        name: string;
        tone?: 'plain' | 'blue' | 'green' | 'red';
        hollow?: true;
      }>[];
    }>[];
    sections: readonly Readonly<{
      id: string;
      name: string;
      data: string;
      by?: readonly string[];
      from?: 'mentions';
      filter?: Readonly<Record<string, string | number | readonly unknown[]>>;
      group?: string;
      nest?: readonly string[];
      views: readonly string[];
      sort: string;
      log?: true;
    }>[];
  }>;
  who: Readonly<{ by: string; info?: Readonly<Record<string, string>> }>;
}
