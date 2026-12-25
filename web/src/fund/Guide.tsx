import type { GuideMessage, GuideReply, PlanDraft } from '@tiptoe/sdk';
import { useEffect, useRef, useState } from 'react';
import { client } from '../client.ts';
import { withoutName } from '../lib/names.ts';
import { useNow } from '../lib/useNow.ts';
import { useAction } from '../lib/useAction.ts';
import { Working } from '../ui/Action.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { isOpen, type FundView } from './fundView.ts';

/** The most messages the server takes. The oldest are left behind. */
const MOST_MESSAGES = 11;

interface GuideProps {
  view: FundView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Takes a plan they asked for to the parent's approval. */
  onDraft: (draft: PlanDraft) => void;
}

/** Someone to ask about this fund. The conversation lasts as long as the page is open. */
export function Guide({ view, open, onOpenChange, onDraft }: GuideProps) {
  const { fund, record, refresh } = view;
  const [about, setAbout] = useState<{ source: GuideReply['source']; questions: string[] } | null>(null);
  const [turns, setTurns] = useState<{ question: string; reply: GuideReply }[]>([]);
  const [asking, setAsking] = useState<string | null>(null);
  const [words, setWords] = useState('');
  const at = useNow();
  const canSteer = Boolean(record.code) && record.age !== undefined && !isOpen(fund, at);

  const load = useAction(async () => setAbout(await client.openGuide(fund.id)));
  useEffect(() => {
    if (open && !about) void load.run();
  }, [open]);

  const ask = useAction(async (question: string) => {
    setAsking(question);
    setWords('');
    try {
      const messages: GuideMessage[] = [
        ...turns.flatMap(({ question, reply }): GuideMessage[] => [
          { from: 'family', text: question },
          { from: 'guide', text: reply.text },
        ]),
        { from: 'family', text: question },
      ];
      const reply = await client.askGuide({
        fundId: fund.id,
        messages: messages
          .slice(-MOST_MESSAGES)
          .map(({ from, text }) => ({ from, text: from === 'family' ? withoutName(text, record.name) : text })),
        ...(canSteer && { startAge: record.age }),
      });
      setTurns([...turns, { question, reply }]);
      if (reply.tx) void refresh();
    } catch (error) {
      // Back where they typed it, so asking again is one press.
      setWords(question);
      throw error;
    } finally {
      setAsking(null);
    }
  });

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [turns, asking, ask.state]);

  const latest = turns.findLast(({ reply }) => reply.draft)?.reply.draft;
  const suggestions = about && (about.source === 'fixed' || (!turns.length && !asking)) ? about.questions : [];
  const failed = load.state.status === 'failed' ? load.state : ask.state.status === 'failed' ? ask.state : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Ask about this fund">
      <div className="guide" role="log" tabIndex={0} aria-label="Your questions and the answers">
        {about && (
          <p>
            {about.source === 'fixed'
              ? 'This copy of Tiptoe has no AI key, so it can only answer the questions below. The answers are put together from this fund’s figures by fixed rules. AI did not write them.'
              : canSteer
                ? 'Ask in your own words. The guide looks at this fund before it answers. It can also draft a new plan for you to sign, or check the mix for you.'
                : 'Ask in your own words. The guide looks at this fund before it answers.'}
          </p>
        )}
        {turns.map(({ question, reply }, index) => (
          <div key={index} className="guide-turn">
            <p className="guide-question">{question}</p>
            <p className="guide-answer">{reply.text}</p>
            {reply.tx && (
              <a href={reply.tx.url} target="_blank" rel="noreferrer">
                See the trade
              </a>
            )}
            {reply.draft &&
              reply.draft === latest &&
              canSteer &&
              record.approved?.explanation !== latest.explanation && (
                <button type="button" className="button small" onClick={() => onDraft(latest)}>
                  See the new plan
                </button>
              )}
            {reply.source === 'fixed' && <p className="note">A fixed answer. AI did not write it.</p>}
          </div>
        ))}
        {asking && (
          <div className="guide-turn">
            <p className="guide-question">{asking}</p>
            <Working text="Looking at the fund. A new plan or a trade can take up to 40 seconds." />
          </div>
        )}
        {suggestions.length > 0 && (
          <div className="chips">
            {suggestions.map((question) => (
              <button
                key={question}
                type="button"
                className="chip"
                aria-disabled={asking !== null}
                onClick={() => void ask.run(question)}
              >
                {question}
              </button>
            ))}
          </div>
        )}
        {failed && (
          <p className="problem">
            <b>That didn’t go through.</b> {failed.message}
          </p>
        )}
        {!about && failed && (
          <button type="button" className="button quiet" onClick={() => void load.run()}>
            Try again
          </button>
        )}
        <div ref={end} />
      </div>
      {about?.source === 'ai' && (
        <form
          className="guide-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (words.trim()) void ask.run(words.trim());
          }}
        >
          <div className="field">
            <input
              aria-label="Your question"
              maxLength={400}
              placeholder={canSteer ? 'Could we make it a bit safer?' : 'What are treasury bills?'}
              value={words}
              onChange={(event) => setWords(event.target.value)}
              autoComplete="off"
            />
          </div>
          <button type="submit" className="button" disabled={!words.trim()} aria-disabled={asking !== null}>
            Ask
          </button>
          <p className="note">
            Please leave names out. AI writes the answers, and ordinary code works out the figures. This is not
            financial advice.
          </p>
        </form>
      )}
    </Dialog>
  );
}
