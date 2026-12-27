/** The properties that work has by itself, each with its ID and its name. What types.json calculates comes on top of them. */
export const OF_WORK = { status: 'Status', at: 'Updated', created: 'Created' } as const;
export const OF_TASKS = {
  assignee: 'Assignee',
  'requested-by': 'Requested by',
  branch: 'Branch',
  'pull-request': 'Pull request',
} as const;
/** Validations and tools have some of these too. */
export const OF_ASSETS = {
  'asset-type': 'Asset type',
  tags: 'Tags',
  stage: 'Stage',
} as const;
export const OF_VALIDATIONS = { needed: 'Requirement', on: 'Runs on' } as const;
