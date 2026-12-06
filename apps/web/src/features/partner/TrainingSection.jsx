// Pirento One → Training: one short quiz per product, checked on the server; passing one opens booking it for clients.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {Tag} from '../../components/ui/Tag';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';

const copy = appDashboards.one.training;

function Quiz({quiz, onPassed}) {
  const [answers, setAnswers] = useState([]);
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const check = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const {passed} = await api(`/orders/partner/training/${quiz.slug}`, {method: 'POST', body: {answers}});
      setWrong(!passed);
      if (passed) onPassed();
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={check} className="mt-4 space-y-6">
      {quiz.questions.map((q, i) => (
        <fieldset key={i}>
          <legend className="font-medium">{q.q}</legend>
          <div className="mt-2 space-y-2">
            {q.options.map((o, j) => (
              <label key={j} className="flex items-start gap-3 text-sm">
                <input
                  type="radio"
                  name={`${quiz.slug}-${i}`}
                  checked={answers[i] === j}
                  onChange={() => setAnswers(Object.assign([...answers], {[i]: j}))}
                  className="mt-1"
                />
                <span>{o}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {wrong && (
        <p role="alert" className="text-sm">
          ⚠ {copy.wrong}
        </p>
      )}
      <Button
        type="submit"
        variant="outline"
        disabled={busy || quiz.questions.some((_, i) => answers[i] === undefined)}
      >
        {copy.check}
      </Button>
    </form>
  );
}

export function TrainingSection({reload}) {
  const list = useApi('/orders/partner/training');
  const [open, setOpen] = useState('');
  if (list.error) return <p className="body">⚠ {list.error.message}</p>;
  return (
    <ul className="border-t border-rule">
      {list.data?.map((quiz) => (
        <li key={quiz.slug} className="border-b border-rule py-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="font-medium">{quiz.name}</span>
            {quiz.passed ? (
              <Tag tone="accent">{copy.passed}</Tag>
            ) : (
              <Button variant="outline" onClick={() => setOpen(open === quiz.slug ? '' : quiz.slug)}>
                {open === quiz.slug ? 'Close' : 'Take the quiz'}
              </Button>
            )}
          </div>
          {open === quiz.slug && !quiz.passed && (
            <Quiz
              quiz={quiz}
              onPassed={() => {
                setOpen('');
                list.reload();
                reload();
              }}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
