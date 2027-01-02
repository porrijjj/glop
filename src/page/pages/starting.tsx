/** Starts the programs of files, and asks before that. */
import { useState, type ReactNode } from 'react';
import { type Question, type Startable, type Starter, starter, type Starting } from '#page/data/programs.ts';
import { Prompt } from '#page/pieces/prompt.tsx';
import { ProgramStartContext } from '#page/pieces/program-start.ts';
import { Checkbox } from '#page/pieces/checkbox.tsx';
import { hideToast, showToast } from '#page/pieces/toasts.ts';

interface Open {
  readonly file: Startable;
  readonly question: Question;
  /** Why the last answer didn't work. */
  readonly failed?: string;
}

const FAILED = 'start';

function useStarting({ start, chooseProgram }: Starter) {
  const [open, setOpen] = useState<Open>();
  const take = (file: Startable, next: Starting | null) => {
    if (next === null) return;
    if ('is' in next) setOpen(next.is === 'started' ? undefined : { file, question: next });
    else if (open) setOpen({ ...open, failed: next.why });
    else
      showToast(FAILED, {
        title: `Couldn’t start ${file.program}`,
        says: next.why,
        onClose: () => hideToast(FAILED),
      });
  };
  return {
    open,
    close: () => setOpen(undefined),
    press: async (file: Startable) => {
      hideToast(FAILED);
      take(file, await start(file));
    },
    answer: async (file: Startable, unasked: boolean) => take(file, await start(file, { unasked })),
    choose: async (file: Startable) => take(file, await chooseProgram(file)),
  };
}

/** Everything in it can start what somebody attached with a program. */
export function CanStart({ children }: { children: ReactNode }) {
  const app = starter();
  return app ? <Asking {...app}>{children}</Asking> : children;
}

function Asking({ children, ...app }: Starter & { children: ReactNode }) {
  const { open, close, press, answer, choose } = useStarting(app);
  const { file, question, failed } = open ?? {};
  return (
    <ProgramStartContext value={(one) => void press(one)}>
      {children}
      {file && question?.is === 'unknown' && (
        <Prompt
          title={`Where is ${file.program}?`}
          says="Glopper can’t find it on this computer."
          isDangerous={false}
          accept="Choose program"
          onAccept={() => choose(file)}
          failed={failed}
          onClose={close}
        />
      )}
      {file && question?.is === 'asks' && (
        <Asks
          {...{ file, question, failed }}
          onChoose={() => choose(file)}
          onAccept={(unasked) => answer(file, unasked)}
          onClose={close}
        />
      )}
    </ProgramStartContext>
  );
}

interface AsksProps {
  file: Startable;
  question: Extract<Question, { is: 'asks' }>;
  failed: string | undefined;
  /** Another program for the same name. */
  onChoose: () => Promise<void>;
  onAccept: (unasked: boolean) => Promise<void>;
  onClose: () => void;
}

const lettersOf = (name: string) => name.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, '');

/** Whoever attached the file also named its program, so another one that starts under that name is always said. */
function Asks({ file: { program: name }, question, failed, onChoose, onAccept, onClose }: AsksProps) {
  const [isUnasked, setUnasked] = useState(false);
  const { opens, program, canRemember } = question;
  const isSame = lettersOf(program.replace(/\.exe$/iu, '')) === lettersOf(name);
  return (
    <Prompt
      title={`Start ${name}?`}
      says={isSame ? `Opens ${opens}` : `Opens ${opens} with ${program}`}
      isDangerous={false}
      first={{ name: 'Change program', does: onChoose }}
      accept="Start"
      onAccept={() => onAccept(isUnasked)}
      failed={failed}
      onClose={onClose}
    >
      {canRemember ? (
        <Checkbox on={isUnasked} onChange={setUnasked}>
          Don’t ask again for {name} in this project
        </Checkbox>
      ) : undefined}
    </Prompt>
  );
}
