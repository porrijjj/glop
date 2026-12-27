import { WebLink } from '#page/pieces/web-link.tsx';

/** A repo by its address, as people write it. */
export const RepoLink = ({ repo }: { repo: string }) => <WebLink href={repo}>{repo.replace('https://', '')}</WebLink>;
